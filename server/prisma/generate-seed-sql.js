/**
 * SQL Seed Generator for 219 Students + Theses (SEM2-2526)
 * + SEM1-2627 pre-thesis applications test dataset
 * + SEM3-2526 (Summer) students + pre-thesis applications from real_data_sem3.txt
 *
 * Reads docs/real_data.txt and generates server/prisma/sql/seed-students.sql
 * All 219 theses are seeded into the current semester (SEM2-2526) with real titles.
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
const PERIOD_HK22526 = 'SEM2-2526';

// Verification dates (matching existing seed)
const VERIFY_DATE_HK22526 = '2026-03-09';

// Supervisor name (as it appears in real_data.txt) → instructor userId
const SUPERVISOR_NAME_TO_ID = {
  'Nguyễn Thị Thanh Sang': 'INST014',
  'Nguyễn Thị Thúy Loan': 'INST015',
  'Nguyễn Văn Sinh': 'INST018',
  'Nguyễn Trung Nghĩa': 'INST017',
  'Nguyễn Trung Kỳ': 'INST016',
  'Nguyễn Toàn Văn': 'INST022',
  'Nguyễn Quang Phú': 'INST013',
  'Đinh Đức Anh Vũ': 'INST002',
  'Huỳnh Khả Tú': 'INST006',
  'Hà Việt Uyên Synh': 'INST004',
  'Hồ Long Vân': 'INST005',
  'Lê Thị Ngọc Hạnh': 'INST011',
  'Lê Thanh Sơn': 'INST009',
  'Lê Hải Dương': 'INST008',
  'Lê Duy Tân': 'INST007',
  'Lý Tú Nga': 'INST012',
  'Trần Mạnh Hà': 'INST010',
  'Trần Thanh Tùng': 'INST020',
  'Thái Trung Tín': 'INST019',
  'Võ Thị Lưu Phương': 'INST021',
  'Võ Minh Thạnh': 'INST003',
  'Vi Chí Thành': 'INST023',
  'Đặng Tâm Nhân': 'INST001',
};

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
  return `(SELECT password FROM users WHERE "userId" = 'ITCSIU22240' LIMIT 1)`;
}

// ============ PARSE REAL DATA ============

/**
 * Build a credits map from student_data.txt: studentId → credits
 */
function parseCreditsMap() {
  const filePath = path.join(__dirname, '../../docs/student_data.txt');
  if (!fs.existsSync(filePath)) {
    console.warn('[WARN] student_data.txt not found, using default credits');
    return {};
  }
  const content = fs.readFileSync(filePath, 'utf-8');
  const map = {};
  for (const line of content.trim().split('\n')) {
    const parts = line.split('\t');
    if (parts.length >= 2) {
      map[parts[0].trim()] = parseInt(parts[1]) || 130;
    }
  }
  return map;
}

/**
 * Parse real_data.txt to extract all 219 thesis entries.
 *
 * Format per line (with occasional formatting issues):
 *   N | STUDENTID | StudentName | Supervisor(s) | ThesisTitle
 *
 * Some lines have merged fields (supervisor name in the student or title field).
 * We handle this by:
 * 1. Extracting studentId from the second pipe-separated field
 * 2. Finding all known supervisor names in the line to determine the primary supervisor
 * 3. Extracting the student name from field[2], truncating at any academic title prefix
 * 4. Extracting the thesis title from text after the last supervisor name
 */
