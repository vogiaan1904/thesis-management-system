import {
  Injectable,
  OnModuleInit,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AppConfigService } from '../../shared/services/config.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import { Prisma, UserRole } from '@prisma/client';
import {
  parseStudentId,
  getShortMajorName,
} from '../../shared/utils/student-id-parser';

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: AppConfigService,
  ) {}

  // Lockout safety net: in production, warn loudly if there is no path to an admin
  // account. With strict demotion enabled, a typo in ADMIN_EMAILS plus the seeded admin
  // logging in once is enough to leave the system with zero admins.
  async onModuleInit() {
    // Fail fast in production if the JWT secret is the shipped placeholder.
    // A forged token signed with the default secret would be indistinguishable
    // from a real one.
    if (this.configService.isProd) {
      const { secret } = this.configService.jwtConfig;
      const PLACEHOLDER = 'your-super-secret-jwt-key-change-this';
      if (!secret || secret === PLACEHOLDER) {
        throw new Error(
          'JWT_SECRET must be set to a strong random value in production. ' +
            'Set it in deploy/.env and restart.',
        );
      }
    }

    if (!this.configService.isProd) return;
    const { adminEmails, passwordAuthEnabled } = this.configService.authConfig;
    const adminCount = await this.prisma.user.count({
      where: { role: UserRole.ADMIN, isActive: true },
    });

    if (adminCount === 0 && adminEmails.length === 0) {
      this.logger.error(
        'STARTUP WARNING: production has zero active ADMIN users and ADMIN_EMAILS is empty. ' +
          'No one can administer the system. Set ADMIN_EMAILS in deploy/.env and restart.',
      );
    } else if (adminCount === 0 && adminEmails.length > 0) {
      this.logger.warn(
        `STARTUP: no ADMIN users yet; the first OAuth login from ADMIN_EMAILS (${adminEmails.join(', ')}) will bootstrap one.`,
      );
    }
    if (passwordAuthEnabled) {
      this.logger.warn(
        'STARTUP WARNING: PASSWORD_AUTH_ENABLED=true in production. /auth/login is reachable. Set false to require Microsoft OAuth.',
      );
    }
  }

  async validateUser(email: string, password: string): Promise<any> {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.prisma.user.findFirst({
      where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
    });

    if (!user) {
      return null;
    }

    // Check if user has password (not OAuth-only)
    if (!user.password) {
      throw new UnauthorizedException(
        'This account uses Microsoft login. Please use "Sign in with Microsoft".',
      );
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return null;
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Account is inactive');
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _pwd, ...result } = user;
    return result;
  }

  async login(user: {
    id: string;
    userId: string;
    email: string;
    role: UserRole;
    fullName: string;
    major?: string | null;
    program?: string | null;
  }) {
    const payload = {
      sub: user.id,
      userId: user.userId,
      email: user.email,
      role: user.role,
    };

    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        userId: user.userId,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        major: user.major,
        program: user.program,
      },
    };
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        userId: true,
        fullName: true,
        email: true,
        role: true,
        major: true,
        program: true,
        academicTitle: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        instructorDomains: {
          include: {
            domain: {
              select: { id: true, name: true },
            },
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return {
      ...user,
      domains: user.instructorDomains.map((id) => id.domain),
      instructorDomains: undefined,
    };
  }

  // OAuth: Find or create user from Microsoft OAuth.
  //
  // Role resolution precedence:
  //   1. ADMIN_EMAILS whitelist (if non-empty): listed emails -> ADMIN; if an existing
  //      ADMIN's email is no longer listed, demote them on this login.
  //   2. Email domain: @<instructorDomain> -> INSTRUCTOR, @<studentDomain> -> STUDENT.
  //      Any other domain is rejected.
  //   3. New @<instructorDomain> users are rejected when
  //      INSTRUCTOR_REQUIRE_PRE_REGISTRATION=true and no User row exists yet.
  async findOrCreateOAuthUser(data: {
    email: string;
    microsoftId: string;
    fullName: string;
  }) {
    const { email, microsoftId, fullName } = data;
    const emailLower = email.toLowerCase();

    const { studentDomain, instructorDomain } =
      this.configService.microsoftOAuthConfig;
    const { adminEmails, instructorRequirePreRegistration } =
      this.configService.authConfig;

    const isAdminEmail =
      adminEmails.length > 0 && adminEmails.includes(emailLower);
    const isInstructorDomain = email.endsWith(`@${instructorDomain}`);
    const isStudentDomain = email.endsWith(`@${studentDomain}`);

    if (!isInstructorDomain && !isStudentDomain) {
      throw new UnauthorizedException(
        `Only @${studentDomain} or @${instructorDomain} email addresses are allowed`,
      );
    }

    // ADMIN_EMAILS must be on the instructor domain — students cannot be admins.
    if (isAdminEmail && !isInstructorDomain) {
      throw new UnauthorizedException(
        `Admin emails must be on the @${instructorDomain} domain`,
      );
    }

    // Look up existing user by microsoftId, then by email.
    let user = await this.prisma.user.findFirst({ where: { microsoftId } });
    if (!user) {
      user = await this.prisma.user.findUnique({ where: { email } });
    }

    if (user) {
      const updateData: Prisma.UserUpdateInput = {
        microsoftId,
        lastOAuthLogin: new Date(),
      };

      // Reconcile role against ADMIN_EMAILS (only when the list is configured).
      if (adminEmails.length > 0) {
        if (isAdminEmail && user.role !== UserRole.ADMIN) {
          updateData.role = UserRole.ADMIN;
          this.logger.warn(
            `Promoting ${user.email} (${user.userId}) to ADMIN — listed in ADMIN_EMAILS`,
          );
        } else if (!isAdminEmail && user.role === UserRole.ADMIN) {
          const newRole = isInstructorDomain
            ? UserRole.INSTRUCTOR
            : UserRole.STUDENT;
          updateData.role = newRole;
          this.logger.warn(
            `Demoting ${user.email} (${user.userId}) from ADMIN to ${newRole} — not in ADMIN_EMAILS`,
          );
        }
      }

      user = await this.prisma.user.update({
        where: { id: user.id },
        data: updateData,
      });

      if (!user.isActive) {
        throw new UnauthorizedException('Account is inactive');
      }

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password: _pwd, ...result } = user;
      return result;
    }

    // No existing user — fall through to create paths below.
    const extractedUserId = email.split('@')[0].toUpperCase();

    // Admin bootstrap: an admin-whitelisted email that has never logged in before.
    if (isAdminEmail) {
      const created = await this.prisma.user.create({
        data: {
          userId: extractedUserId,
          email,
          fullName,
          microsoftId,
          authProvider: 'microsoft',
          role: UserRole.ADMIN,
          isActive: true,
          lastOAuthLogin: new Date(),
        },
      });
      this.logger.warn(
        `Bootstrapped new ADMIN account from OAuth: ${created.email}`,
      );
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password: _pwd, ...result } = created;
      return result;
    }

    // Instructor path — gated by pre-registration flag in prod.
    if (isInstructorDomain) {
      if (instructorRequirePreRegistration) {
        throw new UnauthorizedException(
          'Your account has not been provisioned. Please contact the program administrator to pre-register.',
        );
      }
      const created = await this.prisma.user.create({
        data: {
          userId: extractedUserId,
          email,
          fullName,
          microsoftId,
          authProvider: 'microsoft',
          role: UserRole.INSTRUCTOR,
          isActive: true,
          lastOAuthLogin: new Date(),
        },
      });
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password: _pwd, ...result } = created;
      return result;
    }

    // Student path — auto-provision. Handle the edge case where a student row
    // already exists by userId (e.g. created via bulk import) but no email match.
    const studentInfo = parseStudentId(extractedUserId);
    const existingByUserId = await this.prisma.user.findUnique({
      where: { userId: extractedUserId },
    });

    if (existingByUserId) {
      const linkData: Prisma.UserUpdateInput = {
        microsoftId,
        email,
        lastOAuthLogin: new Date(),
      };
      if (studentInfo) {
        if (!existingByUserId.major) {
          linkData.major = getShortMajorName(studentInfo);
        }
        if (!existingByUserId.program) {
          linkData.program = studentInfo.programCode;
        }
      }
      const linked = await this.prisma.user.update({
        where: { id: existingByUserId.id },
        data: linkData,
      });
      if (!linked.isActive) {
        throw new UnauthorizedException('Account is inactive');
      }
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password: _pwd, ...result } = linked;
      return result;
    }

    const created = await this.prisma.user.create({
      data: {
        userId: extractedUserId,
        email,
        fullName,
        microsoftId,
        authProvider: 'microsoft',
        role: UserRole.STUDENT,
        isActive: true,
        lastOAuthLogin: new Date(),
        major: getShortMajorName(studentInfo) ?? null,
        program: studentInfo?.programCode ?? null,
      },
    });
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _pwd, ...result } = created;
    return result;
  }
}
