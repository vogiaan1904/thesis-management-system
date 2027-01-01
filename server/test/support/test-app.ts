import { MailerService } from '@nestjs-modules/mailer';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { Prisma, User, UserRole } from '@prisma/client';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { PrismaService } from '../../src/infra/prisma/prisma.service';
import { StorageService } from '../../src/infra/storage/storage.service';

/** Keeps uploads in memory, so the tests need no S3 server. */
class InMemoryStorage {
  readonly BUCKETS = {
    THESIS_REGISTRATION_FORMS: 'thesis-registration-forms',
    TRANSCRIPTS: 'transcripts',
    REPORTS: 'reports',
    VERIFICATION_FILES: 'verification-files',
    ENROLLMENT_FILES: 'enrollment-files',
  };
  private readonly files = new Map<string, Buffer>();

  async uploadFile(bucket: string, name: string, buffer: Buffer) {
    this.files.set(`${bucket}/${name}`, buffer);
    return name;
  }

  async downloadFile(bucket: string, name: string) {
    const file = this.files.get(`${bucket}/${name}`);
    if (!file) throw new Error(`No such file: ${bucket}/${name}`);
    return file;
  }

  async deleteFile(bucket: string, name: string) {
    this.files.delete(`${bucket}/${name}`);
  }
}

export interface TestApp {
  app: INestApplication<App>;
  prisma: PrismaService;
  createUser: (data: Partial<Prisma.UserCreateInput>) => Promise<User>;
  /** Authorization header value for a user, without going through login. */
  bearer: (user: User) => string;
}

export async function startTestApp(): Promise<TestApp> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(StorageService)
    .useValue(new InMemoryStorage())
    .overrideProvider(MailerService)
    .useValue({ sendMail: async () => undefined })
    .compile();

  const app = moduleRef.createNestApplication<INestApplication<App>>();
  app.useLogger(false);
  configureApp(app);
  await app.init();

  const prisma = app.get(PrismaService);
  await emptyDatabase(prisma);

  let sequence = 0;
  return {
    app,
    prisma,
    createUser: (data) => {
      const id = `user-${++sequence}`;
      return prisma.user.create({
        data: {
          userId: id,
          fullName: id,
          email: `${id}@example.test`,
          role: UserRole.STUDENT,
          ...data,
        },
      });
    },
    bearer: (user) =>
      `Bearer ${app
        .get(JwtService, { strict: false })
        .sign({ sub: user.id, email: user.email, role: user.role })}`,
  };
}

async function emptyDatabase(prisma: PrismaService) {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  const names = tables.map(({ tablename }) => `"${tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE ${names} CASCADE`);
}
