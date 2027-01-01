import { Injectable } from '@nestjs/common';
import * as dotenv from 'dotenv';
import * as winston from 'winston';
import * as DailyRotateFile from 'winston-daily-rotate-file';

function colorizeStatus(status: number): string {
  if (status >= 500) return `\x1b[35m${status}\x1b[0m`;
  if (status >= 400) return `\x1b[31m${status}\x1b[0m`;
  if (status >= 300) return `\x1b[33m${status}\x1b[0m`;
  if (status >= 200) return `\x1b[32m${status}\x1b[0m`;
  return String(status);
}

@Injectable()
export class AppConfigService {
  constructor() {
    dotenv.config({
      path: `.env`,
    });

    // Replace \\n with \n to support multiline strings in AWS
    for (const envName of Object.keys(process.env)) {
      process.env[envName] = process.env[envName]?.replace(/\\n/g, '\n');
    }
  }

  public get(key: string): string {
    return process.env[key] || '';
  }

  public getNumber(key: string): number {
    return Number(this.get(key));
  }

  get nodeEnv(): string {
    return this.get('NODE_ENV') || 'development';
  }

  get isDev(): boolean {
    return this.nodeEnv === 'development';
  }

  get isProd(): boolean {
    return this.nodeEnv === 'production';
  }

  // App Configuration
  get appConfig() {
    return {
      nodeEnv: this.nodeEnv,
      port: this.getNumber('PORT') || 3000,
      apiPrefix: this.get('API_PREFIX') || 'api',
      corsOrigin: this.get('CORS_ORIGIN') || (this.isProd ? '' : '*'),

      // Registration period
      registrationStartDate:
        this.get('REGISTRATION_START_DATE') || '2024-02-01',
      registrationEndDate: this.get('REGISTRATION_END_DATE') || '2024-02-14',
      verificationStartDate:
        this.get('VERIFICATION_START_DATE') || '2024-02-15',

      // System limits
      maxApplicationsPerStudent:
        this.getNumber('MAX_APPLICATIONS_PER_STUDENT') || 3,
      maxStudentsPerInstructor:
        this.getNumber('MAX_STUDENTS_PER_INSTRUCTOR') || 10,
      sessionTimeout: this.getNumber('SESSION_TIMEOUT') || 3600000,

      // File upload
      uploadDest: this.get('UPLOAD_DEST') || './uploads',
      maxFileSize: this.getNumber('MAX_FILE_SIZE') || 10485760, // 10MB
      allowedFileTypes:
        this.get('ALLOWED_FILE_TYPES') || 'pdf,doc,docx,xls,xlsx,png,jpg,jpeg',

      // Bcrypt
      bcryptSaltRounds: this.getNumber('BCRYPT_SALT_ROUNDS') || 10,
    };
  }

  // Database Configuration
  get databaseConfig() {
    return {
      url: this.get('DATABASE_URL'),
    };
  }

  // Storage Configuration (Garage S3-compatible)
  get storageConfig() {
    const accessKey = this.get('STORAGE_ACCESS_KEY');
    const secretKey = this.get('STORAGE_SECRET_KEY');
    if (this.isProd && (!accessKey || !secretKey)) {
      throw new Error(
        'STORAGE_ACCESS_KEY and STORAGE_SECRET_KEY must be set in production',
      );
    }
    return {
      endPoint: this.get('STORAGE_ENDPOINT') || 'localhost',
      port: this.getNumber('STORAGE_PORT') || 3900,
      useSSL: this.get('STORAGE_USE_SSL') === 'true',
      region: this.get('STORAGE_REGION') || 'garage',
      accessKey: accessKey || 'thesisaccesskey00001',
      secretKey: secretKey || 'thesyssecretkey0000000000000000001',
      buckets: {
        THESIS_REGISTRATION_FORMS:
          this.get('STORAGE_BUCKET_THESIS_REGISTRATION_FORMS') ||
          'thesis-registration-forms',
        TRANSCRIPTS:
          this.get('STORAGE_BUCKET_TRANSCRIPTS') || 'thesis-transcripts',
        REPORTS: this.get('STORAGE_BUCKET_REPORTS') || 'thesis-reports',
        VERIFICATION_FILES:
          this.get('STORAGE_BUCKET_VERIFICATION_FILES') || 'verification-files',
        ENROLLMENT_FILES:
          this.get('STORAGE_BUCKET_ENROLLMENT_FILES') || 'enrollment-files',
      },
    };
  }

