/**
 * Shared Prisma mock factory for unit tests.
 *
 * Usage:
 *   import { createMockPrismaService } from '../../test/helpers/prisma.mock';
 *   const prisma = createMockPrismaService();
 *   { provide: PrismaService, useValue: prisma }
 */

function createModelMock() {
  return {
    findUnique: jest.fn(),
    findUniqueOrThrow: jest.fn(),
    findFirst: jest.fn(),
    findFirstOrThrow: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    createMany: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
    upsert: jest.fn(),
    delete: jest.fn(),
    deleteMany: jest.fn(),
    count: jest.fn(),
    aggregate: jest.fn(),
    groupBy: jest.fn(),
  };
}

export function createMockPrismaService() {
  const mock = {
    // Core models
    user: createModelMock(),
    period: createModelMock(),
    notification: createModelMock(),

    // Pre-thesis workflow
    preThesisTopic: createModelMock(),
    preThesisTopicTemplate: createModelMock(),
    preThesisApplication: createModelMock(),
    preThesis: createModelMock(),
    preThesisSubmission: createModelMock(),

    // Thesis workflow
    thesis: createModelMock(),
    thesisSubmission: createModelMock(),
    thesisTopicRegistrationForm: createModelMock(),

    // Verification & enrollment
    courseEnrollment: createModelMock(),
    enrollmentBatch: createModelMock(),
    verificationDiscrepancy: createModelMock(),
    verificationBatch: createModelMock(),
    batchCreditRequirement: createModelMock(),

    // Domain groups
    domainGroup: createModelMock(),
    domainGroupMember: createModelMock(),

    // Grading & defense
    domain: createModelMock(),
    preThesisTopicDomain: createModelMock(),
    instructorDomain: createModelMock(),
    thesisReviewer: createModelMock(),
    thesisGrade: createModelMock(),
    defenseCouncil: createModelMock(),
    councilMember: createModelMock(),
    defenseCouncilThesis: createModelMock(),
    gradeCriteria: createModelMock(),

    // Draft suggestions
    suggestionDraft: createModelMock(),

    // Prisma client methods
    $transaction: jest.fn((callbackOrArray) => {
      if (typeof callbackOrArray === 'function') {
        // Interactive transaction — pass the mock itself as the tx client
        return callbackOrArray(mock);
      }
      // Array of promises
      return Promise.all(callbackOrArray);
    }),
    $connect: jest.fn(),
    $disconnect: jest.fn(),
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
  };

  return mock;
}

export type MockPrismaService = ReturnType<typeof createMockPrismaService>;
