---
name: test
description: Use when writing or modifying unit tests for NestJS services in the server/ directory. Covers service-layer testing, Prisma mocking, EventEmitter verification, and test execution.
user-invocable: true
allowed-tools: Read, Grep, Glob, Edit, Write, Bash(cd server && npx jest *), Bash(cd server && npm test *), Bash(cd server && npm run test*)
argument-hint: [service name or file path to test]
---

# Backend Unit Testing — Thesis Management System

## Pre-Check (ALWAYS do before writing tests)

1. **Read the service file** — understand every method, its dependencies, and business logic
2. **Read `server/CLAUDE.md`** (as a hint) — understand the business rules relevant to the service
3. **Read `server/prisma/schema.prisma`** — understand the models and enums involved (this is ground truth for types)
4. **Identify ALL constructor dependencies** — every injected service needs a mock. Grep the actual constructor, do not rely on the dependency table below (it may be outdated).
5. **Check `server/src/test/helpers/prisma.mock.ts`** — use the shared mock factory

## Test File Conventions

- **Location**: Co-located with the service — `<service-name>.service.spec.ts` next to `<service-name>.service.ts`
- **Naming**: `describe('ServiceName')` → nested `describe('methodName')` → `it('should ...')`
- **One file per service** — do NOT combine multiple services in one test file

## Test File Template

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { MyService } from './my.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { createMockPrismaService } from '../../test/helpers/prisma.mock';
// Import other dependency types as needed

describe('MyService', () => {
  let service: MyService;
  let prisma: ReturnType<typeof createMockPrismaService>;
  // Declare other mocked dependencies

  beforeEach(async () => {
    prisma = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MyService,
        { provide: PrismaService, useValue: prisma },
        // Add other mocked providers here
      ],
    }).compile();

    service = module.get<MyService>(MyService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('methodName', () => {
    it('should [happy path description]', async () => {
      // Arrange: set up mock return values
      // Act: call the method
      // Assert: verify result and side effects
    });

    it('should throw [ErrorType] when [condition]', async () => {
      // Arrange
      // Act & Assert
      await expect(service.methodName(args)).rejects.toThrow(ErrorType);
    });
  });
});
```

## Mocking Dependencies

### PrismaService — Use the shared mock factory

```typescript
import { createMockPrismaService } from '../../test/helpers/prisma.mock';

const prisma = createMockPrismaService();
// Usage: prisma.user.findUnique.mockResolvedValue({ id: 'u1', ... });
```

### EventEmitter2

```typescript
import { EventEmitter2 } from '@nestjs/event-emitter';

{ provide: EventEmitter2, useValue: { emit: jest.fn(), emitAsync: jest.fn() } }

// Assert: expect(eventEmitter.emit).toHaveBeenCalledWith(
//   NOTIFICATION_EVENTS.APPLICATION_SUBMITTED,
//   expect.objectContaining({ applicationId: 'app-1' }),
// );
```

### MinioService

```typescript
import { MinioService } from '../../infra/minio/minio.service';

{
  provide: MinioService,
  useValue: {
    putObject: jest.fn().mockResolvedValue(undefined),
    getObject: jest.fn().mockResolvedValue(Buffer.from('test')),
    removeObject: jest.fn().mockResolvedValue(undefined),
    bucketExists: jest.fn().mockResolvedValue(true),
    makeBucket: jest.fn().mockResolvedValue(undefined),
  },
}
```

### CreditCheckerService

```typescript
import { CreditCheckerService } from '../../shared/services/credit-checker.service';

{
  provide: CreditCheckerService,
  useValue: {
    verifyStudentCredits: jest.fn().mockResolvedValue({ success: true, minimumRequired: 105, actualCredits: 110 }),
    getRequirement: jest.fn().mockResolvedValue({ totalRequiredCredits: 126, thesisCourseCredits: 10, minimumPercentage: 0.9 }),
    calculateMinimumCredits: jest.fn().mockReturnValue(105),
  },
}
```

### AppConfigService

```typescript
import { AppConfigService } from '../../shared/services/config.service';

{ provide: AppConfigService, useValue: { get: jest.fn().mockReturnValue('test-value') } }
```

### MailerService

```typescript
import { MailerService } from '@nestjs-modules/mailer';

{ provide: MailerService, useValue: { sendMail: jest.fn().mockResolvedValue(undefined) } }
```

### Bull Queue

```typescript
import { getQueueToken } from '@nestjs/bull';

{ provide: getQueueToken('enrollment-queue'), useValue: { add: jest.fn(), process: jest.fn() } }
```

### WebSocket Gateways

```typescript
// For any gateway (NotificationsGateway, CourseEnrollmentsGateway, etc.)
{
  provide: SomeGateway,
  useValue: {
    sendToUser: jest.fn(),
    sendUnreadCount: jest.fn(),
    emit: jest.fn(),
  },
}
```

### forwardRef Dependencies

If the service uses `@Inject(forwardRef(() => OtherService))`, just mock it normally:

```typescript
{ provide: OtherService, useValue: { someMethod: jest.fn() } }
```

## What to Test Per Method

For each service method, cover these categories:

| Category | What to verify |
|----------|---------------|
| **Happy path** | Correct return value, correct Prisma calls, correct event emissions |
| **Validation errors** | `NotFoundException`, `BadRequestException`, `ForbiddenException`, `ConflictException` |
| **Business rules** | Period status enforcement, slot management, credit verification |
| **Side effects** | EventEmitter.emit called with correct payload, gateway notifications |
| **Edge cases** | Null inputs, empty arrays, boundary values |
| **Transaction behavior** | `$transaction` callback receives correct operations |

### Business-Rule Test Examples (Project-Specific)

```typescript
// Period status enforcement
it('should throw BadRequestException if period is not in REGISTRATION status', async () => {
  prisma.period.findUnique.mockResolvedValue({ id: 'p1', status: 'ARCHIVED' });
  await expect(service.applyForTopic('s1', dto)).rejects.toThrow(BadRequestException);
});

