/**
 * SQL Seed Generator for 218 Students + Theses + Pre-Theses
 *
 * Reads docs/student_data.txt and generates server/prisma/sql/seed-students.sql
 * Run AFTER npm run db:reset (which runs the Prisma seed first)
 *
 * Usage:
 *   node server/prisma/generate-seed-sql.js
 *   npx prisma db execute --file prisma/sql/seed-students.sql
 */

const fs = require('fs');
const path = require('path');

// ============ CONFIGURATION ============

const INSTRUCTORS = ['INST001', 'INST002', 'INST003', 'INST004', 'INST005', 'INST006', 'INST007', 'INST008', 'INST009', 'INST010', 'INST011', 'INST012'];
const ADMIN_ID = 'ADMIN001';

// Period codes
const PERIOD_HK12526 = 'HK12526';
const PERIOD_HK22526 = 'HK22526';

// Verification dates (matching existing seed)
const VERIFY_DATE_HK12526 = '2025-09-30';
const VERIFY_DATE_HK22526 = '2026-03-09';
const REVIEW_DATE_HK22526 = '2026-02-20';

// Pre-thesis topic definitions (with domain names matching seed.ts domains)
const PRE_THESIS_TOPICS = [
  { code: 'S22526T004', type: 'THESIS', title: 'Advanced Machine Learning for Time Series Forecasting', instructor: 'INST003', maxStudents: 8, domains: ['Data Science & Analytics', 'Artificial Intelligence & Machine Learning'] },
  { code: 'S22526T005', type: 'THESIS', title: 'Software Architecture Patterns for Microservices', instructor: 'INST004', maxStudents: 8, domains: ['Software Engineering', 'Software Architecture'] },
  { code: 'S22526T006', type: 'THESIS', title: 'Big Data Processing Pipeline Design', instructor: 'INST005', maxStudents: 8, domains: ['Data Science & Analytics', 'Big Data Engineering'] },
  { code: 'S22526C003', type: 'CAPSTONE', title: 'Full-Stack E-Commerce Platform Development', instructor: 'INST001', maxStudents: 10, domains: ['Software Engineering', 'Web Technologies'] },
  { code: 'S22526C004', type: 'CAPSTONE', title: 'Computer Vision for Industrial Quality Control', instructor: 'INST002', maxStudents: 10, domains: ['Computer Vision & Image Processing', 'Artificial Intelligence & Machine Learning'] },
  { code: 'S22526C005', type: 'CAPSTONE', title: 'IoT-based Smart Campus Monitoring System', instructor: 'INST006', maxStudents: 10, domains: ['Internet of Things', 'Embedded Systems'] },
];

// Instructor → domain names (must match seed.ts exactly)
const INSTRUCTOR_DOMAINS = {
  'INST001': ['Software Engineering', 'Web Technologies', 'Artificial Intelligence & Machine Learning'],
  'INST002': ['Artificial Intelligence & Machine Learning', 'Computer Vision & Image Processing', 'Deep Learning'],
  'INST003': ['Data Science & Analytics', 'Natural Language Processing'],
  'INST004': ['Software Engineering', 'Software Architecture', 'Computer Networks & Security'],
  'INST005': ['Data Science & Analytics', 'Big Data Engineering'],
  'INST006': ['Computer Networks & Security', 'Internet of Things', 'Embedded Systems'],
  'INST007': ['Cloud Computing', 'Distributed Systems', 'DevOps & Site Reliability'],
  'INST008': ['Blockchain & Distributed Ledger', 'Cybersecurity', 'Computer Networks & Security'],
  'INST009': ['Mobile Computing', 'Web Technologies', 'UI/UX Design & Research'],
  'INST010': ['Database Systems', 'Big Data Engineering'],
  'INST011': ['Artificial Intelligence & Machine Learning', 'Natural Language Processing', 'Deep Learning'],
  'INST012': ['Software Architecture', 'Software Engineering'],
};

