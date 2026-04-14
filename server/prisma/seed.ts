// prisma/seed.ts
import {
  PrismaClient,
  UserRole,
  TopicType,
  TopicStatus,
  PeriodStatus,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();
const SALT_ROUNDS = parseInt(process.env.BCRYPT_SALT_ROUNDS || '10', 10);

async function main() {
  console.log('[SEED] Starting database seed...');
  console.log(`[SEED] Using bcrypt salt rounds: ${SALT_ROUNDS}`);

  // ============ USERS ============
  console.log('[SEED] Creating users...');

  const adminPassword = await bcrypt.hash('admin123', SALT_ROUNDS);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@hcmiu.edu.vn' },
    update: {},
    create: {
      userId: 'ADMIN001',
      fullName: 'Nguyen Thi Admin',
      email: 'admin@hcmiu.edu.vn',
      password: adminPassword,
      role: UserRole.ADMIN,
      authProvider: 'local',
    },
  });

  const instructorPassword = await bcrypt.hash('instructor123', SALT_ROUNDS);
  const instructorSeeds = [
    { userId: 'INST001', fullName: 'Nguyen Van A', email: 'instructor1@hcmiu.edu.vn', academicTitle: 'Ph.D.' },
    { userId: 'INST002', fullName: 'Tran Thi B', email: 'instructor2@hcmiu.edu.vn', academicTitle: 'Assoc. Prof.' },
    { userId: 'INST003', fullName: 'Le Minh C', email: 'instructor3@hcmiu.edu.vn', academicTitle: 'Ph.D.' },
    { userId: 'INST004', fullName: 'Pham Van D', email: 'instructor4@hcmiu.edu.vn', academicTitle: 'Assoc. Prof.' },
    { userId: 'INST005', fullName: 'Nguyen Thi E', email: 'instructor5@hcmiu.edu.vn', academicTitle: 'Ph.D.' },
    { userId: 'INST006', fullName: 'Tran Van F', email: 'instructor6@hcmiu.edu.vn', academicTitle: 'M.Sc.' },
    { userId: 'INST007', fullName: 'Hoang Thi G', email: 'instructor7@hcmiu.edu.vn', academicTitle: 'Ph.D.' },
    { userId: 'INST008', fullName: 'Vo Minh H', email: 'instructor8@hcmiu.edu.vn', academicTitle: 'Assoc. Prof.' },
    { userId: 'INST009', fullName: 'Dang Thi I', email: 'instructor9@hcmiu.edu.vn', academicTitle: 'Ph.D.' },
    { userId: 'INST010', fullName: 'Bui Van J', email: 'instructor10@hcmiu.edu.vn', academicTitle: 'M.Sc.' },
    { userId: 'INST011', fullName: 'Do Thi K', email: 'instructor11@hcmiu.edu.vn', academicTitle: 'Ph.D.' },
    { userId: 'INST012', fullName: 'Ly Van L', email: 'instructor12@hcmiu.edu.vn', academicTitle: 'Assoc. Prof.' },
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
  const [inst1, inst2, inst3, inst4, inst5, inst6, inst7, inst8, inst9, inst10, inst11, inst12] = instructors;

  const studentPassword = await bcrypt.hash('student123', SALT_ROUNDS);
  await prisma.user.upsert({
    where: { email: 'ITCSIU22240@student.hcmiu.edu.vn' },
    update: {},
    create: {
      userId: 'ITCSIU22240',
      fullName: 'Demo Student',
      email: 'ITCSIU22240@student.hcmiu.edu.vn',
      password: studentPassword,
      role: UserRole.STUDENT,
      major: 'Computer Science',
      program: 'IU',
      authProvider: 'local',
    },
  });

  console.log('[SEED] Created 1 admin, 12 instructors, 1 demo student');

  // ============ PERIODS ============
  console.log('[SEED] Creating 3 periods...');

  // Period 1 (LAST): HK12526 — Semester 1 2025-2026 — EXECUTION (late stage, submission deadline passed)
  const period1 = await prisma.period.upsert({
    where: { code: 'HK12526' },
    update: {},
    create: {
      code: 'HK12526',
      name: 'Semester 1',
      semester: 1,
      academicYear: '2025-2026',
      status: PeriodStatus.EXECUTION,
      planningStartDate: new Date('2025-08-01'),
      planningEndDate: new Date('2025-08-31'),
      registrationStartDate: new Date('2025-09-01'),
      registrationEndDate: new Date('2025-09-14'),
      reviewDeadline: new Date('2025-09-22'),
      verificationDate: new Date('2025-09-30'),
      submissionDeadline: new Date('2026-01-15'),
      maxApplicationsPerStudent: 3,
      isCurrent: false,
      autoTransition: false, // Prevent cron from moving it further
    },
  });

  // Period 2 (CURRENT): HK22526 — Semester 2 2025-2026 — EXECUTION (mid-semester)
  const period2 = await prisma.period.upsert({
    where: { code: 'HK22526' },
    update: {
      status: PeriodStatus.EXECUTION,
      isCurrent: true,
    },
    create: {
      code: 'HK22526',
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

  // Period 3 (NEXT): HK12627 — Semester 1 2026-2027 — PLANNING
  await prisma.period.upsert({
    where: { code: 'HK12627' },
    update: {},
    create: {
      code: 'HK12627',
      name: 'Semester 1',
      semester: 1,
      academicYear: '2026-2027',
      status: PeriodStatus.PLANNING,
      planningStartDate: new Date('2026-08-01'),
      planningEndDate: new Date('2026-08-31'),
      registrationStartDate: new Date('2026-09-01'),
      registrationEndDate: new Date('2026-09-14'),
      reviewDeadline: new Date('2026-09-22'),
      verificationDate: new Date('2026-09-30'),
      maxApplicationsPerStudent: 3,
      isCurrent: false,
      autoTransition: false,
    },
  });

  console.log('[SEED] Created 3 periods: HK12526 (last, EXECUTION), HK22526 (current, EXECUTION), HK12627 (next, PLANNING)');

  // ============ RESEARCH DOMAINS ============
  console.log('[SEED] Creating research domains...');
  const domainNames = [
    'Artificial Intelligence & Machine Learning',
    'Software Engineering',
    'Computer Networks & Security',
    'Data Science & Analytics',
    'Computer Vision & Image Processing',
    'Internet of Things',
    'Natural Language Processing',
    'Deep Learning',
    'Database Systems',
    'Distributed Systems',
    'Cloud Computing',
    'Blockchain & Distributed Ledger',
    'Cybersecurity',
    'Mobile Computing',
    'Web Technologies',
    'Embedded Systems',
    'Big Data Engineering',
    'Software Architecture',
    'DevOps & Site Reliability',
    'UI/UX Design & Research',
  ];
  const domains: Record<string, string> = {};
  for (const name of domainNames) {
    const d = await prisma.domain.upsert({ where: { name }, update: {}, create: { name } });
    domains[name] = d.id;
  }

  // Instructor domain assignments
  const instructorDomainPairs = [
    { instructorId: inst1.id, domainId: domains['Software Engineering'] },
    { instructorId: inst1.id, domainId: domains['Web Technologies'] },
    { instructorId: inst1.id, domainId: domains['Artificial Intelligence & Machine Learning'] },
    { instructorId: inst2.id, domainId: domains['Artificial Intelligence & Machine Learning'] },
    { instructorId: inst2.id, domainId: domains['Computer Vision & Image Processing'] },
    { instructorId: inst2.id, domainId: domains['Deep Learning'] },
    { instructorId: inst3.id, domainId: domains['Data Science & Analytics'] },
    { instructorId: inst3.id, domainId: domains['Natural Language Processing'] },
    { instructorId: inst4.id, domainId: domains['Software Engineering'] },
    { instructorId: inst4.id, domainId: domains['Software Architecture'] },
    { instructorId: inst4.id, domainId: domains['Computer Networks & Security'] },
    { instructorId: inst5.id, domainId: domains['Data Science & Analytics'] },
    { instructorId: inst5.id, domainId: domains['Big Data Engineering'] },
    { instructorId: inst6.id, domainId: domains['Computer Networks & Security'] },
    { instructorId: inst6.id, domainId: domains['Internet of Things'] },
    { instructorId: inst6.id, domainId: domains['Embedded Systems'] },
    { instructorId: inst7.id, domainId: domains['Cloud Computing'] },
    { instructorId: inst7.id, domainId: domains['Distributed Systems'] },
    { instructorId: inst7.id, domainId: domains['DevOps & Site Reliability'] },
    { instructorId: inst8.id, domainId: domains['Blockchain & Distributed Ledger'] },
    { instructorId: inst8.id, domainId: domains['Cybersecurity'] },
    { instructorId: inst8.id, domainId: domains['Computer Networks & Security'] },
    { instructorId: inst9.id, domainId: domains['Mobile Computing'] },
    { instructorId: inst9.id, domainId: domains['Web Technologies'] },
    { instructorId: inst9.id, domainId: domains['UI/UX Design & Research'] },
    { instructorId: inst10.id, domainId: domains['Database Systems'] },
    { instructorId: inst10.id, domainId: domains['Big Data Engineering'] },
    { instructorId: inst11.id, domainId: domains['Artificial Intelligence & Machine Learning'] },
    { instructorId: inst11.id, domainId: domains['Natural Language Processing'] },
    { instructorId: inst11.id, domainId: domains['Deep Learning'] },
    { instructorId: inst12.id, domainId: domains['Software Architecture'] },
    { instructorId: inst12.id, domainId: domains['Software Engineering'] },
  ];
  for (const pair of instructorDomainPairs) {
    await prisma.instructorDomain.upsert({
      where: { instructorId_domainId: { instructorId: pair.instructorId, domainId: pair.domainId } },
      update: {},
      create: pair,
    });
  }
  console.log(`[SEED] Created ${domainNames.length} domains, assigned domains to 12 instructors`);

  // ============ PRE-THESIS TOPIC TEMPLATES ============
  console.log('[SEED] Creating pre-thesis topic templates...');
  const template1 = await prisma.preThesisTopicTemplate.upsert({
    where: { id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567801' },
    update: {},
    create: {
      id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567801',
      title: 'Machine Learning Research and Application in Data Analysis',
      description: 'Research advanced Machine Learning algorithms and apply them to real-world data analysis problems.',
      topicType: TopicType.THESIS,
      phase1Requirements: '- Literature review of ML algorithms\n- Dataset analysis and selection\n- Proposed solution design',
      phase2Requirements: '- ML model implementation\n- Evaluation and comparison of results\n- Final report and presentation',
      prerequisites: 'Completed Machine Learning course, Python knowledge',
      references: [
        { text: 'Hands-On Machine Learning with Scikit-Learn', url: 'https://www.oreilly.com/library/view/hands-on-machine-learning/9781492032632/' },
        { text: 'TensorFlow Documentation', url: 'https://www.tensorflow.org/tutorials' },
      ],
      defaultMaxStudents: 2,
      instructorId: inst1.id,
    },
  });

  const template2 = await prisma.preThesisTopicTemplate.upsert({
    where: { id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567802' },
    update: {},
    create: {
      id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567802',
      title: 'Enterprise Web Management System Development',
      description: 'Design and develop an enterprise web management system with HR, project, and reporting features.',
      topicType: TopicType.CAPSTONE,
      phase1Requirements: '- System requirements analysis\n- Database schema design\n- User interface wireframes',
      phase2Requirements: '- Full feature implementation\n- Testing and bug fixes\n- Deployment and documentation',
      prerequisites: 'Completed Web Development and Database courses',
      references: [
        { text: 'NestJS Documentation', url: 'https://docs.nestjs.com' },
        { text: 'React Documentation', url: 'https://react.dev' },
      ],
      defaultMaxStudents: 3,
      instructorId: inst1.id,
    },
  });

  const template3 = await prisma.preThesisTopicTemplate.upsert({
    where: { id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567803' },
    update: {},
    create: {
      id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567803',
      title: 'Smart Environmental Monitoring IoT System',
      description: 'Design and deploy an IoT system to monitor environmental parameters using ESP32 and MQTT.',
      topicType: TopicType.CAPSTONE,
      phase1Requirements: '- System architecture design\n- Sensor and device selection\n- Initial prototype',
      phase2Requirements: '- Complete system deployment\n- Monitoring dashboard development\n- Testing and calibration',
      prerequisites: 'Completed IoT and Embedded Systems courses',
      references: [
        { text: 'ESP32 Programming Guide', url: 'https://docs.espressif.com/projects/esp-idf/en/latest/esp32/' },
        { text: 'MQTT Essentials', url: 'https://www.hivemq.com/mqtt-essentials/' },
      ],
      defaultMaxStudents: 2,
      instructorId: inst6.id,
    },
  });

  const template4 = await prisma.preThesisTopicTemplate.upsert({
    where: { id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567804' },
    update: {},
    create: {
      id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567804',
      title: 'Cross-Platform Mobile Application Development',
      description: 'Build a mobile application running on both iOS and Android using React Native or Flutter.',
      topicType: TopicType.THESIS,
      phase1Requirements: '- Requirements analysis and UI/UX design\n- Backend API design\n- Development environment setup',
      phase2Requirements: '- Full app development\n- Testing on real devices\n- Store publication (if applicable)',
      prerequisites: 'Completed Mobile Development course, React/Flutter knowledge',
      references: [
        { text: 'React Native Documentation', url: 'https://reactnative.dev/docs/getting-started' },
        { text: 'Flutter Documentation', url: 'https://docs.flutter.dev' },
      ],
      defaultMaxStudents: 2,
      instructorId: inst1.id,
    },
  });

  const template5 = await prisma.preThesisTopicTemplate.upsert({
    where: { id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567805' },
    update: {},
    create: {
      id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567805',
      title: 'AI Application in Medical Diagnosis',
      description: 'Research and develop an AI system to assist medical diagnosis from medical images using deep learning.',
      topicType: TopicType.THESIS,
      phase1Requirements: '- Research deep learning models for medical imaging\n- Dataset collection and processing\n- Model architecture design',
      phase2Requirements: '- Model training and fine-tuning\n- Performance evaluation\n- Demo application development',
      prerequisites: 'Completed Deep Learning and Computer Vision courses',
      references: [
        { text: 'PyTorch Medical Imaging', url: 'https://pytorch.org/vision/stable/index.html' },
      ],
      defaultMaxStudents: 1,
      instructorId: inst2.id,
    },
  });
  console.log('[SEED] Created 5 pre-thesis topic templates');

  // ============ TEMPLATE DOMAIN ASSIGNMENTS ============
  console.log('[SEED] Assigning domains to templates...');
  const templateDomainPairs = [
    // template1: ML Research → AI/ML, Data Science
    { templateId: template1.id, domainId: domains['Artificial Intelligence & Machine Learning'] },
    { templateId: template1.id, domainId: domains['Data Science & Analytics'] },
    // template2: Web System → Software Engineering, Web Technologies
    { templateId: template2.id, domainId: domains['Software Engineering'] },
    { templateId: template2.id, domainId: domains['Web Technologies'] },
    // template3: IoT System → IoT, Embedded Systems
    { templateId: template3.id, domainId: domains['Internet of Things'] },
    { templateId: template3.id, domainId: domains['Embedded Systems'] },
    // template4: Mobile App → Mobile Computing, Web Technologies
    { templateId: template4.id, domainId: domains['Mobile Computing'] },
    { templateId: template4.id, domainId: domains['Web Technologies'] },
    // template5: AI Healthcare → AI/ML, Deep Learning, Computer Vision
    { templateId: template5.id, domainId: domains['Artificial Intelligence & Machine Learning'] },
    { templateId: template5.id, domainId: domains['Deep Learning'] },
    { templateId: template5.id, domainId: domains['Computer Vision & Image Processing'] },
  ];
  for (const pair of templateDomainPairs) {
    await prisma.preThesisTopicTemplateDomain.upsert({
      where: { templateId_domainId: { templateId: pair.templateId, domainId: pair.domainId } },
      update: {},
      create: pair,
    });
  }
  console.log(`[SEED] Assigned domains to ${5} templates`);

  // ============ HK12526 (LAST) DATA ============
  console.log('[SEED] Seeding HK12526 (last semester) data...');

  // --- HK12526 Pre-Thesis Topics (4) ---
  // Topic currentStudents reflects business rule:
  //   - incremented on INSTRUCTOR_ACCEPTED (and stays through VERIFIED/INVALID_CREDITS/etc.)
  //   - NOT incremented on INSTRUCTOR_DENIED
  //   - decremented on ADMIN_REVOKED
  await prisma.preThesisTopic.upsert({
    where: { topicCode: 'S12526C001' },
    update: {},
    create: {
      topicCode: 'S12526C001',
      periodId: period1.id,
      templateId: template2.id,
      topicType: TopicType.CAPSTONE,
      title: 'Enterprise Web Management System Development',
      description: template2.description,
      phase1Requirements: template2.phase1Requirements,
      phase2Requirements: template2.phase2Requirements,
      prerequisites: template2.prerequisites,
      references: template2.references as any,
      maxStudents: 2,
      currentStudents: 0,
      status: TopicStatus.ACTIVE,
      instructorId: inst1.id,
    },
  });

  await prisma.preThesisTopic.upsert({
    where: { topicCode: 'S12526T001' },
    update: {},
    create: {
      topicCode: 'S12526T001',
      periodId: period1.id,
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
      instructorId: inst1.id,
    },
  });

  await prisma.preThesisTopic.upsert({
    where: { topicCode: 'S12526T002' },
    update: {},
    create: {
      topicCode: 'S12526T002',
      periodId: period1.id,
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
      instructorId: inst2.id,
    },
  });

  await prisma.preThesisTopic.upsert({
    where: { topicCode: 'S12526C002' },
    update: {},
    create: {
      topicCode: 'S12526C002',
      periodId: period1.id,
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
      instructorId: inst6.id,
    },
  });

  // Assign domains to HK12526 topics (matching their template domains)
  const hk12526TopicDomains = [
    // S12526C001 (Web System) → Software Engineering, Web Technologies
    { topicCode: 'S12526C001', domainIds: [domains['Software Engineering'], domains['Web Technologies']] },
    // S12526T001 (ML Research) → AI/ML, Data Science
    { topicCode: 'S12526T001', domainIds: [domains['Artificial Intelligence & Machine Learning'], domains['Data Science & Analytics']] },
    // S12526T002 (AI Healthcare) → AI/ML, Deep Learning, Computer Vision
    { topicCode: 'S12526T002', domainIds: [domains['Artificial Intelligence & Machine Learning'], domains['Deep Learning'], domains['Computer Vision & Image Processing']] },
    // S12526C002 (IoT) → IoT, Embedded Systems
    { topicCode: 'S12526C002', domainIds: [domains['Internet of Things'], domains['Embedded Systems']] },
  ];
  for (const entry of hk12526TopicDomains) {
    const topic = await prisma.preThesisTopic.findUnique({ where: { topicCode: entry.topicCode } });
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
  console.log('[SEED]   HK12526: 4 topics with domains (no student data)');

  // ============ HK22526 (CURRENT) DATA ============
  console.log('[SEED] Seeding HK22526 (current semester) data...');

  // --- HK22526 Pre-Thesis Topics (5) ---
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
      instructorId: inst1.id,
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
      instructorId: inst1.id,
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
      instructorId: inst1.id,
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
      instructorId: inst6.id,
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
      instructorId: inst2.id,
    },
  });

  // Assign domains to HK22526 topics
  const hk22526TopicDomains = [
    // S22526C001 (Web System) → Software Engineering, Web Technologies
    { topicCode: 'S22526C001', domainIds: [domains['Software Engineering'], domains['Web Technologies']] },
    // S22526T001 (ML Research) → AI/ML, Data Science
    { topicCode: 'S22526T001', domainIds: [domains['Artificial Intelligence & Machine Learning'], domains['Data Science & Analytics']] },
    // S22526T002 (Mobile App) → Mobile Computing, Web Technologies
    { topicCode: 'S22526T002', domainIds: [domains['Mobile Computing'], domains['Web Technologies']] },
    // S22526C002 (IoT) → IoT, Embedded Systems
    { topicCode: 'S22526C002', domainIds: [domains['Internet of Things'], domains['Embedded Systems']] },
    // S22526T003 (AI Healthcare) → AI/ML, Deep Learning, Computer Vision
    { topicCode: 'S22526T003', domainIds: [domains['Artificial Intelligence & Machine Learning'], domains['Deep Learning'], domains['Computer Vision & Image Processing']] },
  ];
  for (const entry of hk22526TopicDomains) {
    const topic = await prisma.preThesisTopic.findUnique({ where: { topicCode: entry.topicCode } });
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
  console.log('[SEED]   HK22526: 5 topics with domains (no student data)');

  // ============ HK12627 (NEXT) — PLANNING, no data ============
  console.log('[SEED]   HK12627: period shell only (PLANNING)');

  // ============ BATCH CREDIT REQUIREMENTS ============
  // Coverage rule: for academic year Y1-Y2, need [Y1-7..Y1-2] × 5 majors.
  // HK12526 (2025-2026): batches 2018..2023
  // HK22526 (2025-2026): batches 2018..2023
  // HK12627 (2026-2027): batches 2019..2024
  // Union: 2018..2024 × 5 majors = 35 requirements
  console.log('[SEED] Creating batch credit requirements (2018-2024 × 5 majors)...');

  const majors = ['IT', 'CS', 'DS', 'CE', 'NE'] as const;
  const creditsByMajor: Record<string, number> = {
    IT: 120,
    CS: 126,
    DS: 113,
    CE: 125,
    NE: 126,
  };

  const batchRequirements: Array<{
    batchYear: number;
    major: string;
    totalRequiredCredits: number;
    curriculumVersion: string;
  }> = [];

  for (let year = 2018; year <= 2024; year++) {
    const curriculum = year <= 2021 ? `Curriculum ${year}` : 'Curriculum 2022';
    for (const major of majors) {
      batchRequirements.push({
        batchYear: year,
        major,
        totalRequiredCredits: creditsByMajor[major],
        curriculumVersion: curriculum,
      });
    }
  }

  for (const req of batchRequirements) {
    await prisma.batchCreditRequirement.upsert({
      where: { batchYear_major: { batchYear: req.batchYear, major: req.major } },
      update: {},
      create: {
        batchYear: req.batchYear,
        major: req.major,
        totalRequiredCredits: req.totalRequiredCredits,
        thesisCourseCredits: 10,
        minimumPercentage: 0.9,
        curriculumVersion: req.curriculumVersion,
        createdBy: admin.userId,
      },
    });
  }
  console.log(`[SEED] Created ${batchRequirements.length} batch credit requirements`);

  console.log('');
  console.log('[SEED] ==================== SUMMARY ====================');
  console.log('[SEED] Database seeded successfully');
  console.log('');
  console.log('[SEED] Test accounts:');
  console.log('  Admin: admin@hcmiu.edu.vn / admin123');
  console.log('  Instructors: instructor1..12@hcmiu.edu.vn / instructor123');
  console.log('');
  console.log('[SEED] Periods:');
  console.log('  HK12526 (Last)    — EXECUTION — Sem 1 2025-2026');
  console.log('  HK22526 (Current) — EXECUTION — Sem 2 2025-2026 [isCurrent=true]');
  console.log('  HK12627 (Next)    — PLANNING  — Sem 1 2026-2027');
  console.log('');
  console.log('[SEED] HK12526 (last): 4 topics');
  console.log('[SEED] HK22526 (current): 5 topics');
  console.log('[SEED] HK12627 (next): period shell only (PLANNING)');
  console.log('');
  console.log('[SEED] 1 demo student: student@student.hcmiu.edu.vn / student123');
  console.log('[SEED] Bulk students are seeded separately via SQL (prisma/sql/).');
  console.log('[SEED] =================================================');
}

main()
  .catch((e) => {
    console.error('[SEED] Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