// Slot management
it('should increment currentStudents and mark topic FULL when slots exhausted', async () => {
  prisma.preThesisTopic.findUnique.mockResolvedValue({ maxStudents: 2, currentStudents: 1 });
  // ... test that update sets currentStudents: 2 and status: 'FULL'
});

// Credit verification
it('should set status to PENDING_CREDIT_UPDATE when credits are null', async () => {
  creditChecker.verifyStudentCredits.mockResolvedValue({ success: false, reason: 'Credit data not available' });
  // ... test that enrollment status becomes PENDING_CREDIT_UPDATE
});

// Event emission
it('should emit APPLICATION_SUBMITTED event after successful application', async () => {
  // ... setup
  await service.applyForTopic('s1', dto);
  expect(eventEmitter.emit).toHaveBeenCalledWith(
    NOTIFICATION_EVENTS.APPLICATION_SUBMITTED,
    expect.objectContaining({ studentId: 's1' }),
  );
});
```

## Test Data Factories

Create minimal test data — only include fields the method actually uses:

```typescript
// Good: minimal, focused
const mockPeriod = { id: 'p1', status: 'REGISTRATION', isActive: true };
const mockTopic = { id: 't1', status: 'ACTIVE', maxStudents: 3, currentStudents: 1, instructorId: 'i1', periodId: 'p1' };
const mockStudent = { id: 's1', userId: 'ITCSIU22001', fullName: 'Test Student', role: 'STUDENT' };

// Bad: including every field when testing one method
const mockPeriod = { id: 'p1', code: 'SEM12025', status: 'REGISTRATION', isActive: true,
  registrationStartDate: new Date(), registrationEndDate: new Date(), ... 20 more fields };
```

## Critical Rules (NEVER violate)

1. **ALWAYS `afterEach(() => jest.clearAllMocks())`** — prevents test pollution
2. **NEVER mock the service under test** — only mock its dependencies
3. **NEVER test decorators/guards** in unit tests — those belong in e2e tests
4. **ALWAYS `await` async methods** — missing await causes false positives
5. **Use `expect.objectContaining()`** for partial matching — avoid brittle exact matches
6. **NEVER import the real PrismaService** as a provider — always use the mock factory
7. **Group tests by method** using nested `describe` blocks
8. **Test error paths explicitly** — especially for try/catch blocks that swallow errors
9. **Do NOT test Logger calls** unless logging IS the business logic
10. **Keep tests independent** — no test should depend on another test's state

## Test Execution Commands

```bash
# Run all tests
cd server && npm test

# Run tests for a specific service
cd server && npx jest --testPathPattern=notifications.service.spec

# Run a single test file
cd server && npx jest src/modules/notifications/notifications.service.spec.ts

# Watch mode (re-runs on file change)
cd server && npm run test:watch

# Coverage report
cd server && npm run test:cov

# Run tests matching a pattern
cd server && npx jest --testNamePattern="should create notification"
```

## Service Dependency Reference

Quick lookup for what each service injects:

| Service | Dependencies to Mock |
|---------|---------------------|
| `PreThesisApplicationsService` | `PrismaService`, `AppConfigService`, `PreThesisApplicationsGateway`, `EventEmitter2` |
| `ThesisService` | `PrismaService`, `EventEmitter2` |
| `ThesisEnrollmentsService` | `PrismaService`, `CreditCheckerService`, `EventEmitter2` |
| `ThesisRegistrationFormsService` | `PrismaService`, `MinioService`, `EventEmitter2` |
| `CourseEnrollmentsService` | `PrismaService`, `MinioService`, `CreditCheckerService`, `Queue` (Bull), `CourseEnrollmentsGateway`, `EventEmitter2`, `VerificationDiscrepanciesService` |
| `NotificationsService` | `PrismaService`, `MailerService`, `NotificationsGateway`, `AppConfigService` |
| `NotificationListener` | `NotificationsService` |
| `PeriodsService` | `PrismaService`, `EventEmitter2` |
| `CreditCheckerService` | `PrismaService` |
| `BatchRequirementsService` | `PrismaService` |
| `PreThesisTopicsService` | `PrismaService` |

## Workflow

1. Read the service file and identify all methods + dependencies (grep the constructor, don't trust external docs)
2. Create the `.spec.ts` file next to the service
3. Set up `beforeEach` with `Test.createTestingModule` and all mocked providers
4. Write tests method by method (happy path first, then errors, then edge cases)
5. Run with `cd server && npx jest <path> --verbose` to verify
6. Fix any failures — never leave failing tests

## Post-Test Verification

Before marking testing done:
- [ ] All tests pass: `cd server && npx jest <path> --verbose`
- [ ] No skipped tests (`.skip`) — either fix or delete
- [ ] Every public method has at least 1 happy path + 1 error path test
- [ ] Mock data matches current schema (verify field names against `prisma/schema.prisma`)
- [ ] EventEmitter assertions use the actual event constant name (grep `notification-events.ts`)