// Application status distribution per topic
// Order within each topic: VERIFIED first, then ACCEPTED, then PENDING, then DENIED
const TOPIC_APP_DISTRIBUTION = [
  // S22526T004: 7 apps
  { topicIdx: 0, statuses: ['VERIFIED', 'VERIFIED', 'VERIFIED', 'INSTRUCTOR_ACCEPTED', 'PENDING_INSTRUCTOR_REVIEW', 'PENDING_INSTRUCTOR_REVIEW', 'INSTRUCTOR_DENIED'] },
  // S22526T005: 7 apps
  { topicIdx: 1, statuses: ['VERIFIED', 'VERIFIED', 'VERIFIED', 'INSTRUCTOR_ACCEPTED', 'INSTRUCTOR_ACCEPTED', 'PENDING_INSTRUCTOR_REVIEW', 'INSTRUCTOR_DENIED'] },
  // S22526T006: 6 apps
  { topicIdx: 2, statuses: ['VERIFIED', 'VERIFIED', 'INSTRUCTOR_ACCEPTED', 'PENDING_INSTRUCTOR_REVIEW', 'PENDING_INSTRUCTOR_REVIEW', 'INSTRUCTOR_DENIED'] },
  // S22526C003: 6 apps
  { topicIdx: 3, statuses: ['VERIFIED', 'VERIFIED', 'VERIFIED', 'INSTRUCTOR_ACCEPTED', 'PENDING_INSTRUCTOR_REVIEW', 'INSTRUCTOR_DENIED'] },
  // S22526C004: 6 apps
  { topicIdx: 4, statuses: ['VERIFIED', 'VERIFIED', 'INSTRUCTOR_ACCEPTED', 'INSTRUCTOR_ACCEPTED', 'PENDING_INSTRUCTOR_REVIEW', 'INSTRUCTOR_DENIED'] },
  // S22526C005: 6 apps
  { topicIdx: 5, statuses: ['VERIFIED', 'VERIFIED', 'INSTRUCTOR_ACCEPTED', 'PENDING_INSTRUCTOR_REVIEW', 'PENDING_INSTRUCTOR_REVIEW', 'PENDING_INSTRUCTOR_REVIEW'] },
];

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

/** Subquery: get user fullName by userId */
function userNameRef(userId) {
  return `(SELECT "fullName" FROM users WHERE "userId" = '${userId}')`;
}

/** Subquery: get thesis UUID by studentUserId + period */
function thesisRef(studentUserId, periodCode) {
  return `(SELECT id FROM theses WHERE "studentUserId" = '${studentUserId}' AND "periodId" = ${periodRef(periodCode)})`;
}

/** Subquery: get pre-thesis topic UUID by topicCode */
function topicRef(topicCode) {
  return `(SELECT id FROM pre_thesis_topics WHERE "topicCode" = '${topicCode}')`;
}

/** Subquery: get application UUID by student + topic */
function applicationRef(studentUserId, topicCode) {
  return `(SELECT id FROM pre_thesis_applications WHERE "studentId" = ${userRef(studentUserId)} AND "topicId" = ${topicRef(topicCode)})`;
}

/** Subquery: reuse existing bcrypt hash for 'ITCSIU22240' from the demo student */
function passwordRef() {
  return `(SELECT password FROM users WHERE "userId" = 'ITCSIU22240' LIMIT 1)`;
}

/** Get instructor for a thesis by round-robin index */
function instructorForThesis(thesisIndex) {
  return INSTRUCTORS[thesisIndex % INSTRUCTORS.length];
}

// ============ PARSE STUDENT DATA ============

function parseStudents() {
  const filePath = path.join(__dirname, '../../docs/student_data.txt');
  const content = fs.readFileSync(filePath, 'utf-8');
  return content.trim().split('\n').map((line, idx) => {
    const parts = line.split('\t');
    // File has 3 columns: studentId, credits, fullName (no index column)
    return {
      index: idx + 1,
      studentId: parts[0].trim(),
      credits: parseInt(parts[1]),
      fullName: parts[2].trim(),
      majorFull: majorFromStudentId(parts[0].trim()),
    };
  });
}

// ============ SQL GENERATORS ============