  // Redis Configuration
  get redisConfig() {
    return {
      host: this.get('REDIS_HOST') || 'localhost',
      port: this.getNumber('REDIS_PORT') || 6379,
      password: this.get('REDIS_PASSWORD') || '',
      db: this.getNumber('REDIS_DB'),
    };
  }

  // JWT Configuration
  get jwtConfig() {
    return {
      secret: this.get('JWT_SECRET') || 'your-super-secret-jwt-key-change-this',
      expiresIn: this.get('JWT_EXPIRATION') || '7d',
      refreshSecret:
        this.get('JWT_REFRESH_SECRET') || 'your-refresh-secret-key-change-this',
      refreshExpiresIn: this.get('JWT_REFRESH_EXPIRATION') || '30d',
    };
  }

  // Session Configuration (for OAuth state management)
  get sessionConfig() {
    return {
      secret: this.get('SESSION_SECRET') || this.jwtConfig.secret, // Fallback to JWT secret
      resave: false,
      saveUninitialized: false, // Only save when OAuth flow actually starts (passport writes state)
      cookie: {
        secure: this.isProd, // Use secure cookies in production
        httpOnly: true,
        maxAge: 10 * 60 * 1000, // 10 minutes - just for OAuth state
        sameSite: 'lax' as const,
      },
    };
  }

