/**
 * SQL Seed Generator: fictional students, theses, and pre-thesis applications
 *
 * Every student, name, email, ID, and thesis title is synthetic and generated
 * deterministically. This script reads no input files. Never add real student
 * or staff data here: the repository is public.
 *
 * Writes:
 *   sql/seed-students.sql                 full development dataset
 *   sql/seed-students-theses-staging.sql  SEM2-2526 students + theses only
 *
 * Run AFTER npm run db:reset (which runs the Prisma seed first)
 *
 * Usage:
 *   node server/prisma/generate-seed-sql.js
 *   cd server && npx prisma db execute --file prisma/sql/seed-students.sql
 */

const fs = require('fs');
const path = require('path');

// ============ CONFIGURATION ============

const INSTRUCTORS = [
  'INST001', 'INST002', 'INST003', 'INST004', 'INST005', 'INST006',
  'INST007', 'INST008', 'INST009', 'INST010', 'INST011', 'INST012',
  'INST013', 'INST014', 'INST015', 'INST016', 'INST017', 'INST018',
  'INST019', 'INST020', 'INST021', 'INST022', 'INST023',
];
const ADMIN_ID = 'ADMIN001';

// Period code
const PERIOD_SEM22526 = 'SEM2-2526';

// Verification dates (matching existing seed)
const VERIFY_DATE_SEM22526 = '2026-03-09';

// Instructor userId → domain names (must match seed.ts domain names exactly)
const INSTRUCTOR_DOMAINS = {
  'INST001': ['Artificial Intelligence', 'Natural Language Processing', 'Machine Learning', 'Deep Learning'],
  'INST002': ['Embedded Systems', 'FPGA Design', 'Internet of Things', 'Computer Architecture'],
  'INST003': ['Internet of Things', 'Edge Computing', 'Embedded Systems'],
  'INST004': ['Machine Learning', 'Computer Vision', 'Medical Imaging', 'Data Science'],
  'INST005': ['Large Language Models', 'Artificial Intelligence', 'Natural Language Processing', 'Machine Learning'],
  'INST006': ['Computer Vision', 'Deep Learning', 'Machine Learning', 'Image Segmentation'],
  'INST007': ['Internet of Things', 'Smart Home', 'Embedded Systems', 'Machine Learning'],
  'INST008': ['Cybersecurity', 'Cryptography', 'Computer Networks', 'Cloud Computing'],
  'INST009': ['Software Engineering', 'Web Technologies', 'Backend Engineering'],
  'INST010': ['Educational Technology', 'E-Learning', 'Learning Analytics'],
  'INST011': ['Computer Vision', 'Image Processing', 'Deep Learning', 'Generative AI'],
  'INST012': ['Internet of Things', 'Machine Learning', 'Recommender Systems', 'Web Technologies'],
  'INST013': ['Software Engineering', 'Web Technologies', 'Frontend Engineering'],
  'INST014': ['Data Science', 'Natural Language Processing', 'Knowledge Graphs', 'Machine Learning'],
  'INST015': ['Machine Learning', 'Data Science', 'Predictive Analytics', 'Health Informatics'],
  'INST016': ['Computer Vision', 'Deep Learning', 'Medical Imaging', 'Machine Learning'],
  'INST017': ['Web Technologies', 'Recommender Systems', 'Software Engineering'],
  'INST018': ['Artificial Intelligence', 'Virtual Reality', 'Augmented Reality', 'Software Engineering'],
  'INST019': ['Artificial Intelligence', 'Internet of Things', 'Machine Learning', 'Web Technologies'],
  'INST020': ['Blockchain', 'Cybersecurity', 'Smart Contracts', 'Distributed Systems'],
  'INST021': ['Deep Learning', 'Computer Vision', 'Federated Learning', 'Signal Processing'],
  'INST022': ['Signal Processing', 'Machine Learning', 'Distributed Systems'],
  'INST023': ['Mobile Computing', 'Embedded Systems', 'Computer Networks'],
};