function generateUsers(students) {
  let sql = `-- =============================================================================
-- SECTION 1: INSERT 218 STUDENT USERS
-- =============================================================================

INSERT INTO users (id, "userId", "fullName", email, password, role, major, program, "authProvider", "createdAt", "updatedAt")
VALUES
`;

  const rows = students.map((s, i) => {
    const email = `${s.studentId.toLowerCase()}@student.hcmiu.edu.vn`;
    const comma = i < students.length - 1 ? ',' : ';';
    return `  (gen_random_uuid(), '${s.studentId}', '${escapeSQL(s.fullName)}', '${email}', ${passwordRef()}, 'STUDENT', '${escapeSQL(s.majorFull)}', 'IU', 'local', NOW(), NOW())${comma}`;
  });

  sql += rows.join('\n') + '\n\n';
  return sql;
}

function generateTheses(students, periodCode, groupLabel, statusAssigner) {
  // One thesis per student — no team theses
  const verifyDate = periodCode === PERIOD_HK12526 ? VERIFY_DATE_HK12526 : VERIFY_DATE_HK22526;

  const theses = students.map((s, idx) => ({
    student: s,
    instructor: instructorForThesis(idx),
    status: statusAssigner(idx),
    idx,
  }));

  let sql = `-- =============================================================================
-- SECTION: THESES FOR GROUP ${groupLabel} (${periodCode}) - ${theses.length} theses (1 student per thesis)
-- =============================================================================

INSERT INTO theses (id, "periodId", "instructorId",
  "studentId", "studentUserId", "studentName",
  "thesisTitle", goals, status,
  "enrollmentStatus", "creditsVerified", "enrollmentVerifiedBy", "enrollmentVerifiedAt",
  "createdAt", "updatedAt")
VALUES
`;

  const rows = theses.map((t, i) => {
    const title = `Thesis Project - ${t.student.studentId}`;
    const goals = 'Research and development project for thesis requirements.';
    const comma = i < theses.length - 1 ? ',' : ';';

    return `  (gen_random_uuid(), ${periodRef(periodCode)}, ${userRef(t.instructor)},
    ${userRef(t.student.studentId)}, '${t.student.studentId}', '${escapeSQL(t.student.fullName)}',
    '${escapeSQL(title)}', '${goals}', '${t.status}',
    'VERIFIED', ${t.student.credits}, ${userRef(ADMIN_ID)}, '${verifyDate}',
    NOW(), NOW())${comma}`;
  });

  sql += rows.join('\n') + '\n\n';
  return { sql, theses };
}


function generateRegistrationForms(theses, periodCode) {
  let sql = `-- Thesis Registration Forms for ${periodCode} (${theses.length} rows)
INSERT INTO thesis_topic_registration_forms (id, "thesisId", "allSigned", "createdAt", "updatedAt")
VALUES
`;

  const rows = theses.map((t, i) => {
    const allSigned = t.status === 'SUBMITTED' ? 'true' : 'false';
    const comma = i < theses.length - 1 ? ',' : ';';
    return `  (gen_random_uuid(), ${thesisRef(t.student.studentId, periodCode)}, ${allSigned}, NOW(), NOW())${comma}`;
  });

  sql += rows.join('\n') + '\n\n';
  return sql;
}

function generatePreThesisTopics() {
  let sql = `-- =============================================================================
-- SECTION: PRE-THESIS TOPICS FOR HK22526 (6 new topics)
-- =============================================================================

INSERT INTO pre_thesis_topics (id, "topicCode", "periodId", "topicType", title, description,
  "maxStudents", "currentStudents", status, "instructorId", "createdAt", "updatedAt")
VALUES
`;

  const rows = PRE_THESIS_TOPICS.map((t, i) => {
    // Calculate currentStudents = count of VERIFIED + INSTRUCTOR_ACCEPTED for this topic
    const dist = TOPIC_APP_DISTRIBUTION[i];
    const currentStudents = dist.statuses.filter(s => s === 'VERIFIED' || s === 'INSTRUCTOR_ACCEPTED').length;
    const statusVal = currentStudents >= t.maxStudents ? 'FULL' : 'ACTIVE';
    const desc = `Research and development in ${t.title.toLowerCase()}.`;
    const comma = i < PRE_THESIS_TOPICS.length - 1 ? ',' : ';';

    return `  (gen_random_uuid(), '${t.code}', ${periodRef(PERIOD_HK22526)}, '${t.type}',
    '${escapeSQL(t.title)}', '${escapeSQL(desc)}',
    ${t.maxStudents}, ${currentStudents}, '${statusVal}', ${userRef(t.instructor)}, NOW(), NOW())${comma}`;
  });

  sql += rows.join('\n') + '\n\n';
  return sql;
}