  // Auth method controls (prod-hardening)
  //
  // - passwordAuthEnabled: gates POST /auth/login. Defaults to false in prod, true elsewhere.
  // - adminEmails: whitelist of emails that resolve to UserRole.ADMIN on OAuth login.
  //   When non-empty it is authoritative: matching users are promoted to ADMIN; existing
  //   ADMINs not in the list are demoted on next OAuth login (per implementation decision).
  //   When empty the list is treated as "not configured" — role assignment falls back to
  //   email-domain rules and existing roles are left untouched.
  // - instructorRequirePreRegistration: when true, an @hcmiu.edu.vn OAuth attempt with no
  //   existing User row is rejected (admin must POST /instructors/pre-register first).
  //   Defaults to true in prod.
  get authConfig() {
    const passwordRaw = this.get('PASSWORD_AUTH_ENABLED');
    const preRegRaw = this.get('INSTRUCTOR_REQUIRE_PRE_REGISTRATION');
    const adminEmails = (this.get('ADMIN_EMAILS') || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    return {
      passwordAuthEnabled:
        passwordRaw === 'true'
          ? true
          : passwordRaw === 'false'
            ? false
            : !this.isProd,
      instructorRequirePreRegistration:
        preRegRaw === 'true'
          ? true
          : preRegRaw === 'false'
            ? false
            : this.isProd,
      adminEmails,
    };
  }

  // Microsoft OAuth Configuration
  get microsoftOAuthConfig() {
    return {
      enabled: this.get('MICROSOFT_OAUTH_ENABLED') === 'true',
      clientId: this.get('MICROSOFT_CLIENT_ID'),
      clientSecret: this.get('MICROSOFT_CLIENT_SECRET'),
      tenantId: this.get('MICROSOFT_TENANT_ID') || 'common',
      redirectUri:
        this.get('MICROSOFT_REDIRECT_URI') ||
        'http://localhost:3000/api/auth/microsoft/callback',
      studentDomain:
        this.get('MICROSOFT_STUDENT_DOMAIN') ||
        this.get('MICROSOFT_ALLOWED_DOMAIN') ||
        'student.hcmiu.edu.vn',
      instructorDomain:
        this.get('MICROSOFT_INSTRUCTOR_DOMAIN') || 'hcmiu.edu.vn',
      frontendCallbackUrl:
        this.get('FRONTEND_CALLBACK_URL') ||
        'http://localhost:5173/auth/callback',
    };
  }

  // winston Config
  get winstonConfig() {
    const jsonFormat = winston.format.combine(
      winston.format.timestamp(),
      winston.format.json(),
    );

    const httpOnlyFilter = winston.format((info) => {
      return info.context === 'HTTP' ? info : false;
    });

    return {
      transports: [
        // Dedicated API access log — structured JSON, HTTP requests only.
        // Each line contains: requestId, method, url, statusCode, responseTimeMs,
        // ip, userAgent, userId, userRole, referer, contentType, requestSize, etc.
        new DailyRotateFile({
          level: 'info',
          filename: `./logs/${this.nodeEnv}/api-%DATE%.log`,
          datePattern: 'YYYY-MM-DD',
          zippedArchive: true,
          maxSize: '50m',
          maxFiles: '30d',
          format: winston.format.combine(
            httpOnlyFilter(),
            winston.format.timestamp(),
            winston.format.json(),
          ),
        }),
        new DailyRotateFile({
          level: 'debug',
          filename: `./logs/${this.nodeEnv}/debug-%DATE%.log`,
          datePattern: 'YYYY-MM-DD',
          zippedArchive: true,
          maxSize: '20m',
          maxFiles: '14d',
          format: jsonFormat,
        }),
        new DailyRotateFile({
          level: 'error',
          filename: `./logs/${this.nodeEnv}/error-%DATE%.log`,
          datePattern: 'YYYY-MM-DD',
          zippedArchive: false,
          maxSize: '20m',
          maxFiles: '30d',
          handleExceptions: true,
          handleRejections: true,
          format: jsonFormat,
        }),
        new winston.transports.Console({
          level: 'debug',
          handleExceptions: true,
          format: winston.format.combine(
            winston.format.colorize(),
            winston.format.timestamp({
              format: 'DD-MM-YYYY HH:mm:ss',
            }),
            winston.format.printf((info) => {
              const { level, message, timestamp, context, trace, ...meta } =
                info;
              const ctx = context ? ` [${context}]` : '';
              const msgStr =
                typeof message === 'string' ? message : JSON.stringify(message);

              if (context === 'HTTP') {
                // Re-colorize the status code for the terminal only
                const coloredMsg = meta.statusCode
                  ? msgStr.replace(
                      String(meta.statusCode),
                      colorizeStatus(Number(meta.statusCode)),
                    )
                  : msgStr;
                const parts: string[] = [];
                if (meta.userId) parts.push(String(meta.userId));
                if (meta.userRole) parts.push(String(meta.userRole));
                if (meta.ip) parts.push(String(meta.ip));
                if (meta.requestId)
                  parts.push(`rid=${String(meta.requestId).slice(0, 8)}`);
                const suffix = parts.length ? ` | ${parts.join(' ')}` : '';
                return `${timestamp} ${level}:${ctx} ${coloredMsg}${suffix}`;
              }

              const stackStr = trace ? `\n${trace}` : '';
              return `${timestamp} ${level}:${ctx} ${msgStr}${stackStr}`;
            }),
          ),
        }),
      ],
      exitOnError: false,
    };
  }

  // AI Configuration (Gemini)
  get aiConfig() {
    return {
      geminiApiKey: this.get('GEMINI_API_KEY'),
      geminiModel: this.get('GEMINI_MODEL') || 'gemini-2.5-flash',
    };
  }

  // Email Configuration
  get emailConfig() {
    return {
      host: this.get('MAIL_HOST') || 'smtp.gmail.com',
      port: this.getNumber('MAIL_PORT') || 587,
      user: this.get('MAIL_USER') || '',
      password: this.get('MAIL_PASSWORD') || '',
      from:
        this.get('MAIL_FROM') || 'Thesis System <noreply@university.edu.vn>',
    };
  }
}