function parseRealData(creditsMap) {
  const filePath = path.join(__dirname, '../../docs/real_data.txt');
  const content = fs.readFileSync(filePath, 'utf-8');
  const results = [];

  // Sort supervisor names by length descending so longer (more specific) names match first
  const supervisorEntries = Object.entries(SUPERVISOR_NAME_TO_ID)
    .sort((a, b) => b[0].length - a[0].length);

  for (const line of content.trim().split('\n')) {
    if (!line.trim()) continue;

    const parts = line.split(' | ');
    if (parts.length < 2) continue;

    const studentId = parts[1].trim();
    if (!studentId.match(/^IT[A-Z]+IU\d{5,7}$/)) continue;

    // --- Find supervisor(s) ---
    // Find all matching supervisors; primary = first appearing in text (first-listed convention)
    let primarySupervisorId = null;
    let primarySupervisorPos = Infinity;
    let lastSupervisorEndPos = -1;

    for (const [name, id] of supervisorEntries) {
      const pos = line.indexOf(name);
      if (pos >= 0) {
        if (pos < primarySupervisorPos) {
          primarySupervisorPos = pos;
          primarySupervisorId = id;
        }
        const endPos = pos + name.length;
        if (endPos > lastSupervisorEndPos) {
          lastSupervisorEndPos = endPos;
        }
      }
    }

    if (!primarySupervisorId) {
      console.warn(`[WARN] No supervisor found for ${studentId}, using round-robin fallback`);
      primarySupervisorId = INSTRUCTORS[results.length % INSTRUCTORS.length];
    }

    // --- Extract student name ---
    let studentName = parts.length >= 3 ? parts[2].trim() : studentId;
    // If supervisor info got merged into the student name field, truncate at academic title prefix
    for (const prefix of ['PGS.TS.', 'TS.', 'ThS.']) {
      const idx = studentName.indexOf(prefix);
      if (idx > 0) {
        studentName = studentName.substring(0, idx).trim();
        break;
      }
    }

    // --- Extract thesis title ---
    let thesisTitle = '';
    if (lastSupervisorEndPos > 0) {
      const afterSupervisors = line.substring(lastSupervisorEndPos);
      thesisTitle = afterSupervisors
        .replace(/\|/g, ' ')   // Replace pipe separators with spaces
        .replace(/\s+/g, ' ')  // Collapse whitespace
        .trim();
    }

    // Fallback: use the last non-empty pipe-separated field
    if (!thesisTitle) {
      for (let i = parts.length - 1; i >= 3; i--) {
        if (parts[i].trim()) {
          thesisTitle = parts[i].trim();
          break;
        }
      }
    }

    if (!thesisTitle) {
      thesisTitle = `Thesis Project - ${studentId}`;
    }

    const credits = creditsMap[studentId] || 130;

    results.push({
      studentId,
      studentName,
      supervisorId: primarySupervisorId,
      thesisTitle,
      credits,
      majorFull: majorFromStudentId(studentId),
    });
  }

  return results;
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
    const email = `${e.studentId.toLowerCase()}@student.hcmiu.edu.vn`;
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
-- SECTION 2: THESES FOR SEM2-2526 - ${entries.length} theses with real titles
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

    return `  (gen_random_uuid(), ${periodRef(PERIOD_HK22526)}, ${userRef(e.supervisorId)},
    ${userRef(e.studentId)}, '${e.studentId}', '${escapeSQL(e.studentName)}',
    '${escapeSQL(e.thesisTitle)}', '${goals}', '${status}',
    'VERIFIED', ${e.credits}, ${userRef(ADMIN_ID)}, '${VERIFY_DATE_HK22526}',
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
    return `  (gen_random_uuid(), ${thesisRef(e.studentId, PERIOD_HK22526)}, false, NOW(), NOW())${comma}`;
  });

  sql += rows.join('\n') + '\n\n';
  return sql;
}

function generateThesisDomains(entries) {
  const rows = [];
  for (const e of entries) {
    const instructorDomains = INSTRUCTOR_DOMAINS[e.supervisorId] || [];
    for (const domainName of instructorDomains) {
      rows.push(`  (${thesisRef(e.studentId, PERIOD_HK22526)}, ${domainRef(domainName)})`);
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

function generateHK12627PreThesisApplications() {
  // Reuse real students already seeded from real_data.txt / student_data.txt
  const reusedStudents = [
    'ITITIU21253', // Le Phuong Nghi
    'ITITIU21200', // Le Duy Hieu
    'ITCSIU22073', // Nguyen Dang Khoi
    'ITITIU21296', // Le Ngoc Quy
  ];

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
-- SECTION 5: SEM1-2627 PRE-THESIS APPLICATIONS (${applications.length} rows, reused real students)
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

/**
 * Parse real_data_sem3.txt to extract student entries for summer semester.
 * Format per line: STUDENTID\t...\tStudentName
 */
function parseSem3Data() {
  const filePath = path.join(__dirname, '../../docs/real_data_sem3.txt');
  if (!fs.existsSync(filePath)) {
    console.warn('[WARN] real_data_sem3.txt not found, skipping SEM3-2526 seeding');
    return [];
  }
  const content = fs.readFileSync(filePath, 'utf-8');
  const results = [];

  for (const line of content.trim().split('\n')) {
    if (!line.trim()) continue;
    const parts = line.split(/\t+/).filter(p => p.trim());
    if (parts.length < 2) continue;
    const studentId = parts[0].trim();
    const studentName = parts[parts.length - 1].trim();
    if (!studentId.match(/^IT[A-Z]+IU\d{5,7}$/)) continue;
    results.push({
      studentId,
      studentName,
      majorFull: majorFromStudentId(studentId),
    });
  }

  return results;
}

function generateSem3Users(entries) {
  if (entries.length === 0) return '';

  let sql = `-- =============================================================================
-- SECTION 6: INSERT ${entries.length} SUMMER SEMESTER (SEM3-2526) STUDENT USERS
-- =============================================================================

INSERT INTO users (id, "userId", "fullName", email, password, role, major, program, "authProvider", "createdAt", "updatedAt")
VALUES
`;

  const rows = entries.map((e, i) => {
    const email = `${e.studentId.toLowerCase()}@student.hcmiu.edu.vn`;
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

function main() {
  console.log('[GENERATOR] Building credits map from student_data.txt...');
  const creditsMap = parseCreditsMap();
  console.log(`[GENERATOR] Credits mapped for ${Object.keys(creditsMap).length} students`);

  console.log('[GENERATOR] Parsing real_data.txt for 219 thesis entries...');
  const entries = parseRealData(creditsMap);
  console.log(`[GENERATOR] Parsed ${entries.length} entries`);

  // Log supervisor distribution
  const supervisorCounts = {};
  for (const e of entries) {
    supervisorCounts[e.supervisorId] = (supervisorCounts[e.supervisorId] || 0) + 1;
  }
  console.log(`[GENERATOR] Supervisor distribution: ${Object.entries(supervisorCounts).map(([id, c]) => `${id}:${c}`).join(', ')}`);

  let sql = `-- =============================================================================
-- SQL Seed: ${entries.length} Students + Theses (SEM2-2526) from real_data.txt
-- Generated by generate-seed-sql.js on ${new Date().toISOString().split('T')[0]}
--
-- Run AFTER npm run db:reset (which runs the Prisma seed first)
-- Usage: cd server && npx prisma db execute --file prisma/sql/seed-students.sql
-- =============================================================================

BEGIN;

`;

  // Section 1: Users
  console.log('[GENERATOR] Generating users...');
  sql += generateUsers(entries);

  // Section 2: Theses
  console.log('[GENERATOR] Generating theses...');
  const { sql: thesesSql } = generateTheses(entries);
  sql += thesesSql;

  // Section 3: Registration Forms
  console.log('[GENERATOR] Generating registration forms...');
  sql += generateRegistrationForms(entries);

  // Section 4: Thesis Domains
  console.log('[GENERATOR] Generating thesis domain assignments...');
  sql += generateThesisDomains(entries);

  // Section 5: SEM1-2627 pre-thesis applications
  console.log('[GENERATOR] Generating SEM1-2627 pre-thesis test applications...');
  const { sql: hk12627PreThesisSql, reusedStudentCount: hk12627ReusedStudentCount, applicationCount: hk12627ApplicationCount } = generateHK12627PreThesisApplications();
  sql += hk12627PreThesisSql;

  // Section 6 & 7: SEM3-2526 (Summer) students + pre-thesis applications
  console.log('[GENERATOR] Parsing real_data_sem3.txt for summer semester students...');
  const sem3Students = parseSem3Data();
  console.log(`[GENERATOR] Parsed ${sem3Students.length} summer semester students`);

  if (sem3Students.length > 0) {
    console.log('[GENERATOR] Generating SEM3-2526 student users...');
    sql += generateSem3Users(sem3Students);

    console.log('[GENERATOR] Generating SEM3-2526 pre-thesis applications...');
    const { sql: sem3AppSql, applicationCount: sem3AppCount } = generateSem3PreThesisApplications(sem3Students);
    sql += sem3AppSql;
    console.log(`[GENERATOR] Generated ${sem3AppCount} SEM3-2526 applications for ${sem3Students.length} students`);
  }

  // Commit
  sql += `COMMIT;
`;

  // Write SQL file
  const outputDir = path.join(__dirname, 'sql');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  const outputPath = path.join(outputDir, 'seed-students.sql');
  fs.writeFileSync(outputPath, sql, 'utf-8');

  // Summary
  const domainCount = entries.reduce((sum, e) => sum + (INSTRUCTOR_DOMAINS[e.supervisorId] || []).length, 0);
  const sem3AppResult = sem3Students.length > 0 ? generateSem3PreThesisApplications(sem3Students) : { applicationCount: 0 };
  console.log('\n[GENERATOR] ========== SUMMARY ==========');
  console.log(`[GENERATOR] Students (SEM2-2526):       ${entries.length}`);
  console.log(`[GENERATOR] Theses (SEM2-2526):         ${entries.length} (all SUBMITTED, ready for reviewer assignment)`);
  console.log(`[GENERATOR] Registration Forms:        ${entries.length}`);
  console.log(`[GENERATOR] Thesis Domains:            ${domainCount}`);
  console.log(`[GENERATOR] SEM1-2627 Reused Students:  ${hk12627ReusedStudentCount}`);
  console.log(`[GENERATOR] SEM1-2627 Applications:     ${hk12627ApplicationCount}`);
  console.log(`[GENERATOR] SEM3-2526 Students:         ${sem3Students.length}`);
  console.log(`[GENERATOR] SEM3-2526 Applications:     ${sem3AppResult.applicationCount}`);
  console.log(`[GENERATOR] Total rows:                ${entries.length + entries.length + entries.length + domainCount + hk12627ApplicationCount + sem3Students.length + sem3AppResult.applicationCount}`);
  console.log(`\n[GENERATOR] SQL written to: ${outputPath}`);
}

main();