function generatePreThesisTopicDomains() {
  let sql = `-- Pre-Thesis Topic Domain assignments (${PRE_THESIS_TOPICS.reduce((sum, t) => sum + t.domains.length, 0)} rows)
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
VALUES
`;

  const rows = [];
  for (const topic of PRE_THESIS_TOPICS) {
    for (const domainName of topic.domains) {
      rows.push(`  (${topicRef(topic.code)}, ${domainRef(domainName)})`);
    }
  }

  sql += rows.join(',\n') + ';\n\n';
  return sql;
}

function generateThesisDomains(theses, periodCode) {
  // Assign each thesis the domains of its supervisor (matches real app behavior)
  const rows = [];
  for (const t of theses) {
    const instructorDomains = INSTRUCTOR_DOMAINS[t.instructor] || [];
    for (const domainName of instructorDomains) {
      rows.push(`  (${thesisRef(t.student.studentId, periodCode)}, ${domainRef(domainName)})`);
    }
  }

  if (rows.length === 0) return '';

  let sql = `-- Thesis Domain assignments for ${periodCode} (${rows.length} rows)
INSERT INTO thesis_domains ("thesisId", "domainId")
VALUES
`;
  sql += rows.join(',\n') + ';\n\n';
  return sql;
}

function generatePreThesisApplications(groupC) {
  let sql = `-- =============================================================================
-- SECTION: PRE-THESIS APPLICATIONS FOR HK22526 (${groupC.length} rows)
-- =============================================================================

INSERT INTO pre_thesis_applications (id, "studentId", "topicId", "periodId", status,
  "motivationLetter", "instructorComment", "adminComment",
  "reviewedBy", "reviewedAt", "verifiedBy", "verifiedAt",
  "creditsClaimed", "creditsVerified", "createdAt", "updatedAt")
VALUES
`;

  const apps = [];
  let studentIdx = 0;

  for (const dist of TOPIC_APP_DISTRIBUTION) {
    const topic = PRE_THESIS_TOPICS[dist.topicIdx];
    for (const status of dist.statuses) {
      if (studentIdx >= groupC.length) break;
      apps.push({
        student: groupC[studentIdx],
        topicCode: topic.code,
        instructor: topic.instructor,
        status,
      });
      studentIdx++;
    }
  }

  const rows = apps.map((a, i) => {
    const comma = i < apps.length - 1 ? ',' : ';';
    const motivation = `I am interested in this research area and would like to contribute to the project.`;

    let instructorComment = 'NULL';
    let adminComment = 'NULL';
    let reviewedBy = 'NULL';
    let reviewedAt = 'NULL';
    let verifiedBy = 'NULL';
    let verifiedAt = 'NULL';
    let creditsClaimed = 'NULL';
    let creditsVerified = 'NULL';

    if (a.status === 'VERIFIED') {
      instructorComment = `'Accepted. Good candidate.'`;
      reviewedBy = userRef(a.instructor);
      reviewedAt = `'${REVIEW_DATE_HK22526}'`;
      verifiedBy = userRef(ADMIN_ID);
      verifiedAt = `'${VERIFY_DATE_HK22526}'`;
      creditsClaimed = a.student.credits;
      creditsVerified = a.student.credits;
    } else if (a.status === 'INSTRUCTOR_ACCEPTED') {
      instructorComment = `'Accepted. Good candidate.'`;
      reviewedBy = userRef(a.instructor);
      reviewedAt = `'${REVIEW_DATE_HK22526}'`;
      creditsClaimed = a.student.credits;
    } else if (a.status === 'INSTRUCTOR_DENIED') {
      instructorComment = `'Prerequisites not met for this topic.'`;
      reviewedBy = userRef(a.instructor);
      reviewedAt = `'${REVIEW_DATE_HK22526}'`;
    }
    // PENDING_INSTRUCTOR_REVIEW: only motivationLetter

    return `  (gen_random_uuid(), ${userRef(a.student.studentId)}, ${topicRef(a.topicCode)}, ${periodRef(PERIOD_HK22526)},
    '${a.status}', '${motivation}', ${instructorComment}, ${adminComment},
    ${reviewedBy}, ${reviewedAt}, ${verifiedBy}, ${verifiedAt},
    ${creditsClaimed}, ${creditsVerified}, NOW(), NOW())${comma}`;
  });

  sql += rows.join('\n') + '\n\n';
  return { sql, apps };
}