// ============ HELPERS ============

function escapeSQL(str) {
  return str.replace(/'/g, "''");
}

function majorFromStudentId(studentId) {
  const code = studentId.substring(2, 4);
  const map = {
    'IT': 'Information Technology',
    'CS': 'Computer Science',
    'DS': 'Data Science',
    'CE': 'Computer Engineering',
    'NE': 'Network Engineering',
  };
  return map[code] || code;
}

/** Subquery: get domain UUID by name */
function domainRef(name) {
  return `(SELECT id FROM domains WHERE name = '${escapeSQL(name)}')`;
}

/** Subquery: get period UUID by code */
function periodRef(code) {
  return `(SELECT id FROM periods WHERE code = '${code}')`;
}

/** Subquery: get user UUID by userId */
function userRef(userId) {
  return `(SELECT id FROM users WHERE "userId" = '${userId}')`;
}

/** Subquery: get thesis UUID by studentUserId + period */
function thesisRef(studentUserId, periodCode) {
  return `(SELECT id FROM theses WHERE "studentUserId" = '${studentUserId}' AND "periodId" = ${periodRef(periodCode)})`;
}

/** Subquery: get pre-thesis topic UUID by topic code */
function topicRef(topicCode) {
  return `(SELECT id FROM pre_thesis_topics WHERE "topicCode" = '${topicCode}')`;
}

/** Subquery: reuse existing bcrypt hash from the demo student */
function passwordRef() {
  return `(SELECT password FROM users WHERE "userId" = 'ITCSIU22900' LIMIT 1)`;
}

// ============ SYNTHETIC DATA ============

const THESIS_COUNT = 219;
const SUMMER_STUDENT_COUNT = 25;

// Sequence numbers start at 901 to stay clear of IDs issued to real students.
// ITCSIU22900 (demo student) and ITCSIU22999 (documentation example) are reserved.
const FIRST_SEQUENCE = 901;
const SEQUENCES_PER_COHORT = 98;
const COHORTS = ['ITITIU22', 'ITCSIU22', 'ITDSIU22', 'ITITIU21', 'ITCSIU21'];

const THESIS_METHODS = [
  'A Web-Based Platform', 'A Mobile Application', 'A Deep Learning Approach',
  'A Recommendation System', 'A Real-Time Monitoring System', 'A Microservices Architecture',
  'An Explainable AI Model', 'A Blockchain-Based Solution', 'A Conversational Assistant',
  'An IoT Framework', 'A Data Analytics Dashboard', 'A Computer Vision Pipeline',
  'A Federated Learning Framework', 'A Knowledge Graph', 'A Decision Support System',
];
const THESIS_APPLICATIONS = [
  'Library Management', 'Crop Disease Detection', 'Course Scheduling',
  'Warehouse Inventory', 'Public Transport Planning', 'Energy Consumption Forecasting',
  'Online Language Learning', 'Waste Classification', 'Event Ticketing',
  'Air Quality Analysis', 'Customer Support', 'Recipe Planning',
  'Parking Management', 'Museum Guidance', 'Equipment Maintenance',
];

/** Build the nth fictional student (0-based). */
function syntheticStudent(index) {
  const cohort = COHORTS[index % COHORTS.length];
  const offset = Math.floor(index / COHORTS.length);
  if (offset >= SEQUENCES_PER_COHORT) {
    throw new Error(`No fictional student ID available for index ${index}`);
  }
  const studentId = `${cohort}${FIRST_SEQUENCE + offset}`;
  return {
    studentId,
    studentName: `Demo Student ${String(index + 1).padStart(3, '0')}`,
    majorFull: majorFromStudentId(studentId),
  };
}

function buildThesisEntries() {
  return Array.from({ length: THESIS_COUNT }, (_, i) => {
    const method = THESIS_METHODS[i % THESIS_METHODS.length];
    const application = THESIS_APPLICATIONS[Math.floor(i / THESIS_METHODS.length)];
    return {
      ...syntheticStudent(i),
      supervisorId: INSTRUCTORS[i % INSTRUCTORS.length],
      thesisTitle: `${method} for ${application}`,
      credits: 120 + (i % 21),
    };
  });
}

function buildSummerStudents() {
  return Array.from({ length: SUMMER_STUDENT_COUNT }, (_, i) =>
    syntheticStudent(THESIS_COUNT + i),
  );
}

// ============ SQL GENERATORS ============

function generateUsers(entries) {
  let sql = `-- =============================================================================
-- SECTION 1: INSERT ${entries.length} STUDENT USERS (skip if already exists)
-- =============================================================================

INSERT INTO users (id, "userId", "fullName", email, password, role, major, program, "authProvider", "createdAt", "updatedAt")
VALUES
`;

  const rows = entries.map((e, i) => {
    const email = `${e.studentId.toLowerCase()}@example.com`;
    const comma = i < entries.length - 1 ? ',' : '';
    return `  (gen_random_uuid(), '${e.studentId}', '${escapeSQL(e.studentName)}', '${email}', ${passwordRef()}, 'STUDENT', '${escapeSQL(e.majorFull)}', 'IU', 'local', NOW(), NOW())${comma}`;
  });

  sql += rows.join('\n') + '\nON CONFLICT ("userId") DO NOTHING;\n\n';
  return sql;
}

function generateTheses(entries) {
  // All 219 theses are SUBMITTED — ready for reviewer assignment
  function statusForIndex() {
    return 'SUBMITTED';
  }

  let sql = `-- =============================================================================
-- SECTION 2: THESES FOR SEM2-2526 - ${entries.length} theses
-- =============================================================================

INSERT INTO theses (id, "periodId", "instructorId",
  "studentId", "studentUserId", "studentName",
  "thesisTitle", goals, status,
  "enrollmentStatus", "creditsVerified", "enrollmentVerifiedBy", "enrollmentVerifiedAt",
  "createdAt", "updatedAt")
VALUES
`;

  const rows = entries.map((e, i) => {
    const status = statusForIndex(i);
    const goals = 'Research and development project for thesis requirements.';
    const comma = i < entries.length - 1 ? ',' : ';';

    return `  (gen_random_uuid(), ${periodRef(PERIOD_SEM22526)}, ${userRef(e.supervisorId)},
    ${userRef(e.studentId)}, '${e.studentId}', '${escapeSQL(e.studentName)}',
    '${escapeSQL(e.thesisTitle)}', '${goals}', '${status}',
    'VERIFIED', ${e.credits}, ${userRef(ADMIN_ID)}, '${VERIFY_DATE_SEM22526}',
    NOW(), NOW())${comma}`;
  });

  sql += rows.join('\n') + '\n\n';
  return { sql, entries };
}

function generateRegistrationForms(entries) {
  let sql = `-- =============================================================================
-- SECTION 3: THESIS REGISTRATION FORMS (${entries.length} rows)
-- =============================================================================

INSERT INTO thesis_topic_registration_forms (id, "thesisId", "allSigned", "createdAt", "updatedAt")
VALUES
`;

  const rows = entries.map((e, i) => {
    const comma = i < entries.length - 1 ? ',' : ';';
    return `  (gen_random_uuid(), ${thesisRef(e.studentId, PERIOD_SEM22526)}, false, NOW(), NOW())${comma}`;
  });

  sql += rows.join('\n') + '\n\n';
  return sql;
}

function generateThesisDomains(entries) {
  const rows = [];
  for (const e of entries) {
    const instructorDomains = INSTRUCTOR_DOMAINS[e.supervisorId] || [];
    for (const domainName of instructorDomains) {
      rows.push(`  (${thesisRef(e.studentId, PERIOD_SEM22526)}, ${domainRef(domainName)})`);
    }
  }

  if (rows.length === 0) return '';

  let sql = `-- =============================================================================
-- SECTION 4: THESIS DOMAIN ASSIGNMENTS (${rows.length} rows)
-- =============================================================================

INSERT INTO thesis_domains ("thesisId", "domainId")
VALUES
`;
  sql += rows.join(',\n') + ';\n\n';
  return sql;
}

function generateSEM12627PreThesisApplications(entries) {
  // Reuse students already inserted in Section 1
  const reusedStudents = entries.slice(0, 4).map((e) => e.studentId);

  const applications = [
    { studentUserId: reusedStudents[0], topicCode: 'S12627T001', motivation: 'Interested in privacy-preserving ML systems.' },
    { studentUserId: reusedStudents[0], topicCode: 'S12627T002', motivation: 'Wants to work on Vietnamese legal NLP tasks.' },
    { studentUserId: reusedStudents[1], topicCode: 'S12627T003', motivation: 'Focuses on real-time CV deployment at edge.' },
    { studentUserId: reusedStudents[1], topicCode: 'S12627C001', motivation: 'Has prior experience with smart contracts.' },
    { studentUserId: reusedStudents[2], topicCode: 'S12627C002', motivation: 'Strong IoT interest with embedded background.' },
    { studentUserId: reusedStudents[2], topicCode: 'S12627T004', motivation: 'Interested in interpretable healthcare AI.' },
    { studentUserId: reusedStudents[3], topicCode: 'S12627T001', motivation: 'Wants to compare FL with centralized training.' },
    { studentUserId: reusedStudents[3], topicCode: 'S12627T003', motivation: 'Interested in object tracking optimization.' },
    { studentUserId: reusedStudents[3], topicCode: 'S12627C001', motivation: 'Interested in credential verification platforms.' },
  ];

  let sql = `-- =============================================================================
-- SECTION 5: SEM1-2627 PRE-THESIS APPLICATIONS (${applications.length} rows, reused students)
-- =============================================================================

INSERT INTO pre_thesis_applications (
  id, "studentId", "periodId", "topicId",
  status, "motivationLetter", "createdAt", "updatedAt"
)
VALUES
`;

  const appRows = applications.map((a, i) => {
    const comma = i < applications.length - 1 ? ',' : '';
    return `  (gen_random_uuid(), ${userRef(a.studentUserId)}, ${periodRef('SEM1-2627')}, ${topicRef(a.topicCode)}, 'PENDING_INSTRUCTOR_REVIEW', '${escapeSQL(a.motivation)}', NOW(), NOW())${comma}`;
  });

  sql += appRows.join('\n') + `\nON CONFLICT ("studentId", "topicId") DO NOTHING;\n\n`;
  return { sql, reusedStudentCount: reusedStudents.length, applicationCount: applications.length };
}

// ============ SEM3-2526 (SUMMER) GENERATORS ============

function generateSem3Users(entries) {
  if (entries.length === 0) return '';

  let sql = `-- =============================================================================
-- SECTION 6: INSERT ${entries.length} SUMMER SEMESTER (SEM3-2526) STUDENT USERS
-- =============================================================================

INSERT INTO users (id, "userId", "fullName", email, password, role, major, program, "authProvider", "createdAt", "updatedAt")
VALUES
`;

  const rows = entries.map((e, i) => {
    const email = `${e.studentId.toLowerCase()}@example.com`;
    const comma = i < entries.length - 1 ? ',' : '';
    return `  (gen_random_uuid(), '${e.studentId}', '${escapeSQL(e.studentName)}', '${email}', ${passwordRef()}, 'STUDENT', '${escapeSQL(e.majorFull)}', 'IU', 'local', NOW(), NOW())${comma}`;
  });

  sql += rows.join('\n') + '\nON CONFLICT ("userId") DO NOTHING;\n\n';
  return sql;
}

function generateSem3PreThesisApplications(sem3Students) {
  if (sem3Students.length === 0) return { sql: '', studentCount: 0, applicationCount: 0 };

  const topicCodes = ['S32526C001', 'S32526T001', 'S32526T002', 'S32526C002', 'S32526T003'];
  const motivations = {
    'S32526C001': 'Interested in enterprise web development and management systems.',
    'S32526T001': 'Passionate about machine learning research and data analysis applications.',
    'S32526T002': 'Eager to explore cross-platform mobile app development.',
    'S32526C002': 'Fascinated by IoT environmental monitoring systems.',
    'S32526T003': 'Interested in applying AI to medical diagnosis.',
  };

  const applications = [];
  for (let i = 0; i < sem3Students.length; i++) {
    const student = sem3Students[i];
    // Each student applies to 2 topics (round-robin)
    const topic1 = topicCodes[i % topicCodes.length];
    const topic2 = topicCodes[(i + 1) % topicCodes.length];
    applications.push({ studentUserId: student.studentId, topicCode: topic1, motivation: motivations[topic1] });
    applications.push({ studentUserId: student.studentId, topicCode: topic2, motivation: motivations[topic2] });
    // Every 3rd student gets a 3rd application
    if (i % 3 === 0) {
      const topic3 = topicCodes[(i + 2) % topicCodes.length];
      applications.push({ studentUserId: student.studentId, topicCode: topic3, motivation: motivations[topic3] });
    }
  }

  let sql = `-- =============================================================================
-- SECTION 7: SEM3-2526 PRE-THESIS APPLICATIONS (${applications.length} rows, ${sem3Students.length} students)
-- =============================================================================

INSERT INTO pre_thesis_applications (
  id, "studentId", "periodId", "topicId",
  status, "motivationLetter", "createdAt", "updatedAt"
)
VALUES
`;

  const appRows = applications.map((a, i) => {
    const comma = i < applications.length - 1 ? ',' : '';
    return `  (gen_random_uuid(), ${userRef(a.studentUserId)}, ${periodRef('SEM3-2526')}, ${topicRef(a.topicCode)}, 'PENDING_INSTRUCTOR_REVIEW', '${escapeSQL(a.motivation)}', NOW(), NOW())${comma}`;
  });

  sql += appRows.join('\n') + `\nON CONFLICT ("studentId", "topicId") DO NOTHING;\n\n`;
  return { sql, studentCount: sem3Students.length, applicationCount: applications.length };
}

// ============ MAIN ============

function wrapSql(fileName, description, body) {
  return `-- =============================================================================
-- SQL Seed: ${description}
-- Generated by generate-seed-sql.js - do not edit by hand.
-- All people, IDs, emails, and thesis titles are fictional.
--
-- Run AFTER npm run db:reset (which runs the Prisma seed first)
-- Usage: cd server && npx prisma db execute --file prisma/sql/${fileName}
-- =============================================================================

BEGIN;

${body}COMMIT;
`;
}

function main() {
  const entries = buildThesisEntries();
  const summerStudents = buildSummerStudents();

  const thesisSql =
    generateUsers(entries) +
    generateTheses(entries).sql +
    generateRegistrationForms(entries) +
    generateThesisDomains(entries);
  const nextSemester = generateSEM12627PreThesisApplications(entries);
  const summer = generateSem3PreThesisApplications(summerStudents);

  const files = {
    'seed-students.sql': [
      `${entries.length} theses, ${summerStudents.length} summer students, and applications`,
      thesisSql + nextSemester.sql + generateSem3Users(summerStudents) + summer.sql,
    ],
    'seed-students-theses-staging.sql': [
      `${entries.length} students + theses (SEM2-2526)`,
      thesisSql,
    ],
  };
  for (const [fileName, [description, body]] of Object.entries(files)) {
    fs.writeFileSync(
      path.join(__dirname, 'sql', fileName),
      wrapSql(fileName, description, body),
      'utf-8',
    );
    console.log(`[GENERATOR] Wrote sql/${fileName}`);
  }
  console.log(
    `[GENERATOR] ${entries.length} theses, ${summerStudents.length} summer students, ` +
      `${nextSemester.applicationCount + summer.applicationCount} applications`,
  );
}

main();
