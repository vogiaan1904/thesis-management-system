import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { AppConfigService } from '../../shared/services/config.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../../test/helpers/prisma.mock';

describe('AuthService startup guard', () => {
  function buildModule(overrides: {
    isProd: boolean;
    jwtSecret: string;
    adminCount?: number;
    adminEmails?: string[];
  }) {
    const mockPrisma = createMockPrismaService();
    (mockPrisma.user.count as jest.Mock).mockResolvedValue(
      overrides.adminCount ?? 1,
    );

    const mockConfig = {
      isProd: overrides.isProd,
      authConfig: {
        passwordAuthEnabled: false,
        adminEmails: overrides.adminEmails ?? [],
        instructorRequirePreRegistration: true,
      },
      jwtConfig: {
        secret: overrides.jwtSecret,
        expiresIn: '7d',
        refreshSecret: 'refresh',
        refreshExpiresIn: '30d',
      },
    };

    return Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        {
          provide: JwtService,
          useValue: { sign: jest.fn(), verify: jest.fn() },
        },
        { provide: AppConfigService, useValue: mockConfig },
      ],
    }).compile();
  }

  it('should throw on startup in production when JWT secret is the default placeholder', async () => {
    const module = await buildModule({
      isProd: true,
      jwtSecret: 'your-super-secret-jwt-key-change-this',
    });
    const service = module.get(AuthService);
    await expect(service.onModuleInit()).rejects.toThrow(
      'JWT_SECRET must be set to a strong random value in production',
    );
  });

  it('should not throw in development even with default JWT secret', async () => {
    const module = await buildModule({
      isProd: false,
      jwtSecret: 'your-super-secret-jwt-key-change-this',
    });
    const service = module.get(AuthService);
    await expect(service.onModuleInit()).resolves.not.toThrow();
  });

  it('should not throw in production when JWT secret is strong', async () => {
    const module = await buildModule({
      isProd: true,
      jwtSecret: 'a-very-long-random-secret-that-is-at-least-32-chars-long!!',
    });
    const service = module.get(AuthService);
    await expect(service.onModuleInit()).resolves.not.toThrow();
  });
});

describe('AuthService.validateUser', () => {
  let service: AuthService;
  let prisma: MockPrismaService;

  const passwordHash = bcrypt.hashSync('correct-password', 4);

  const baseUser = {
    id: 'user-1',
    userId: 'INST001',
    email: 'jane.doe@hcmiu.edu.vn',
    fullName: 'Jane Doe',
    role: 'INSTRUCTOR',
    password: passwordHash,
    isActive: true,
  };

  beforeEach(async () => {
    prisma = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: { sign: jest.fn() } },
        {
          provide: AppConfigService,
          useValue: {
            isProd: false,
            authConfig: {
              adminEmails: [],
              passwordAuthEnabled: true,
              instructorRequirePreRegistration: false,
            },
            microsoftOAuthConfig: {
              studentDomain: 'student.hcmiu.edu.vn',
              instructorDomain: 'hcmiu.edu.vn',
            },
          },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns the user (without password) on correct credentials', async () => {
    prisma.user.findFirst.mockResolvedValue(baseUser);

    const result = await service.validateUser(
      'jane.doe@hcmiu.edu.vn',
      'correct-password',
    );

    expect(result).toMatchObject({ id: 'user-1', email: baseUser.email });
    expect(result).not.toHaveProperty('password');
  });

  it('trims and lowercases the email and uses case-insensitive lookup', async () => {
    prisma.user.findFirst.mockResolvedValue(baseUser);

    await service.validateUser('  JANE.DOE@HCMIU.edu.vn  ', 'correct-password');

    expect(prisma.user.findFirst).toHaveBeenCalledWith({
      where: {
        email: { equals: 'jane.doe@hcmiu.edu.vn', mode: 'insensitive' },
      },
    });
  });

  it('returns null when the email is unknown', async () => {
    prisma.user.findFirst.mockResolvedValue(null);

    const result = await service.validateUser(
      'nobody@hcmiu.edu.vn',
      'whatever',
    );

    expect(result).toBeNull();
  });

  it('returns null when the password is wrong', async () => {
    prisma.user.findFirst.mockResolvedValue(baseUser);

    const result = await service.validateUser(
      'jane.doe@hcmiu.edu.vn',
      'wrong-password',
    );

    expect(result).toBeNull();
  });

  it('rejects OAuth-only accounts (no password) with a helpful message', async () => {
    prisma.user.findFirst.mockResolvedValue({ ...baseUser, password: null });

    await expect(
      service.validateUser('jane.doe@hcmiu.edu.vn', 'anything'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects inactive accounts', async () => {
    prisma.user.findFirst.mockResolvedValue({ ...baseUser, isActive: false });

    await expect(
      service.validateUser('jane.doe@hcmiu.edu.vn', 'correct-password'),
    ).rejects.toThrow(UnauthorizedException);
  });
});
