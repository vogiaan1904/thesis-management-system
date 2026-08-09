// prisma/seed.staging.ts — Staging environment seed
//
// Scope: SEM2-2526 (current, EXECUTION) + SEM3-2526 (upcoming, REGISTRATION)
//
// What is seeded:
//   - Admin user + 23 instructors (pre-registered for Microsoft OAuth)
//   - All research domains, domain groups, and instructor domain assignments
//   - Pre-thesis topic templates (for future topic creation)
//   - SEM2-2526: period + minimal pre-thesis topics (EXECUTION context)
//   - SEM3-2526: period only — topics seeded separately via SQL file
//   - Batch credit requirements 2018–2024 × 5 majors
//
// What is NOT seeded:
//   - Demo student (real students come via Microsoft OAuth)
//   - SEM1-2526 (past period)
//   - SEM1-2627 (future period, not yet relevant)
//   - SEM3-2526 pre-thesis topics (separate SQL file)
import {
  PrismaClient,
  UserRole,
  TopicType,
  TopicStatus,
  PeriodStatus,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';
import { seedReferenceData } from '../src/infra/reference-data/seed-reference-data';

dotenv.config();

const prisma = new PrismaClient();
const SALT_ROUNDS = parseInt(process.env.BCRYPT_SALT_ROUNDS || '10', 10);

// Seed account passwords. These MUST be overridden via .env for any deployed
// staging environment — the defaults are placeholders, not usable credentials.
const SEED_ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'admin123';
const SEED_INSTRUCTOR_PASSWORD =
  process.env.SEED_INSTRUCTOR_PASSWORD || 'instructor123';

async function main() {
  console.log('[SEED:STAGING] Starting staging database seed...');

  // ============ USERS ============
  console.log('[SEED:STAGING] Creating users...');

  const adminPassword = await bcrypt.hash(SEED_ADMIN_PASSWORD, SALT_ROUNDS);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@hcmiu.edu.vn' },
    update: {},
    create: {
      userId: 'ADMIN001',
      fullName: 'Tran Thi Kieu Nuong',
      email: 'ttknuong@hcmiu.edu.vn',
      password: adminPassword,
      role: UserRole.ADMIN,
      authProvider: 'local',
    },
  });

  // Instructors are pre-registered so they can log in via Microsoft OAuth.
  // Password is set only as a fallback (PASSWORD_AUTH_ENABLED=false in prod).
  const instructorPassword = await bcrypt.hash(
    SEED_INSTRUCTOR_PASSWORD,
    SALT_ROUNDS,
  );
  const instructorSeeds = [
    {
      userId: 'INST001',
      fullName: 'Dang Tam Nhan',
      email: 'dtnhan@hcmiu.edu.vn',
      academicTitle: 'M.Sc.',
    },
    {
      userId: 'INST002',
      fullName: 'Dinh Duc Anh Vu',
      email: 'ddavu@hcmiu.edu.vn',
      academicTitle: 'Assoc. Prof.',
    },
    {
      userId: 'INST003',
      fullName: 'Vo Minh Thanh',
      email: 'vmthanh@hcmiu.edu.vn',
      academicTitle: 'M.Sc.',
    },
    {
      userId: 'INST004',
      fullName: 'Ha Viet Uyen Synh',
      email: 'hvusynh@hcmiu.edu.vn',
      academicTitle: 'Ph.D.',
    },
    {
      userId: 'INST005',
      fullName: 'Ho Long Van',
      email: 'hlvan@hcmiu.edu.vn',
      academicTitle: 'Ph.D.',
    },
    {
      userId: 'INST006',
      fullName: 'Huynh Kha Tu',
      email: 'hktu@hcmiu.edu.vn',
      academicTitle: 'Assoc. Prof.',
    },
    {
      userId: 'INST007',
      fullName: 'Le Duy Tan',
      email: 'ldtan@hcmiu.edu.vn',
      academicTitle: 'Ph.D.',
    },
    {
      userId: 'INST008',
      fullName: 'Le Hai Duong',
      email: 'lhduong@hcmiu.edu.vn',
      academicTitle: 'Ph.D.',
    },
    {
      userId: 'INST009',
      fullName: 'Le Thanh Son',
      email: 'ltson@hcmiu.edu.vn',
      academicTitle: 'M.Sc.',
    },
    {
      userId: 'INST010',
      fullName: 'Tran Manh Ha',
      email: 'tmha@hcmiu.edu.vn',
      academicTitle: 'Assoc. Prof.',
    },
    {
      userId: 'INST011',
      fullName: 'Le Thi Ngoc Hanh',
      email: 'ltnhanh@hcmiu.edu.vn',
      academicTitle: 'Ph.D.',
    },
    {
      userId: 'INST012',
      fullName: 'Ly Tu Nga',
      email: 'ltnga@hcmiu.edu.vn',
      academicTitle: 'Ph.D.',
    },
    {
      userId: 'INST013',
      fullName: 'Nguyen Quang Phu',
      email: 'nqphu@hcmiu.edu.vn',
      academicTitle: 'M.Sc.',
    },
    {
      userId: 'INST014',
      fullName: 'Nguyen Thi Thanh Sang',
      email: 'nttsang@hcmiu.edu.vn',
      academicTitle: 'Ph.D.',
    },
    {
      userId: 'INST015',
      fullName: 'Nguyen Thi Thuy Loan',
      email: 'nttloan@hcmiu.edu.vn',
      academicTitle: 'Assoc. Prof.',
    },
    {
      userId: 'INST016',
      fullName: 'Nguyen Trung Ky',
      email: 'ntky@hcmiu.edu.vn',
      academicTitle: 'Ph.D.',
    },
    {
      userId: 'INST017',
      fullName: 'Nguyen Trung Nghia',
      email: 'ntnghia@hcmiu.edu.vn',
      academicTitle: 'Ph.D.',
    },
    {
      userId: 'INST018',
      fullName: 'Nguyen Van Sinh',
      email: 'nvsinh@hcmiu.edu.vn',
      academicTitle: 'Assoc. Prof.',
    },
    {
      userId: 'INST019',
      fullName: 'Thai Trung Tin',
      email: 'tttin@hcmiu.edu.vn',
      academicTitle: 'M.Sc.',
    },
    {
      userId: 'INST020',
      fullName: 'Tran Thanh Tung',
      email: 'tttung@hcmiu.edu.vn',
      academicTitle: 'Ph.D.',
    },
    {
      userId: 'INST021',
      fullName: 'Vo Thi Luu Phuong',
      email: 'vtlphuong@hcmiu.edu.vn',
      academicTitle: 'Assoc. Prof.',
    },
    {
      userId: 'INST022',
      fullName: 'Nguyen Toan Van',
      email: 'ntvan@hcmiu.edu.vn',
      academicTitle: 'Ph.D.',
    },
    {
      userId: 'INST023',
      fullName: 'Vi Chi Thanh',
      email: 'vcthanh@hcmiu.edu.vn',
      academicTitle: 'Ph.D.',
    },
  ];
  const instructors = [];
  for (const data of instructorSeeds) {
    const instructor = await prisma.user.upsert({
      where: { email: data.email },
      update: { academicTitle: data.academicTitle },
      create: {
        userId: data.userId,
        fullName: data.fullName,
        email: data.email,
        password: instructorPassword,
        role: UserRole.INSTRUCTOR,
        authProvider: 'local',
        academicTitle: data.academicTitle,
      },
    });
    instructors.push(instructor);
  }
  const [
    inst1,
    inst2,
    inst3,
    inst4,
    inst5,
    inst6,
    inst7,
    inst8,
    inst9,
    inst10,
    inst11,
    inst12,
    inst13,
    inst14,
    inst15,
    inst16,
    inst17,
    inst18,
    inst19,
    inst20,
    inst21,
    inst22,
    inst23,
  ] = instructors;

  console.log('[SEED:STAGING] Created 1 admin, 23 instructors');

  // ============ PERIODS ============
  console.log('[SEED:STAGING] Creating periods...');

  // SEM2-2526: Current active semester — EXECUTION
  const period2 = await prisma.period.upsert({
    where: { code: 'SEM2-2526' },
    update: {
      status: PeriodStatus.EXECUTION,
      isCurrent: true,
    },
    create: {
      code: 'SEM2-2526',
      name: 'Semester 2',
      semester: 2,
      academicYear: '2025-2026',
      status: PeriodStatus.EXECUTION,
      planningStartDate: new Date('2026-01-15'),
      planningEndDate: new Date('2026-02-07'),
      registrationStartDate: new Date('2026-02-08'),
      registrationEndDate: new Date('2026-02-22'),
      reviewDeadline: new Date('2026-03-01'),
      verificationDate: new Date('2026-03-09'),
      submissionDeadline: new Date('2026-06-15'),
      maxApplicationsPerStudent: 3,
      isCurrent: true,
      autoTransition: false,
    },
  });

  // SEM3-2526: Upcoming summer semester — REGISTRATION
  // Pre-thesis topics for this period are seeded separately via SQL file.
  const periodSummer = await prisma.period.upsert({
    where: { code: 'SEM3-2526' },
    update: {},
    create: {
      code: 'SEM3-2526',
      name: 'Semester 3',
      semester: 3,
      academicYear: '2025-2026',
      status: PeriodStatus.REGISTRATION,
      planningStartDate: new Date('2026-06-15'),
      planningEndDate: new Date('2026-07-05'),
      registrationStartDate: new Date('2026-07-06'),
      registrationEndDate: new Date('2026-07-20'),
      reviewDeadline: new Date('2026-07-28'),
      verificationDate: new Date('2026-08-03'),
      submissionDeadline: new Date('2026-10-15'),
      maxApplicationsPerStudent: 3,
      isCurrent: false,
      autoTransition: false,
    },
  });

  console.log(
    '[SEED:STAGING] Created 2 periods: SEM2-2526 (EXECUTION, current), SEM3-2526 (REGISTRATION)',
  );

  // ============ RESEARCH DOMAINS & DOMAIN GROUPS (shared reference data) ============
  const { domainIdByName: domains, counts } = await seedReferenceData(prisma);

  // ============ INSTRUCTOR DOMAIN ASSIGNMENTS ============
  console.log('[SEED:STAGING] Assigning domains to instructors...');

  const instructorDomainPairs = [
    // INST001 Dang Tam Nhan
    { instructorId: inst1.id, domainId: domains['Artificial Intelligence'] },
    {
      instructorId: inst1.id,
      domainId: domains['Natural Language Processing'],
    },
    { instructorId: inst1.id, domainId: domains['Machine Learning'] },
    { instructorId: inst1.id, domainId: domains['Deep Learning'] },
    { instructorId: inst1.id, domainId: domains['Generative AI'] },
    { instructorId: inst1.id, domainId: domains['Web Technologies'] },
    { instructorId: inst1.id, domainId: domains['Speech Recognition'] },
    // INST002 Dinh Duc Anh Vu
    { instructorId: inst2.id, domainId: domains['Embedded Systems'] },
    { instructorId: inst2.id, domainId: domains['FPGA Design'] },
    { instructorId: inst2.id, domainId: domains['Internet of Things'] },
    { instructorId: inst2.id, domainId: domains['Computer Architecture'] },
    { instructorId: inst2.id, domainId: domains['Edge Computing'] },
    { instructorId: inst2.id, domainId: domains['Computer Vision'] },
    { instructorId: inst2.id, domainId: domains['Deep Learning'] },
    // INST003 Vo Minh Thanh
    { instructorId: inst3.id, domainId: domains['Internet of Things'] },
    { instructorId: inst3.id, domainId: domains['Edge Computing'] },
    { instructorId: inst3.id, domainId: domains['Embedded Systems'] },
    { instructorId: inst3.id, domainId: domains['Computer Vision'] },
    { instructorId: inst3.id, domainId: domains['FPGA Design'] },
    { instructorId: inst3.id, domainId: domains['Computer Architecture'] },
    // INST004 Ha Viet Uyen Synh
    { instructorId: inst4.id, domainId: domains['Machine Learning'] },
    { instructorId: inst4.id, domainId: domains['Computer Vision'] },
    { instructorId: inst4.id, domainId: domains['Medical Imaging'] },
    { instructorId: inst4.id, domainId: domains['Data Science'] },
    { instructorId: inst4.id, domainId: domains['Deep Learning'] },
    { instructorId: inst4.id, domainId: domains['Health Informatics'] },
    // INST005 Ho Long Van
    { instructorId: inst5.id, domainId: domains['Large Language Models'] },
    { instructorId: inst5.id, domainId: domains['Artificial Intelligence'] },
    {
      instructorId: inst5.id,
      domainId: domains['Natural Language Processing'],
    },
    { instructorId: inst5.id, domainId: domains['Machine Learning'] },
    { instructorId: inst5.id, domainId: domains['Health Informatics'] },
    { instructorId: inst5.id, domainId: domains['Conversational AI'] },
    { instructorId: inst5.id, domainId: domains['Deep Learning'] },
    // INST006 Huynh Kha Tu
    { instructorId: inst6.id, domainId: domains['Computer Vision'] },
    { instructorId: inst6.id, domainId: domains['Deep Learning'] },
    { instructorId: inst6.id, domainId: domains['Machine Learning'] },
    { instructorId: inst6.id, domainId: domains['Image Segmentation'] },
    { instructorId: inst6.id, domainId: domains['Recommender Systems'] },
    {
      instructorId: inst6.id,
      domainId: domains['Natural Language Processing'],
    },
    { instructorId: inst6.id, domainId: domains['Educational Technology'] },
    // INST007 Le Duy Tan
    { instructorId: inst7.id, domainId: domains['Internet of Things'] },
    { instructorId: inst7.id, domainId: domains['Smart Home'] },
    { instructorId: inst7.id, domainId: domains['Embedded Systems'] },
    { instructorId: inst7.id, domainId: domains['Machine Learning'] },
    { instructorId: inst7.id, domainId: domains['Computer Vision'] },
    { instructorId: inst7.id, domainId: domains['Mobile Computing'] },
    { instructorId: inst7.id, domainId: domains['Deep Learning'] },
    // INST008 Le Hai Duong
    { instructorId: inst8.id, domainId: domains['Cybersecurity'] },
    { instructorId: inst8.id, domainId: domains['Cryptography'] },
    { instructorId: inst8.id, domainId: domains['Computer Networks'] },
    { instructorId: inst8.id, domainId: domains['Cloud Computing'] },
    { instructorId: inst8.id, domainId: domains['Web Security'] },
    { instructorId: inst8.id, domainId: domains['Privacy Engineering'] },
    // INST009 Le Thanh Son
    { instructorId: inst9.id, domainId: domains['Software Engineering'] },
    { instructorId: inst9.id, domainId: domains['Web Technologies'] },
    { instructorId: inst9.id, domainId: domains['Backend Engineering'] },
    { instructorId: inst9.id, domainId: domains['Frontend Engineering'] },
    { instructorId: inst9.id, domainId: domains['Software Architecture'] },
    // INST010 Tran Manh Ha
    { instructorId: inst10.id, domainId: domains['Educational Technology'] },
    { instructorId: inst10.id, domainId: domains['E-Learning'] },
    { instructorId: inst10.id, domainId: domains['Learning Analytics'] },
    { instructorId: inst10.id, domainId: domains['Software Engineering'] },
    { instructorId: inst10.id, domainId: domains['Web Technologies'] },
    // INST011 Le Thi Ngoc Hanh
    { instructorId: inst11.id, domainId: domains['Computer Vision'] },
    { instructorId: inst11.id, domainId: domains['Image Processing'] },
    { instructorId: inst11.id, domainId: domains['Deep Learning'] },
    { instructorId: inst11.id, domainId: domains['Generative AI'] },
    { instructorId: inst11.id, domainId: domains['Information Retrieval'] },
    // INST012 Ly Tu Nga
    { instructorId: inst12.id, domainId: domains['Internet of Things'] },
    { instructorId: inst12.id, domainId: domains['Machine Learning'] },
    { instructorId: inst12.id, domainId: domains['Recommender Systems'] },
    { instructorId: inst12.id, domainId: domains['Web Technologies'] },
    { instructorId: inst12.id, domainId: domains['Computer Vision'] },
    { instructorId: inst12.id, domainId: domains['Reinforcement Learning'] },
    // INST013 Nguyen Quang Phu
    { instructorId: inst13.id, domainId: domains['Software Engineering'] },
    { instructorId: inst13.id, domainId: domains['Web Technologies'] },
    { instructorId: inst13.id, domainId: domains['Frontend Engineering'] },
    { instructorId: inst13.id, domainId: domains['Computer Graphics'] },
    { instructorId: inst13.id, domainId: domains['3D Modeling'] },
    // INST014 Nguyen Thi Thanh Sang
    { instructorId: inst14.id, domainId: domains['Data Science'] },
    {
      instructorId: inst14.id,
      domainId: domains['Natural Language Processing'],
    },
    { instructorId: inst14.id, domainId: domains['Knowledge Graphs'] },
    { instructorId: inst14.id, domainId: domains['Machine Learning'] },
    { instructorId: inst14.id, domainId: domains['Recommender Systems'] },
    { instructorId: inst14.id, domainId: domains['Large Language Models'] },
    { instructorId: inst14.id, domainId: domains['Sentiment Analysis'] },
    // INST015 Nguyen Thi Thuy Loan
    { instructorId: inst15.id, domainId: domains['Machine Learning'] },
    { instructorId: inst15.id, domainId: domains['Data Science'] },
    { instructorId: inst15.id, domainId: domains['Predictive Analytics'] },
    { instructorId: inst15.id, domainId: domains['Health Informatics'] },
    { instructorId: inst15.id, domainId: domains['Explainable AI'] },
    { instructorId: inst15.id, domainId: domains['Deep Learning'] },
    // INST016 Nguyen Trung Ky
    { instructorId: inst16.id, domainId: domains['Computer Vision'] },
    { instructorId: inst16.id, domainId: domains['Deep Learning'] },
    { instructorId: inst16.id, domainId: domains['Medical Imaging'] },
    { instructorId: inst16.id, domainId: domains['Machine Learning'] },
    { instructorId: inst16.id, domainId: domains['Generative AI'] },
    { instructorId: inst16.id, domainId: domains['Sentiment Analysis'] },
    // INST017 Nguyen Trung Nghia
    { instructorId: inst17.id, domainId: domains['Web Technologies'] },
    { instructorId: inst17.id, domainId: domains['Recommender Systems'] },
    { instructorId: inst17.id, domainId: domains['Software Engineering'] },
    { instructorId: inst17.id, domainId: domains['Artificial Intelligence'] },
    // INST018 Nguyen Van Sinh
    { instructorId: inst18.id, domainId: domains['Artificial Intelligence'] },
    { instructorId: inst18.id, domainId: domains['Virtual Reality'] },
    { instructorId: inst18.id, domainId: domains['Augmented Reality'] },
    { instructorId: inst18.id, domainId: domains['Software Engineering'] },
    { instructorId: inst18.id, domainId: domains['Web Technologies'] },
    { instructorId: inst18.id, domainId: domains['Computer Vision'] },
    { instructorId: inst18.id, domainId: domains['Deep Learning'] },
    { instructorId: inst18.id, domainId: domains['3D Modeling'] },
    // INST019 Thai Trung Tin
    { instructorId: inst19.id, domainId: domains['Artificial Intelligence'] },
    { instructorId: inst19.id, domainId: domains['Internet of Things'] },
    { instructorId: inst19.id, domainId: domains['Machine Learning'] },
    { instructorId: inst19.id, domainId: domains['Web Technologies'] },
    { instructorId: inst19.id, domainId: domains['Mobile Computing'] },
    { instructorId: inst19.id, domainId: domains['Health Informatics'] },
    // INST020 Tran Thanh Tung
    { instructorId: inst20.id, domainId: domains['Blockchain'] },
    { instructorId: inst20.id, domainId: domains['Smart Contracts'] },
    { instructorId: inst20.id, domainId: domains['Distributed Systems'] },
    { instructorId: inst20.id, domainId: domains['Artificial Intelligence'] },
    { instructorId: inst20.id, domainId: domains['Privacy Engineering'] },
    { instructorId: inst20.id, domainId: domains['Large Language Models'] },
    { instructorId: inst20.id, domainId: domains['Cryptography'] },
    // INST021 Vo Thi Luu Phuong
    { instructorId: inst21.id, domainId: domains['Deep Learning'] },
    { instructorId: inst21.id, domainId: domains['Computer Vision'] },
    { instructorId: inst21.id, domainId: domains['Federated Learning'] },
    { instructorId: inst21.id, domainId: domains['Signal Processing'] },
    { instructorId: inst21.id, domainId: domains['Time Series Analysis'] },
    { instructorId: inst21.id, domainId: domains['Speech Recognition'] },
    {
      instructorId: inst21.id,
      domainId: domains['Natural Language Processing'],
    },
    // INST022 Nguyen Toan Van
    { instructorId: inst22.id, domainId: domains['Signal Processing'] },
    { instructorId: inst22.id, domainId: domains['Machine Learning'] },
    { instructorId: inst22.id, domainId: domains['Distributed Systems'] },
    { instructorId: inst22.id, domainId: domains['Deep Learning'] },
    { instructorId: inst22.id, domainId: domains['Federated Learning'] },
    { instructorId: inst22.id, domainId: domains['Privacy Engineering'] },
    // INST023 Vi Chi Thanh
    { instructorId: inst23.id, domainId: domains['Mobile Computing'] },
    { instructorId: inst23.id, domainId: domains['Embedded Systems'] },
    { instructorId: inst23.id, domainId: domains['Computer Networks'] },
  ];
  for (const pair of instructorDomainPairs) {
    await prisma.instructorDomain.upsert({
      where: {
        instructorId_domainId: {
          instructorId: pair.instructorId,
          domainId: pair.domainId,
        },
      },
      update: {},
      create: pair,
    });
  }
  console.log('[SEED:STAGING] Assigned domains to 23 instructors');

  // ============ PRE-THESIS TOPIC TEMPLATES ============
  console.log('[SEED:STAGING] Creating pre-thesis topic templates...');

  const template1 = await prisma.preThesisTopicTemplate.upsert({
    where: { id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567801' },
    update: {},
    create: {
      id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567801',
      title: 'Machine Learning Research and Application in Data Analysis',
      description:
        'Research advanced Machine Learning algorithms and apply them to real-world data analysis problems.',
      topicType: TopicType.THESIS,
      phase1Requirements:
        '- Literature review of ML algorithms\n- Dataset analysis and selection\n- Proposed solution design',
      phase2Requirements:
        '- ML model implementation\n- Evaluation and comparison of results\n- Final report and presentation',
      prerequisites: 'Completed Machine Learning course, Python knowledge',
      references: [
        {
          text: 'Hands-On Machine Learning with Scikit-Learn',
          url: 'https://www.oreilly.com/library/view/hands-on-machine-learning/9781492032632/',
        },
        {
          text: 'TensorFlow Documentation',
          url: 'https://www.tensorflow.org/tutorials',
        },
      ],
      defaultMaxStudents: 2,
      instructorId: inst5.id,
    },
  });

  const template2 = await prisma.preThesisTopicTemplate.upsert({
    where: { id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567802' },
    update: {},
    create: {
      id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567802',
      title: 'Enterprise Web Management System Development',
      description:
        'Design and develop an enterprise web management system with HR, project, and reporting features.',
      topicType: TopicType.CAPSTONE,
      phase1Requirements:
        '- System requirements analysis\n- Database schema design\n- User interface wireframes',
      phase2Requirements:
        '- Full feature implementation\n- Testing and bug fixes\n- Deployment and documentation',
      prerequisites: 'Completed Web Development and Database courses',
      references: [
        { text: 'NestJS Documentation', url: 'https://docs.nestjs.com' },
        { text: 'React Documentation', url: 'https://react.dev' },
      ],
      defaultMaxStudents: 3,
      instructorId: inst9.id,
    },
  });

  const template3 = await prisma.preThesisTopicTemplate.upsert({
    where: { id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567803' },
    update: {},
    create: {
      id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567803',
      title: 'Smart Environmental Monitoring IoT System',
      description:
        'Design and deploy an IoT system to monitor environmental parameters using ESP32 and MQTT.',
      topicType: TopicType.CAPSTONE,
      phase1Requirements:
        '- System architecture design\n- Sensor and device selection\n- Initial prototype',
      phase2Requirements:
        '- Complete system deployment\n- Monitoring dashboard development\n- Testing and calibration',
      prerequisites: 'Completed IoT and Embedded Systems courses',
      references: [
        {
          text: 'ESP32 Programming Guide',
          url: 'https://docs.espressif.com/projects/esp-idf/en/latest/esp32/',
        },
        {
          text: 'MQTT Essentials',
          url: 'https://www.hivemq.com/mqtt-essentials/',
        },
      ],
      defaultMaxStudents: 2,
      instructorId: inst7.id,
    },
  });

  const template4 = await prisma.preThesisTopicTemplate.upsert({
    where: { id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567804' },
    update: {},
    create: {
      id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567804',
      title: 'Cross-Platform Mobile Application Development',
      description:
        'Build a mobile application running on both iOS and Android using React Native or Flutter.',
      topicType: TopicType.THESIS,
      phase1Requirements:
        '- Requirements analysis and UI/UX design\n- Backend API design\n- Development environment setup',
      phase2Requirements:
        '- Full app development\n- Testing on real devices\n- Store publication (if applicable)',
      prerequisites:
        'Completed Mobile Development course, React/Flutter knowledge',
      references: [
        {
          text: 'React Native Documentation',
          url: 'https://reactnative.dev/docs/getting-started',
        },
        { text: 'Flutter Documentation', url: 'https://docs.flutter.dev' },
      ],
      defaultMaxStudents: 2,
      instructorId: inst9.id,
    },
  });

  const template5 = await prisma.preThesisTopicTemplate.upsert({
    where: { id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567805' },
    update: {},
    create: {
      id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567805',
      title: 'AI Application in Medical Diagnosis',
      description:
        'Research and develop an AI system to assist medical diagnosis from medical images using deep learning.',
      topicType: TopicType.THESIS,
      phase1Requirements:
        '- Research deep learning models for medical imaging\n- Dataset collection and processing\n- Model architecture design',
      phase2Requirements:
        '- Model training and fine-tuning\n- Performance evaluation\n- Demo application development',
      prerequisites: 'Completed Deep Learning and Computer Vision courses',
      references: [
        {
          text: 'PyTorch Medical Imaging',
          url: 'https://pytorch.org/vision/stable/index.html',
        },
      ],
      defaultMaxStudents: 1,
      instructorId: inst6.id,
    },
  });

  const templateDomainPairs = [
    { templateId: template1.id, domainId: domains['Artificial Intelligence'] },
    { templateId: template1.id, domainId: domains['Machine Learning'] },
    { templateId: template1.id, domainId: domains['Data Science'] },
    { templateId: template2.id, domainId: domains['Software Engineering'] },
    { templateId: template2.id, domainId: domains['Web Technologies'] },
    { templateId: template3.id, domainId: domains['Internet of Things'] },
    { templateId: template3.id, domainId: domains['Embedded Systems'] },
    { templateId: template3.id, domainId: domains['Sensor Networks'] },
    { templateId: template4.id, domainId: domains['Mobile Computing'] },
    {
      templateId: template4.id,
      domainId: domains['Cross-Platform Development'],
    },
    { templateId: template5.id, domainId: domains['Deep Learning'] },
    { templateId: template5.id, domainId: domains['Computer Vision'] },
    { templateId: template5.id, domainId: domains['Medical Imaging'] },
  ];
  for (const pair of templateDomainPairs) {
    await prisma.preThesisTopicTemplateDomain.upsert({
      where: {
        templateId_domainId: {
          templateId: pair.templateId,
          domainId: pair.domainId,
        },
      },
      update: {},
      create: pair,
    });
  }
  console.log('[SEED:STAGING] Created 5 pre-thesis topic templates');

  // ============ SEM2-2526 PRE-THESIS TOPICS ============
  // SEM2-2526 is in EXECUTION — the registration window is closed.
  // These topics reflect what was available during the registration phase.
  console.log('[SEED:STAGING] Seeding SEM2-2526 pre-thesis topics...');

  await prisma.preThesisTopic.upsert({
    where: { topicCode: 'S22526C001' },
    update: {},
    create: {
      topicCode: 'S22526C001',
      periodId: period2.id,
      templateId: template2.id,
      topicType: TopicType.CAPSTONE,
      title: 'Enterprise Web Management System Development',
      description: template2.description,
      phase1Requirements: template2.phase1Requirements,
      phase2Requirements: template2.phase2Requirements,
      prerequisites: template2.prerequisites,
      references: template2.references as any,
      maxStudents: 3,
      currentStudents: 0,
      status: TopicStatus.ACTIVE,
      instructorId: inst9.id,
    },
  });

  await prisma.preThesisTopic.upsert({
    where: { topicCode: 'S22526T001' },
    update: {},
    create: {
      topicCode: 'S22526T001',
      periodId: period2.id,
      templateId: template1.id,
      topicType: TopicType.THESIS,
      title: 'Machine Learning Research and Application in Data Analysis',
      description: template1.description,
      phase1Requirements: template1.phase1Requirements,
      phase2Requirements: template1.phase2Requirements,
      prerequisites: template1.prerequisites,
      references: template1.references as any,
      maxStudents: 2,
      currentStudents: 0,
      status: TopicStatus.ACTIVE,
      instructorId: inst5.id,
    },
  });

  await prisma.preThesisTopic.upsert({
    where: { topicCode: 'S22526T002' },
    update: {},
    create: {
      topicCode: 'S22526T002',
      periodId: period2.id,
      templateId: template4.id,
      topicType: TopicType.THESIS,
      title: 'Cross-Platform Mobile Application Development',
      description: template4.description,
      phase1Requirements: template4.phase1Requirements,
      phase2Requirements: template4.phase2Requirements,
      prerequisites: template4.prerequisites,
      references: template4.references as any,
      maxStudents: 2,
      currentStudents: 0,
      status: TopicStatus.ACTIVE,
      instructorId: inst9.id,
    },
  });

  await prisma.preThesisTopic.upsert({
    where: { topicCode: 'S22526C002' },
    update: {},
    create: {
      topicCode: 'S22526C002',
      periodId: period2.id,
      templateId: template3.id,
      topicType: TopicType.CAPSTONE,
      title: 'Smart Environmental Monitoring IoT System',
      description: template3.description,
      phase1Requirements: template3.phase1Requirements,
      phase2Requirements: template3.phase2Requirements,
      prerequisites: template3.prerequisites,
      references: template3.references as any,
      maxStudents: 2,
      currentStudents: 0,
      status: TopicStatus.ACTIVE,
      instructorId: inst7.id,
    },
  });

  await prisma.preThesisTopic.upsert({
    where: { topicCode: 'S22526T003' },
    update: {},
    create: {
      topicCode: 'S22526T003',
      periodId: period2.id,
      templateId: template5.id,
      topicType: TopicType.THESIS,
      title: 'AI Application in Medical Diagnosis',
      description: template5.description,
      phase1Requirements: template5.phase1Requirements,
      phase2Requirements: template5.phase2Requirements,
      prerequisites: template5.prerequisites,
      references: template5.references as any,
      maxStudents: 1,
      currentStudents: 0,
      status: TopicStatus.ACTIVE,
      instructorId: inst6.id,
    },
  });

  const sem2TopicDomains = [
    {
      topicCode: 'S22526C001',
      domainIds: [domains['Software Engineering'], domains['Web Technologies']],
    },
    {
      topicCode: 'S22526T001',
      domainIds: [
        domains['Artificial Intelligence'],
        domains['Machine Learning'],
        domains['Data Science'],
      ],
    },
    {
      topicCode: 'S22526T002',
      domainIds: [
        domains['Mobile Computing'],
        domains['Cross-Platform Development'],
      ],
    },
    {
      topicCode: 'S22526C002',
      domainIds: [
        domains['Internet of Things'],
        domains['Embedded Systems'],
        domains['Sensor Networks'],
      ],
    },
    {
      topicCode: 'S22526T003',
      domainIds: [
        domains['Deep Learning'],
        domains['Computer Vision'],
        domains['Medical Imaging'],
      ],
    },
  ];
  for (const entry of sem2TopicDomains) {
    const topic = await prisma.preThesisTopic.findUnique({
      where: { topicCode: entry.topicCode },
    });
    if (topic) {
      for (const domainId of entry.domainIds) {
        await prisma.preThesisTopicDomain.upsert({
          where: { topicId_domainId: { topicId: topic.id, domainId } },
          update: {},
          create: { topicId: topic.id, domainId },
        });
      }
    }
  }
  console.log('[SEED:STAGING]   SEM2-2526: 5 pre-thesis topics seeded');
  console.log(
    '[SEED:STAGING]   SEM3-2526: topics will be seeded separately via SQL file',
  );

  console.log('');
  console.log(
    '[SEED:STAGING] ==================== SUMMARY ====================',
  );
  console.log('[SEED:STAGING] Staging database seeded successfully');
  console.log('');
  console.log('[SEED:STAGING] Accounts:');
  console.log(`  Admin:       admin@hcmiu.edu.vn / ${SEED_ADMIN_PASSWORD}`);
  console.log(
    `  Instructors: <initials><lastname>@hcmiu.edu.vn / ${SEED_INSTRUCTOR_PASSWORD}`,
  );
  console.log(
    '               e.g. hlvan@hcmiu.edu.vn, hktu@hcmiu.edu.vn, ltson@hcmiu.edu.vn',
  );
  console.log('  Students:    not seeded — come via Microsoft OAuth');
  console.log('');
  console.log('[SEED:STAGING] Periods:');
  console.log(
    '  SEM2-2526 (Current) — EXECUTION    — Sem 2 2025-2026 [isCurrent=true]',
  );
  console.log('  SEM3-2526 (Summer)  — REGISTRATION — Sem 3 2025-2026');
  console.log('');
  console.log('[SEED:STAGING] Pre-thesis topics:');
  console.log('  SEM2-2526: 5 topics (EXECUTION reference data)');
  console.log(
    '  SEM3-2526: 0 topics — seed via: psql $DATABASE_URL < prisma/sql/sem3-2526-topics.sql',
  );
  console.log('');
  console.log('[SEED:STAGING] Reference data:');
  console.log(
    `  ${counts.domains} domains · ${counts.groups} domain groups · 5 topic templates`,
  );
  console.log(
    `  ${counts.batchRequirements} batch credit requirements (2018–2024 × 5 majors)`,
  );
  console.log(
    '[SEED:STAGING] =================================================',
  );
}

main()
  .catch((e) => {
    console.error('[SEED:STAGING] Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