function generatePreTheses(apps) {
  const verifiedApps = apps.filter(a => a.status === 'VERIFIED');

  let sql = `-- =============================================================================
-- SECTION: PRE-THESES FOR VERIFIED APPLICATIONS (${verifiedApps.length} rows)
-- =============================================================================

INSERT INTO pre_theses (id, "periodId", "studentId", "topicId", "applicationId", "createdAt", "updatedAt")
VALUES
`;

  const rows = verifiedApps.map((a, i) => {
    const comma = i < verifiedApps.length - 1 ? ',' : ';';
    return `  (gen_random_uuid(), ${periodRef(PERIOD_HK22526)}, ${userRef(a.student.studentId)},
    ${topicRef(a.topicCode)}, ${applicationRef(a.student.studentId, a.topicCode)}, NOW(), NOW())${comma}`;
  });

  sql += rows.join('\n') + '\n\n';
  return sql;
}

// ============ MAIN ============

function main() {
  console.log('[GENERATOR] Reading student data...');
  const students = parseStudents();
  console.log(`[GENERATOR] Parsed ${students.length} students`);

  // Group assignments (1 thesis per student — no teams)
  const groupA = students.slice(0, 60);   // HK12526 theses: 60 students → 60 theses
  const groupB = students.slice(60, 180); // HK22526 theses: 120 students → 120 theses
  const groupC = students.slice(180);     // HK22526 pre-thesis

  console.log(`[GENERATOR] Group A: ${groupA.length} students → ${groupA.length} theses (HK12526)`);
  console.log(`[GENERATOR] Group B: ${groupB.length} students → ${groupB.length} theses (HK22526)`);
  console.log(`[GENERATOR] Group C: ${groupC.length} students (HK22526 pre-thesis)`);

  let sql = `-- =============================================================================
-- SQL Seed: 218 Students + Theses + Pre-Theses
-- Generated by generate-seed-sql.js on ${new Date().toISOString().split('T')[0]}
--
-- Run AFTER npm run db:reset (which runs the Prisma seed first)
-- Usage: cd server && npx prisma db execute --file prisma/sql/seed-students.sql
-- =============================================================================

BEGIN;

`;

  // Section 1: Users
  console.log('[GENERATOR] Generating users...');
  sql += generateUsers(students);

  // Section 2: Theses for Group A (HK12526)
  // Status distribution: first 40 SUBMITTED, next 15 IN_PROGRESS, last 5 DROPPED
  console.log('[GENERATOR] Generating Group A theses (HK12526)...');
  const { sql: thesesASql, theses: thesesA } = generateTheses(groupA, PERIOD_HK12526, 'A', (idx) => {
    if (idx < 40) return 'SUBMITTED';
    if (idx < 55) return 'IN_PROGRESS';
    return 'DROPPED';
  });
  sql += thesesASql;

  // Section 3: Theses for Group B (HK22526)
  // Status distribution: first 15 IN_PROGRESS, next 25 SUBMITTED, next 70 IN_PROGRESS, last 10 DROPPED
  console.log('[GENERATOR] Generating Group B theses (HK22526)...');
  const { sql: thesesBSql, theses: thesesB } = generateTheses(groupB, PERIOD_HK22526, 'B', (idx) => {
    if (idx < 15) return 'IN_PROGRESS';
    if (idx < 40) return 'SUBMITTED';
    if (idx < 110) return 'IN_PROGRESS';
    return 'DROPPED';
  });
  sql += thesesBSql;

  // Section 4: Thesis Registration Forms
  console.log('[GENERATOR] Generating registration forms...');
  sql += `-- =============================================================================
-- SECTION: THESIS TOPIC REGISTRATION FORMS
-- =============================================================================

`;
  sql += generateRegistrationForms(thesesA, PERIOD_HK12526);
  sql += generateRegistrationForms(thesesB, PERIOD_HK22526);

  // Section 5: Thesis Domains (assign supervisor's domains to each thesis)
  console.log('[GENERATOR] Generating thesis domain assignments...');
  sql += `-- =============================================================================
-- SECTION: THESIS DOMAIN ASSIGNMENTS
-- =============================================================================

`;
  sql += generateThesisDomains(thesesA, PERIOD_HK12526);
  sql += generateThesisDomains(thesesB, PERIOD_HK22526);

  // Section 6: Pre-Thesis Topics
  console.log('[GENERATOR] Generating pre-thesis topics...');
  sql += generatePreThesisTopics();

  // Section 7: Pre-Thesis Topic Domains
  console.log('[GENERATOR] Generating pre-thesis topic domain assignments...');
  sql += generatePreThesisTopicDomains();

  // Section 8: Pre-Thesis Applications
  console.log('[GENERATOR] Generating pre-thesis applications...');
  const { sql: appsSql, apps } = generatePreThesisApplications(groupC);
  sql += appsSql;

  // Section 9: Pre-Theses
  console.log('[GENERATOR] Generating pre-theses...');
  sql += generatePreTheses(apps);

  // Commit
  sql += `COMMIT;
`;

  // Write SQL file
  const outputDir = path.join(__dirname, 'sql');
  const outputPath = path.join(outputDir, 'seed-students.sql');
  fs.writeFileSync(outputPath, sql, 'utf-8');

  // Summary
  const thesisCountA = thesesA.length;
  const thesisCountB = thesesB.length;
  const verifiedApps = apps.filter(a => a.status === 'VERIFIED').length;
  const thesisDomainCountA = thesesA.reduce((sum, t) => sum + (INSTRUCTOR_DOMAINS[t.instructor] || []).length, 0);
  const thesisDomainCountB = thesesB.reduce((sum, t) => sum + (INSTRUCTOR_DOMAINS[t.instructor] || []).length, 0);
  const topicDomainCount = PRE_THESIS_TOPICS.reduce((sum, t) => sum + t.domains.length, 0);

  console.log('\n[GENERATOR] ========== SUMMARY ==========');
  console.log(`[GENERATOR] Users:                    ${students.length}`);
  console.log(`[GENERATOR] Theses (HK12526):         ${thesisCountA} (1 per student, enrollment fields inline)`);
  console.log(`[GENERATOR] Theses (HK22526):         ${thesisCountB} (1 per student, enrollment fields inline)`);
  console.log(`[GENERATOR] Registration Forms:        ${thesisCountA + thesisCountB}`);
  console.log(`[GENERATOR] Thesis Domains:            ${thesisDomainCountA + thesisDomainCountB} (from supervisor domains)`);
  console.log(`[GENERATOR] Pre-Thesis Topics:         ${PRE_THESIS_TOPICS.length}`);
  console.log(`[GENERATOR] Pre-Thesis Topic Domains:  ${topicDomainCount}`);
  console.log(`[GENERATOR] Pre-Thesis Applications:   ${apps.length}`);
  console.log(`[GENERATOR] Pre-Theses:                ${verifiedApps}`);
  console.log(`[GENERATOR] Total rows:                ${students.length + thesisCountA + thesisCountB + thesisCountA + thesisCountB + thesisDomainCountA + thesisDomainCountB + PRE_THESIS_TOPICS.length + topicDomainCount + apps.length + verifiedApps}`);
  console.log(`\n[GENERATOR] SQL written to: ${outputPath}`);
}

main();
