import {
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AppConfigService } from '../../shared/services/config.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import * as bcrypt from 'bcrypt';
import { Prisma, UserRole } from '@prisma/client';
import {
  parseStudentId,
  getShortMajorName,
} from '../../shared/utils/student-id-parser';

@Injectable()
export class AuthService {
  private readonly saltRounds: number;

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: AppConfigService,
  ) {
    this.saltRounds = this.configService.appConfig.bcryptSaltRounds;
  }

  async validateUser(userId: string, password: string): Promise<any> {
    const user = await this.prisma.user.findUnique({
      where: { userId },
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

  async register(registerDto: RegisterDto) {
    // Check if user with userId already exists
    const existingUserById = await this.prisma.user.findUnique({
      where: { userId: registerDto.userId },
    });

    if (existingUserById) {
      throw new ConflictException('User ID already exists');
    }

    // Check if user with email already exists
    const existingUserByEmail = await this.prisma.user.findUnique({
      where: { email: registerDto.email },
    });

    if (existingUserByEmail) {
      throw new ConflictException('Email already exists');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(
      registerDto.password,
      this.saltRounds,
    );

    // Create user
    const user = await this.prisma.user.create({
      data: {
        ...registerDto,
        password: hashedPassword,
      },
      select: {
        id: true,
        userId: true,
        fullName: true,
        email: true,
        role: true,
        major: true,
        program: true,
        isActive: true,
        createdAt: true,
      },
    });

    return user;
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

  // OAuth: Find or create user from Microsoft OAuth
  async findOrCreateOAuthUser(data: {
    email: string;
    microsoftId: string;
    fullName: string;
    role?: UserRole;
  }) {
    const { email, microsoftId, fullName, role } = data;

    // Try to find existing user by microsoftId
    let user = await this.prisma.user.findFirst({
      where: { microsoftId },
    });

    if (!user) {
      // Try to find existing user by email (link accounts)
      user = await this.prisma.user.findUnique({
        where: { email },
      });

      if (user) {
        // Link Microsoft account to existing user
        user = await this.prisma.user.update({
          where: { id: user.id },
          data: {
            microsoftId,
            lastOAuthLogin: new Date(),
          },
        });
      }
    }

    if (!user) {
      // Extract userId from email (ITITIU20xxx format)
      const emailPrefix = email.split('@')[0];
      const extractedUserId = emailPrefix.toUpperCase();

      // Check if userId already exists
      const existingByUserId = await this.prisma.user.findUnique({
        where: { userId: extractedUserId },
      });

      if (existingByUserId) {
        // UserId exists but email doesn't match - link by updating
        // Also extract and update major/program if not set
        const studentInfo = parseStudentId(extractedUserId);
        const updateData: Prisma.UserUpdateInput = {
          microsoftId,
          email, // Update email to match OAuth
          lastOAuthLogin: new Date(),
        };

        // Update major/program if not already set
        if (studentInfo) {
          if (!existingByUserId.major) {
            updateData.major = getShortMajorName(studentInfo);
          }
          if (!existingByUserId.program) {
            updateData.program = studentInfo.programCode;
          }
        }

        user = await this.prisma.user.update({
          where: { id: existingByUserId.id },
          data: updateData,
        });
      } else {
        // Create new user with OAuth data
        // Parse student ID to extract major/program
        const studentInfo = parseStudentId(extractedUserId);

        const resolvedRole = role ?? UserRole.STUDENT;
        user = await this.prisma.user.create({
          data: {
            userId: extractedUserId,
            email,
            fullName,
            microsoftId,
            authProvider: 'microsoft',
            role: resolvedRole,
            isActive: true,
            lastOAuthLogin: new Date(),
            // Extract major/program from student ID (only relevant for students)
            major:
              resolvedRole === UserRole.STUDENT
                ? (getShortMajorName(studentInfo) ?? null)
                : null,
            program:
              resolvedRole === UserRole.STUDENT
                ? (studentInfo?.programCode ?? null)
                : null,
            // password is null for OAuth-only users
          },
        });
      }
    } else {
      // Update lastOAuthLogin for existing user
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { lastOAuthLogin: new Date() },
      });
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Account is inactive');
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _pwd, ...result } = user;
    return result;
  }
}
