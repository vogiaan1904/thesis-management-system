// prisma/seed.ts
import {
  PrismaClient,
  UserRole,
  TopicType,
  TopicStatus,
  PeriodStatus,
  PreThesisApplicationStatus,
  ThesisEnrollmentStatus,
  ThesisStatus,
  SubmissionType,
  GradeType,
  CouncilRole,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const prisma = new PrismaClient();

// Get salt rounds from environment or use default
const SALT_ROUNDS = parseInt(process.env.BCRYPT_SALT_ROUNDS || '10', 10);

async function main() {
  console.log('[SEED] Starting database seed...');
  console.log(`[SEED] Using bcrypt salt rounds: ${SALT_ROUNDS}`);

  // ============ USERS ============
  console.log('[SEED] Creating users...');

  // Admin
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

  // Instructors
  const instructorPassword = await bcrypt.hash('instructor123', SALT_ROUNDS);
  const instructor1 = await prisma.user.upsert({
    where: { email: 'instructor1@hcmiu.edu.vn' },
    update: { academicTitle: 'Ph.D.' },
    create: {
      userId: 'INST001',
      fullName: 'Nguyen Van A',
      email: 'instructor1@hcmiu.edu.vn',
      password: instructorPassword,
      role: UserRole.INSTRUCTOR,
      authProvider: 'local',
      academicTitle: 'Ph.D.',
    },
  });

  const instructor2 = await prisma.user.upsert({
    where: { email: 'instructor2@hcmiu.edu.vn' },
    update: { academicTitle: 'Assoc. Prof.' },
    create: {
      userId: 'INST002',
      fullName: 'Tran Thi B',
      email: 'instructor2@hcmiu.edu.vn',
      password: instructorPassword,
      role: UserRole.INSTRUCTOR,
      authProvider: 'local',
      academicTitle: 'Assoc. Prof.',
    },
  });

  const instructor3 = await prisma.user.upsert({
    where: { email: 'instructor3@hcmiu.edu.vn' },
    update: { academicTitle: 'Ph.D.' },
    create: {
      userId: 'INST003',
      fullName: 'Le Minh C',
      email: 'instructor3@hcmiu.edu.vn',
      password: instructorPassword,
      role: UserRole.INSTRUCTOR,
      authProvider: 'local',
      academicTitle: 'Ph.D.',
    },
  });

  const instructor4 = await prisma.user.upsert({
    where: { email: 'instructor4@hcmiu.edu.vn' },
    update: { academicTitle: 'Assoc. Prof.' },
    create: {
      userId: 'INST004',
      fullName: 'Pham Van D',
      email: 'instructor4@hcmiu.edu.vn',
      password: instructorPassword,
      role: UserRole.INSTRUCTOR,
      authProvider: 'local',
      academicTitle: 'Assoc. Prof.',
    },
  });

  const instructor5 = await prisma.user.upsert({
    where: { email: 'instructor5@hcmiu.edu.vn' },
    update: { academicTitle: 'Ph.D.' },
    create: {
      userId: 'INST005',
      fullName: 'Nguyen Thi E',
      email: 'instructor5@hcmiu.edu.vn',
      password: instructorPassword,
      role: UserRole.INSTRUCTOR,
      authProvider: 'local',
      academicTitle: 'Ph.D.',
    },
  });

  const instructor6 = await prisma.user.upsert({
    where: { email: 'instructor6@hcmiu.edu.vn' },
    update: { academicTitle: 'M.Sc.' },
    create: {
      userId: 'INST006',
      fullName: 'Tran Van F',
      email: 'instructor6@hcmiu.edu.vn',
      password: instructorPassword,
      role: UserRole.INSTRUCTOR,
      authProvider: 'local',
      academicTitle: 'M.Sc.',
    },
  });

  // Students
  const studentPassword = await bcrypt.hash('student123', SALT_ROUNDS);

  // Note: ITCSIU22241 (VO GIA AN) will use Microsoft OAuth login - not seeded here

  const student2 = await prisma.user.upsert({
    where: { email: 'student2@student.hcmiu.edu.vn' },
    update: {},
    create: {
      userId: 'ITITIU20002',
      fullName: 'Pham Thi Minh',
      email: 'student2@student.hcmiu.edu.vn',
      password: studentPassword,
      role: UserRole.STUDENT,
      major: 'Information Technology',
      program: 'IU',
      authProvider: 'local',
    },
  });

  const student3 = await prisma.user.upsert({
    where: { email: 'student3@student.hcmiu.edu.vn' },
    update: {},
    create: {
      userId: 'ITITIU21003',
      fullName: 'Le Van Hung',
      email: 'student3@student.hcmiu.edu.vn',
      password: studentPassword,
      role: UserRole.STUDENT,
      major: 'Information Technology',
      program: 'IU',
      authProvider: 'local',
    },
  });

  const student4 = await prisma.user.upsert({
    where: { email: 'student4@student.hcmiu.edu.vn' },
    update: {},
    create: {
      userId: 'ITITIU21004',
      fullName: 'Hoang Thi Lan',
      email: 'student4@student.hcmiu.edu.vn',
      password: studentPassword,
      role: UserRole.STUDENT,
      major: 'Information Technology',
      program: 'IU',
      authProvider: 'local',
    },
  });

  const student5 = await prisma.user.upsert({
    where: { email: 'student5@student.hcmiu.edu.vn' },
    update: {},
    create: {
      userId: 'ITITIU21005',
      fullName: 'Tran Minh Duc',
      email: 'student5@student.hcmiu.edu.vn',
      password: studentPassword,
      role: UserRole.STUDENT,
      major: 'Information Technology',
      program: 'IU',
      authProvider: 'local',
    },
  });

  const student6 = await prisma.user.upsert({
    where: { email: 'student6@student.hcmiu.edu.vn' },
    update: {},
    create: {
      userId: 'ITCSIU22006',
      fullName: 'Nguyen Hoang Nam',
      email: 'student6@student.hcmiu.edu.vn',
      password: studentPassword,
      role: UserRole.STUDENT,
      major: 'Computer Science',
      program: 'IU',
      authProvider: 'local',
    },
  });

  const student7 = await prisma.user.upsert({
    where: { email: 'student7@student.hcmiu.edu.vn' },
    update: {},
    create: {
      userId: 'ITITIU20007',
      fullName: 'Bui Quang Huy',
      email: 'student7@student.hcmiu.edu.vn',
      password: studentPassword,
      role: UserRole.STUDENT,
      major: 'Information Technology',
      program: 'IU',
      authProvider: 'local',
    },
  });

  const student8 = await prisma.user.upsert({
    where: { email: 'student8@student.hcmiu.edu.vn' },
    update: {},
    create: {
      userId: 'ITCSIU20008',
      fullName: 'Dao Thi Mai',
      email: 'student8@student.hcmiu.edu.vn',
      password: studentPassword,
      role: UserRole.STUDENT,
      major: 'Computer Science',
      program: 'IU',
      authProvider: 'local',
    },
  });

  const student9 = await prisma.user.upsert({
    where: { email: 'student9@student.hcmiu.edu.vn' },
    update: {},
    create: {
      userId: 'ITDSIU20009',
      fullName: 'Vo Thanh Long',
      email: 'student9@student.hcmiu.edu.vn',
      password: studentPassword,
      role: UserRole.STUDENT,
      major: 'Data Science',
      program: 'IU',
      authProvider: 'local',
    },
  });

  const student10 = await prisma.user.upsert({
    where: { email: 'student10@student.hcmiu.edu.vn' },
    update: {},
    create: {
      userId: 'ITITIU20010',
      fullName: 'Nguyen Phuong Linh',
      email: 'student10@student.hcmiu.edu.vn',
      password: studentPassword,
      role: UserRole.STUDENT,
      major: 'Information Technology',
      program: 'IU',
      authProvider: 'local',
    },
  });

  const student11 = await prisma.user.upsert({
    where: { email: 'student11@student.hcmiu.edu.vn' },
    update: {},
    create: {
      userId: 'ITCEIU20011',
      fullName: 'Ly Hoang Phuc',
      email: 'student11@student.hcmiu.edu.vn',
      password: studentPassword,
      role: UserRole.STUDENT,
      major: 'Computer Engineering',
      program: 'IU',
      authProvider: 'local',
    },
  });

  const student12 = await prisma.user.upsert({
    where: { email: 'student12@student.hcmiu.edu.vn' },
    update: {},
    create: {
      userId: 'ITCSIU20012',
      fullName: 'Truong Minh Khoa',
      email: 'student12@student.hcmiu.edu.vn',
      password: studentPassword,
      role: UserRole.STUDENT,
      major: 'Computer Science',
      program: 'IU',
      authProvider: 'local',
    },
  });

  console.log('[SEED] Created 14 users (1 Admin, 6 Instructors, 7+ Students)');

  // ============ PERIODS ============
  console.log('[SEED] Creating periods...');

  const now = new Date();

  // Helper function to create period dates
  function createPeriodDates(monthsAgo: number) {
    const planningStart = new Date(now);
    planningStart.setMonth(now.getMonth() - monthsAgo);
    planningStart.setDate(1);

    const planningEnd = new Date(planningStart);
    planningEnd.setMonth(planningStart.getMonth() + 1);
    planningEnd.setDate(0); // Last day of previous month

    const regStart = new Date(planningEnd);
    regStart.setDate(regStart.getDate() + 1);

    const regEnd = new Date(regStart);
    regEnd.setDate(regStart.getDate() + 14);

    const reviewDeadline = new Date(regEnd);
    reviewDeadline.setDate(regEnd.getDate() + 7);

    const verificationDate = new Date(reviewDeadline);
    verificationDate.setDate(reviewDeadline.getDate() + 8);

    const submissionDeadline = new Date(verificationDate);
    submissionDeadline.setMonth(verificationDate.getMonth() + 3);

    return {
      planningStart,
      planningEnd,
      regStart,
      regEnd,
      reviewDeadline,
      verificationDate,
      submissionDeadline,
    };
  }

  // ========== HISTORICAL PERIODS (EXECUTION phase - archived) ==========

  // HK12324 - 2 years ago (2023-2024 Sem 1)
  const dates231 = createPeriodDates(24);
  const period231 = await prisma.period.upsert({
    where: { code: 'HK12324' },
    update: {},
    create: {
      code: 'HK12324',
      name: 'Semester 1',
      semester: 1,
      academicYear: '2023-2024',
      status: PeriodStatus.EXECUTION,
      planningStartDate: dates231.planningStart,
      planningEndDate: dates231.planningEnd,
      registrationStartDate: dates231.regStart,
      registrationEndDate: dates231.regEnd,
      reviewDeadline: dates231.reviewDeadline,
      verificationDate: dates231.verificationDate,
      submissionDeadline: dates231.submissionDeadline,
      maxApplicationsPerStudent: 3,
      isCurrent: false,
    },
  });

  // HK22324 - 18 months ago (2023-2024 Sem 2)
  const dates232 = createPeriodDates(18);
  const period232 = await prisma.period.upsert({
    where: { code: 'HK22324' },
    update: {},
    create: {
      code: 'HK22324',
      name: 'Semester 2',
      semester: 2,
      academicYear: '2023-2024',
      status: PeriodStatus.EXECUTION,
      planningStartDate: dates232.planningStart,
      planningEndDate: dates232.planningEnd,
      registrationStartDate: dates232.regStart,
      registrationEndDate: dates232.regEnd,
      reviewDeadline: dates232.reviewDeadline,
      verificationDate: dates232.verificationDate,
      submissionDeadline: dates232.submissionDeadline,
      maxApplicationsPerStudent: 3,
      isCurrent: false,
    },
  });

  // HK12425 - 10 months ago (2024-2025 Sem 1)
  const dates241 = createPeriodDates(10);
  const period241 = await prisma.period.upsert({
    where: { code: 'HK12425' },
    update: {},
    create: {
      code: 'HK12425',
      name: 'Semester 1',
      semester: 1,
      academicYear: '2024-2025',
      status: PeriodStatus.EXECUTION,
      planningStartDate: dates241.planningStart,
      planningEndDate: dates241.planningEnd,
      registrationStartDate: dates241.regStart,
      registrationEndDate: dates241.regEnd,
      reviewDeadline: dates241.reviewDeadline,
      verificationDate: dates241.verificationDate,
      submissionDeadline: dates241.submissionDeadline,
      maxApplicationsPerStudent: 3,
      isCurrent: false,
    },
  });

  // HK242 - 6 months ago (2024 Sem 2)
  const dates242 = createPeriodDates(6);
  const period242 = await prisma.period.upsert({
    where: { code: 'HK22425' },
    update: {},
    create: {
      code: 'HK22425',
      name: 'Semester 2',
      semester: 2,
      academicYear: '2024-2025',
      status: PeriodStatus.EXECUTION,
      planningStartDate: dates242.planningStart,
      planningEndDate: dates242.planningEnd,
      registrationStartDate: dates242.regStart,
      registrationEndDate: dates242.regEnd,
      reviewDeadline: dates242.reviewDeadline,
      verificationDate: dates242.verificationDate,
      submissionDeadline: dates242.submissionDeadline,
      maxApplicationsPerStudent: 3,
      isCurrent: false,
    },
  });

  // ========== RECENT PERIODS ==========

  // HK12526 - Just finished (started 5 months ago, now in EXECUTION)
  const hk12526_planningStart = new Date(now);
  hk12526_planningStart.setMonth(now.getMonth() - 5);
  hk12526_planningStart.setDate(1);

  const hk12526_planningEnd = new Date(hk12526_planningStart);
  hk12526_planningEnd.setMonth(hk12526_planningStart.getMonth() + 1);
  hk12526_planningEnd.setDate(0);

  const hk12526_regStart = new Date(hk12526_planningEnd);
  hk12526_regStart.setDate(hk12526_regStart.getDate() + 1);

  const hk12526_regEnd = new Date(hk12526_regStart);
  hk12526_regEnd.setDate(hk12526_regStart.getDate() + 14);

  const hk12526_reviewDeadline = new Date(hk12526_regEnd);
  hk12526_reviewDeadline.setDate(hk12526_regEnd.getDate() + 7);

  const hk12526_verificationDate = new Date(hk12526_reviewDeadline);
  hk12526_verificationDate.setDate(hk12526_reviewDeadline.getDate() + 8);

  const hk12526_submissionDeadline = new Date(hk12526_verificationDate);
  hk12526_submissionDeadline.setMonth(hk12526_verificationDate.getMonth() + 3);

  const period251 = await prisma.period.upsert({
    where: { code: 'HK12526' },
    update: {},
    create: {
      code: 'HK12526',
      name: 'Semester 1',
      semester: 1,
      academicYear: '2025-2026',
      status: PeriodStatus.EXECUTION,
      planningStartDate: hk12526_planningStart,
      planningEndDate: hk12526_planningEnd,
      registrationStartDate: hk12526_regStart,
      registrationEndDate: hk12526_regEnd,
      reviewDeadline: hk12526_reviewDeadline,
      verificationDate: hk12526_verificationDate,
      submissionDeadline: hk12526_submissionDeadline,
      maxApplicationsPerStudent: 3,
      isCurrent: false,
    },
  });

  // HK22526 - Current active semester (REGISTRATION open)
  const HK22526_planningStart = new Date(now);
  HK22526_planningStart.setDate(now.getDate() - 14); // Started 14 days ago

  const HK22526_planningEnd = new Date(now);
  HK22526_planningEnd.setDate(now.getDate() - 8); // Ended 8 days ago

  const HK22526_regStart = new Date(now);
  HK22526_regStart.setDate(now.getDate() - 7); // Started 7 days ago

  const HK22526_regEnd = new Date(now);
  HK22526_regEnd.setDate(now.getDate() + 7); // Ends in 7 days

  const HK22526_reviewDeadline = new Date(now);
  HK22526_reviewDeadline.setDate(now.getDate() + 14); // In 14 days

  const HK22526_verificationDate = new Date(now);
  HK22526_verificationDate.setDate(now.getDate() + 21); // In 21 days

  const HK22526_submissionDeadline = new Date(now);
  HK22526_submissionDeadline.setDate(now.getDate() + 90); // In 3 months

  const period252 = await prisma.period.upsert({
    where: { code: 'HK22526' },
    update: {
      status: PeriodStatus.REGISTRATION,
      registrationStartDate: HK22526_regStart,
      registrationEndDate: HK22526_regEnd,
      isCurrent: true,
    },
    create: {
      code: 'HK22526',
      name: 'Semester 2',
      semester: 2,
      academicYear: '2025-2026',
      status: PeriodStatus.REGISTRATION,
      planningStartDate: HK22526_planningStart,
      planningEndDate: HK22526_planningEnd,
      registrationStartDate: HK22526_regStart,
      registrationEndDate: HK22526_regEnd,
      reviewDeadline: HK22526_reviewDeadline,
      verificationDate: HK22526_verificationDate,
      submissionDeadline: HK22526_submissionDeadline,
      maxApplicationsPerStudent: 3,
      isCurrent: true,
    },
  });

  // HK261 - Future semester (PLANNING) - starts in 1 month
  const hk261_planningStart = new Date(now);
  hk261_planningStart.setMonth(now.getMonth() + 1);
  hk261_planningStart.setDate(1);

  const hk261_planningEnd = new Date(hk261_planningStart);
  hk261_planningEnd.setMonth(hk261_planningStart.getMonth() + 1);
  hk261_planningEnd.setDate(0); // Last day of the month

  const hk261_regStart = new Date(hk261_planningEnd);
  hk261_regStart.setDate(hk261_regStart.getDate() + 15);

  const hk261_regEnd = new Date(hk261_regStart);
  hk261_regEnd.setDate(hk261_regStart.getDate() + 16); // 16 days registration period

  const period261 = await prisma.period.upsert({
    where: { code: 'HK12627' },
    update: {},
    create: {
      code: 'HK12627',
      name: 'Semester 1',
      semester: 1,
      academicYear: '2026-2027',
      status: PeriodStatus.PLANNING,
      planningStartDate: hk261_planningStart,
      planningEndDate: hk261_planningEnd,
      registrationStartDate: hk261_regStart,
      registrationEndDate: hk261_regEnd,
      maxApplicationsPerStudent: 3,
      isCurrent: false,
    },
  });

  console.log(
    '[SEED] Created 6 periods (4 historical EXECUTION, 1 current REGISTRATION, 1 future PLANNING)',
  );

  // ============ PRE-THESIS TOPIC TEMPLATES ============
  console.log('[SEED] Creating pre-thesis topic templates...');

  const template1 = await prisma.preThesisTopicTemplate.upsert({
    where: { id: 'template-ml-research' },
    update: {},
    create: {
      id: 'template-ml-research',
      title: 'Machine Learning Research and Application in Data Analysis',
      description:
        'Research advanced Machine Learning algorithms and apply them to real-world data analysis problems. Students will be guided from theory to practice with real datasets.',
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
      instructorId: instructor1.id,
    },
  });

  const template2 = await prisma.preThesisTopicTemplate.upsert({
    where: { id: 'template-web-system' },
    update: {},
    create: {
      id: 'template-web-system',
      title: 'Enterprise Web Management System Development',
      description:
        'Design and develop an enterprise web management system with features: HR management, project management, and statistical reporting. Using React/NestJS/PostgreSQL stack.',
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
      instructorId: instructor1.id,
    },
  });

  const template3 = await prisma.preThesisTopicTemplate.upsert({
    where: { id: 'template-iot-system' },
    update: {},
    create: {
      id: 'template-iot-system',
      title: 'Smart Environmental Monitoring IoT System',
      description:
        'Design and deploy an IoT system to monitor environmental parameters such as temperature, humidity, and air quality. Using ESP32, MQTT, and real-time dashboard.',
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
      instructorId: instructor1.id,
    },
  });

  const template4 = await prisma.preThesisTopicTemplate.upsert({
    where: { id: 'template-mobile-app' },
    update: {},
    create: {
      id: 'template-mobile-app',
      title: 'Cross-Platform Mobile Application Development',
      description:
        'Build a mobile application running on both iOS and Android using React Native or Flutter. Integrate backend API and features like push notifications, authentication.',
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
      instructorId: instructor1.id,
    },
  });

  const template5 = await prisma.preThesisTopicTemplate.upsert({
    where: { id: 'template-ai-healthcare' },
    update: {},
    create: {
      id: 'template-ai-healthcare',
      title: 'AI Application in Medical Diagnosis',
      description:
        'Research and develop an AI system to assist medical diagnosis from medical images (X-ray, CT scan). Using deep learning and computer vision.',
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
      instructorId: instructor2.id,
    },
  });

  console.log('[SEED] Created 5 pre-thesis topic templates');

  // ============ PRE-THESIS TOPICS ============
  console.log('[SEED] Creating pre-thesis topics...');

  // Topic derived from template 1 (ML Research) - Available for ITCSIU22241 to apply via OAuth
  const topic1 = await prisma.preThesisTopic.upsert({
    where: { topicCode: 'S22526T001' },
    update: {},
    create: {
      topicCode: 'S22526T001',
      periodId: period252.id,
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
      instructorId: instructor1.id,
    },
  });

  const topic2 = await prisma.preThesisTopic.upsert({
    where: { topicCode: 'S22526C001' },
    update: {},
    create: {
      topicCode: 'S22526C001',
      periodId: period252.id,
      templateId: template2.id,
      topicType: TopicType.CAPSTONE,
      title: 'Enterprise Web Management System Development',
      description: template2.description,
      phase1Requirements: template2.phase1Requirements,
      phase2Requirements: template2.phase2Requirements,
      prerequisites: template2.prerequisites,
      references: template2.references as any,
      maxStudents: 3,
      currentStudents: 1, // Student4 accepted
      status: TopicStatus.ACTIVE,
      instructorId: instructor1.id,
    },
  });

  const topic3 = await prisma.preThesisTopic.upsert({
    where: { topicCode: 'S22526C002' },
    update: {},
    create: {
      topicCode: 'S22526C002',
      periodId: period252.id,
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
      instructorId: instructor1.id,
    },
  });

  const topic4 = await prisma.preThesisTopic.upsert({
    where: { topicCode: 'S22526T002' },
    update: {},
    create: {
      topicCode: 'S22526T002',
      periodId: period252.id,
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
      instructorId: instructor1.id,
    },
  });

  const topic5 = await prisma.preThesisTopic.upsert({
    where: { topicCode: 'HK22526-THESIS-003' },
    update: {},
    create: {
      topicCode: 'HK22526-THESIS-003',
      periodId: period252.id,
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
      instructorId: instructor2.id,
    },
  });

  console.log('[SEED] Created 5 pre-thesis topics for current period');

  // ============ PRE-THESIS APPLICATIONS ============
  console.log('[SEED] Creating pre-thesis applications...');

  // Note: ITCSIU22241 (VO GIA AN) will apply via Microsoft OAuth - not seeded here

  // Application Summary:
  // - Student3 (ITITIU21003): HK22526 topic3 (PENDING), HK22526 topic5 (DENIED)
  // - Student4 (ITITIU21004): HK22526 topic2 (ACCEPTED)

  // Student4 applies to topic2 (HK22526) and gets accepted by instructor
  // Note: Can't be VERIFIED yet — EDUSoft upload only happens during REVIEW/VERIFICATION phases
  const app1 = await prisma.preThesisApplication.upsert({
    where: {
      studentId_topicId: { studentId: student4.id, topicId: topic2.id },
    },
    update: {},
    create: {
      studentId: student4.id,
      topicId: topic2.id,
      periodId: period252.id,
      status: PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
      motivationLetter:
        'Tôi có kinh nghiệm với React và muốn phát triển thêm kỹ năng backend.',
      instructorComment: 'Sinh viên có portfolio tốt, chấp nhận.',
      reviewedBy: instructor1.id,
      reviewedAt: new Date(),
    },
  });

  // Student3 applies to topic3 (HK22526) - still pending review
  const app2 = await prisma.preThesisApplication.upsert({
    where: {
      studentId_topicId: { studentId: student3.id, topicId: topic3.id },
    },
    update: {},
    create: {
      studentId: student3.id,
      topicId: topic3.id,
      periodId: period252.id,
      status: PreThesisApplicationStatus.PENDING_INSTRUCTOR_REVIEW,
      motivationLetter: 'Tôi quan tâm đến IoT và muốn áp dụng vào thực tế.',
    },
  });

  // Student3 applies to topic5 (HK22526) but gets denied
  const app3 = await prisma.preThesisApplication.upsert({
    where: {
      studentId_topicId: { studentId: student3.id, topicId: topic5.id },
    },
    update: {},
    create: {
      studentId: student3.id,
      topicId: topic5.id,
      periodId: period252.id,
      status: PreThesisApplicationStatus.INSTRUCTOR_DENIED,
      motivationLetter: 'Tôi muốn làm đề tài về AI.',
      instructorComment:
        'Sinh viên chưa hoàn thành môn Deep Learning, prerequisite bắt buộc.',
      reviewedBy: instructor2.id,
      reviewedAt: new Date(),
    },
  });

  console.log('[SEED] Created 3 pre-thesis applications');

  // ============ PRE-THESES ============
  // Note: No pre-theses seeded — PreThesis is auto-created only when application
  // reaches VERIFIED status during EDUSoft verification (REVIEW/VERIFICATION phase).
  // Period HK22526 is still in REGISTRATION, so no applications can be verified yet.

  // ============ THESES ============
  console.log('[SEED] Creating theses...');

  // Student2 completed thesis in HK12526 period
  const thesis1 = await prisma.thesis.upsert({
    where: {
      periodId_student1Id: {
        periodId: period251.id,
        student1Id: student2.id,
      },
    },
    update: {},
    create: {
      periodId: period251.id,
      instructorId: instructor1.id,
      student1Id: student2.id,
      student1UserId: student2.userId,
      student1Name: student2.fullName,
      thesisTitle: 'Hệ thống quản lý đăng ký đề tài luận văn',
      goals:
        'Xây dựng hệ thống web quản lý đăng ký đề tài luận văn tốt nghiệp.',
      agreedRequirements:
        'Phase 1: Phân tích yêu cầu, thiết kế hệ thống, wireframe UI\nPhase 2: Phát triển đầy đủ, kiểm thử, triển khai và tài liệu',
      status: ThesisStatus.COMPLETED,
      finalGrade: 72.6,
      completedAt: new Date('2024-12-28'),
    },
  });

  // Thesis 2: student3 solo project in current period (HK22526)
  const thesis2 = await prisma.thesis.upsert({
    where: {
      periodId_student1Id: {
        periodId: period252.id,
        student1Id: student3.id,
      },
    },
    update: {},
    create: {
      periodId: period252.id,
      instructorId: instructor1.id,
      student1Id: student3.id,
      student1UserId: student3.userId,
      student1Name: student3.fullName,
      thesisTitle:
        'Blockchain-based Document Verification System for Academic Credentials',
      goals:
        'Thiết kế và xây dựng hệ thống xác minh văn bằng sử dụng công nghệ Blockchain, đảm bảo tính minh bạch và chống giả mạo.',
      agreedRequirements:
        'Phase 1: Research blockchain platforms, design smart contracts, prototype\nPhase 2: Full implementation, testing, deployment on testnet',
      status: ThesisStatus.IN_PROGRESS,
    },
  });

  // Thesis 3: student4 + student5 team project in current period (HK22526)
  const thesis3 = await prisma.thesis.upsert({
    where: {
      periodId_student1Id: {
        periodId: period252.id,
        student1Id: student4.id,
      },
    },
    update: {},
    create: {
      periodId: period252.id,
      instructorId: instructor1.id,
      student1Id: student4.id,
      student1UserId: student4.userId,
      student1Name: student4.fullName,
      student2Id: student5.id,
      student2UserId: student5.userId,
      student2Name: student5.fullName,
      thesisTitle:
        'AI-Powered Campus Navigation and Event Recommendation System',
      goals:
        'Phát triển ứng dụng mobile sử dụng AI để hỗ trợ sinh viên tìm đường trong khuôn viên trường và gợi ý sự kiện phù hợp.',
      agreedRequirements:
        'Phase 1: Campus mapping, AI model for recommendation, UI/UX design\nPhase 2: Full mobile app, backend API, integration testing',
      status: ThesisStatus.IN_PROGRESS,
    },
  });

  console.log(
    '[SEED] Created 3 theses (1 completed in HK12526, 2 in-progress in HK22526)',
  );

  // ============ THESIS ENROLLMENTS ============
  console.log('[SEED] Creating thesis enrollments...');

  // Create enrollment record for student2's thesis (verified)
  const enrollment1 = await prisma.thesisEnrollment.upsert({
    where: {
      studentId_thesisId: {
        studentId: student2.id,
        thesisId: thesis1.id,
      },
    },
    update: {},
    create: {
      studentId: student2.id,
      thesisId: thesis1.id,
      periodId: period251.id,
      status: ThesisEnrollmentStatus.VERIFIED,
      verifiedBy: admin.id,
      verifiedAt: new Date('2024-09-20'),
      creditsVerified: 108,
    },
  });

  // Enrollment for thesis2 - student3 (pending verification)
  const enrollment2 = await prisma.thesisEnrollment.upsert({
    where: {
      studentId_thesisId: {
        studentId: student3.id,
        thesisId: thesis2.id,
      },
    },
    update: {},
    create: {
      studentId: student3.id,
      thesisId: thesis2.id,
      periodId: period252.id,
      status: ThesisEnrollmentStatus.PENDING_VERIFICATION,
    },
  });

  // Enrollment for thesis3 - student4 (pending verification)
  const enrollment3 = await prisma.thesisEnrollment.upsert({
    where: {
      studentId_thesisId: {
        studentId: student4.id,
        thesisId: thesis3.id,
      },
    },
    update: {},
    create: {
      studentId: student4.id,
      thesisId: thesis3.id,
      periodId: period252.id,
      status: ThesisEnrollmentStatus.PENDING_VERIFICATION,
    },
  });

  // Enrollment for thesis3 - student5 (pending verification)
  const enrollment4 = await prisma.thesisEnrollment.upsert({
    where: {
      studentId_thesisId: {
        studentId: student5.id,
        thesisId: thesis3.id,
      },
    },
    update: {},
    create: {
      studentId: student5.id,
      thesisId: thesis3.id,
      periodId: period252.id,
      status: ThesisEnrollmentStatus.PENDING_VERIFICATION,
    },
  });

  console.log('[SEED] Created 4 thesis enrollments (1 verified, 3 pending)');

  // ============ THESIS REGISTRATION FORMS ============
  console.log('[SEED] Creating thesis registration forms...');

  // Thesis1 is COMPLETED (solo project) — requires student1 + instructor signatures
  await prisma.thesisTopicRegistrationForm.upsert({
    where: { thesisId: thesis1.id },
    update: {},
    create: {
      thesisId: thesis1.id,
      student1SignaturePath: `${thesis1.id}/signatures/student1-signature.png`,
      student1SignedAt: new Date('2024-10-15'),
      instructorSignaturePath: `${thesis1.id}/signatures/instructor-signature.png`,
      instructorSignedAt: new Date('2024-10-18'),
      allSigned: true,
    },
  });

  // Thesis2 (solo, in-progress) — no signatures yet
  await prisma.thesisTopicRegistrationForm.upsert({
    where: { thesisId: thesis2.id },
    update: {},
    create: {
      thesisId: thesis2.id,
      allSigned: false,
    },
  });

  // Thesis3 (team, in-progress) — no signatures yet
  await prisma.thesisTopicRegistrationForm.upsert({
    where: { thesisId: thesis3.id },
    update: {},
    create: {
      thesisId: thesis3.id,
      allSigned: false,
    },
  });

  console.log(
    '[SEED] Created 3 thesis registration forms (1 fully signed, 2 pending)',
  );

  // ============ THESIS SUBMISSIONS ============
  console.log('[SEED] Creating thesis submissions...');

  // Delete existing submissions for this thesis to allow re-seeding
  await prisma.thesisSubmission.deleteMany({
    where: { thesisId: thesis1.id },
  });

  // Create submissions for thesis1 (completed thesis)
  await prisma.thesisSubmission.createMany({
    data: [
      {
        thesisId: thesis1.id,
        type: SubmissionType.REPORT,
        fileName: 'BaoCao_GiaiDoan1.pdf',
        filePath: '/uploads/thesis/baocao-gd1.pdf',
        fileSize: 2500000,
        mimeType: 'application/pdf',
        description:
          'Báo cáo giai đoạn 1 - Phân tích yêu cầu và thiết kế hệ thống',
        submittedAt: new Date('2024-11-10'),
      },
      {
        thesisId: thesis1.id,
        type: SubmissionType.REPOSITORY,
        repositoryUrl: 'https://github.com/student2/thesis-management-system',
        repositoryName: 'Thesis Management System',
        description: 'Source code của hệ thống',
        submittedAt: new Date('2024-11-12'),
      },
      {
        thesisId: thesis1.id,
        type: SubmissionType.REPORT,
        fileName: 'BaoCao_CuoiKy.pdf',
        filePath: '/uploads/thesis/baocao-final.pdf',
        fileSize: 5000000,
        mimeType: 'application/pdf',
        description: 'Báo cáo cuối kỳ hoàn chỉnh',
        submittedAt: new Date('2024-12-20'),
      },
    ],
  });

  console.log('[SEED] Created 3 thesis submissions');

  // ============ GRADING & DEFENSE DATA (Period HK12526) ============
  console.log('[SEED] Creating grading & defense demo data...');

  // --- Research Domains ---
  // Core domains referenced by instructor assignments
  const domainAI = await prisma.domain.upsert({
    where: { name: 'Artificial Intelligence & Machine Learning' },
    update: {},
    create: { name: 'Artificial Intelligence & Machine Learning' },
  });
  const domainSE = await prisma.domain.upsert({
    where: { name: 'Software Engineering' },
    update: {},
    create: { name: 'Software Engineering' },
  });
  const domainNet = await prisma.domain.upsert({
    where: { name: 'Computer Networks & Security' },
    update: {},
    create: { name: 'Computer Networks & Security' },
  });
  const domainDS = await prisma.domain.upsert({
    where: { name: 'Data Science & Analytics' },
    update: {},
    create: { name: 'Data Science & Analytics' },
  });
  const domainCV = await prisma.domain.upsert({
    where: { name: 'Computer Vision & Image Processing' },
    update: {},
    create: { name: 'Computer Vision & Image Processing' },
  });
  const domainIoT = await prisma.domain.upsert({
    where: { name: 'Internet of Things' },
    update: {},
    create: { name: 'Internet of Things' },
  });

  // Additional research domains (comprehensive CS catalog)
  const additionalDomains = [
    'Natural Language Processing',
    'Deep Learning',
    'Reinforcement Learning',
    'Robotics',
    'Computer Graphics',
    'Human-Computer Interaction',
    'Database Systems',
    'Distributed Systems',
    'Cloud Computing',
    'Edge Computing',
    'Blockchain & Distributed Ledger',
    'Cryptography',
    'Cybersecurity',
    'Information Retrieval',
    'Bioinformatics',
    'Computational Biology',
    'Algorithms & Complexity',
    'Operating Systems',
    'Compiler Design',
    'Parallel & High-Performance Computing',
    'Quantum Computing',
    'Embedded Systems',
    'Real-Time Systems',
    'Mobile Computing',
    'Web Technologies',
    'Software Testing & Quality Assurance',
    'DevOps & Site Reliability',
    'Formal Methods & Verification',
    'Programming Languages',
    'Computer Architecture',
    'VLSI Design',
    'Signal Processing',
    'Speech Recognition',
    'Augmented & Virtual Reality',
    'Game Development',
    'Recommender Systems',
    'Social Network Analysis',
    'Graph Theory & Network Science',
    'Optimization & Operations Research',
    'Fuzzy Logic & Soft Computing',
    'Multi-Agent Systems',
    'Knowledge Representation & Reasoning',
    'Ontology Engineering',
    'Semantic Web',
    'Big Data Engineering',
    'Data Mining',
    'Data Warehousing',
    'Information Security',
    'Digital Forensics',
    'Wireless Sensor Networks',
    '5G & Next-Gen Networking',
    'Software Architecture',
    'Microservices & API Design',
    'UI/UX Design & Research',
  ];

  for (const name of additionalDomains) {
    await prisma.domain.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  console.log(`[SEED] Created ${6 + additionalDomains.length} research domains`);

  // --- Instructor Domain Assignments ---
  const instructorDomainPairs = [
    { instructorId: instructor1.id, domainId: domainSE.id },
    { instructorId: instructor1.id, domainId: domainAI.id },
    { instructorId: instructor2.id, domainId: domainAI.id },
    { instructorId: instructor2.id, domainId: domainCV.id },
    { instructorId: instructor3.id, domainId: domainAI.id },
    { instructorId: instructor3.id, domainId: domainDS.id },
    { instructorId: instructor4.id, domainId: domainSE.id },
    { instructorId: instructor4.id, domainId: domainNet.id },
    { instructorId: instructor5.id, domainId: domainDS.id },
    { instructorId: instructor5.id, domainId: domainCV.id },
    { instructorId: instructor6.id, domainId: domainNet.id },
    { instructorId: instructor6.id, domainId: domainIoT.id },
  ];

  for (const pair of instructorDomainPairs) {
    await prisma.instructorDomain.upsert({
      where: { instructorId_domainId: pair },
      update: {},
      create: pair,
    });
  }

  console.log('[SEED] Assigned domains to 6 instructors');

  // --- Additional Theses in period251 (HK12526 - EXECUTION) for grading demo ---

  // Thesis 4: COMPLETED with high grades — student7, supervisor: instructor2
  const thesis4 = await prisma.thesis.upsert({
    where: { periodId_student1Id: { periodId: period251.id, student1Id: student7.id } },
    update: {},
    create: {
      periodId: period251.id,
      instructorId: instructor2.id,
      student1Id: student7.id,
      student1UserId: student7.userId,
      student1Name: student7.fullName,
      thesisTitle: 'Deep Learning-based Object Detection for Autonomous Vehicles',
      goals: 'Nghiên cứu và phát triển mô hình phát hiện vật thể sử dụng deep learning cho xe tự lái.',
      agreedRequirements: 'Phase 1: Literature review, dataset prep\nPhase 2: Model training, evaluation, demo',
      status: ThesisStatus.COMPLETED,
      finalGrade: 85.4,
      completedAt: new Date('2025-01-15'),
    },
  });

  // Thesis 5: FAILED — student8, supervisor: instructor1
  const thesis5 = await prisma.thesis.upsert({
    where: { periodId_student1Id: { periodId: period251.id, student1Id: student8.id } },
    update: {},
    create: {
      periodId: period251.id,
      instructorId: instructor1.id,
      student1Id: student8.id,
      student1UserId: student8.userId,
      student1Name: student8.fullName,
      thesisTitle: 'Microservices Architecture for E-commerce Platform',
      goals: 'Thiết kế kiến trúc microservices cho nền tảng thương mại điện tử.',
      agreedRequirements: 'Phase 1: System design, API specs\nPhase 2: Implementation, load testing',
      status: ThesisStatus.FAILED,
      finalGrade: 45.2,
      completedAt: new Date('2025-01-20'),
    },
  });

  // Thesis 6: NOT_ELIGIBLE — student9, supervisor: instructor2 (phase1 avg < 50)
  const thesis6 = await prisma.thesis.upsert({
    where: { periodId_student1Id: { periodId: period251.id, student1Id: student9.id } },
    update: {},
    create: {
      periodId: period251.id,
      instructorId: instructor2.id,
      student1Id: student9.id,
      student1UserId: student9.userId,
      student1Name: student9.fullName,
      thesisTitle: 'Sentiment Analysis for Vietnamese Social Media',
      goals: 'Phân tích cảm xúc trên mạng xã hội tiếng Việt sử dụng NLP.',
      agreedRequirements: 'Phase 1: Data collection, preprocessing\nPhase 2: Model development, evaluation',
      status: ThesisStatus.NOT_ELIGIBLE,
    },
  });

  // Thesis 7: DEFENSE_SCHEDULED — student10, supervisor: instructor1 (in council, UV pending)
  const thesis7 = await prisma.thesis.upsert({
    where: { periodId_student1Id: { periodId: period251.id, student1Id: student10.id } },
    update: {},
    create: {
      periodId: period251.id,
      instructorId: instructor1.id,
      student1Id: student10.id,
      student1UserId: student10.userId,
      student1Name: student10.fullName,
      thesisTitle: 'Smart Campus IoT Monitoring System',
      goals: 'Xây dựng hệ thống giám sát IoT cho khuôn viên đại học thông minh.',
      agreedRequirements: 'Phase 1: Sensor design, protocol selection\nPhase 2: Full system, dashboard, deployment',
      status: ThesisStatus.DEFENSE_SCHEDULED,
    },
  });

  // Thesis 8: ELIGIBLE_FOR_DEFENSE — student11, supervisor: instructor2 (phase1 done, not in council)
  const thesis8 = await prisma.thesis.upsert({
    where: { periodId_student1Id: { periodId: period251.id, student1Id: student11.id } },
    update: {},
    create: {
      periodId: period251.id,
      instructorId: instructor2.id,
      student1Id: student11.id,
      student1UserId: student11.userId,
      student1Name: student11.fullName,
      thesisTitle: 'FPGA-based Real-time Image Processing Pipeline',
      goals: 'Thiết kế pipeline xử lý ảnh thời gian thực trên FPGA.',
      agreedRequirements: 'Phase 1: Algorithm selection, HDL design\nPhase 2: Synthesis, testing on FPGA board',
      status: ThesisStatus.ELIGIBLE_FOR_DEFENSE,
    },
  });

  // Thesis 9: PHASE1_GRADING — student12, supervisor: instructor1 (reviewer assigned, grades pending)
  const thesis9 = await prisma.thesis.upsert({
    where: { periodId_student1Id: { periodId: period251.id, student1Id: student12.id } },
    update: {},
    create: {
      periodId: period251.id,
      instructorId: instructor1.id,
      student1Id: student12.id,
      student1UserId: student12.userId,
      student1Name: student12.fullName,
      thesisTitle: 'Blockchain-based Supply Chain Traceability System',
      goals: 'Ứng dụng blockchain để truy xuất nguồn gốc trong chuỗi cung ứng.',
      agreedRequirements: 'Phase 1: Blockchain platform evaluation\nPhase 2: Smart contracts, web frontend, testing',
      status: ThesisStatus.PHASE1_GRADING,
    },
  });

  // Thesis 10: DROPPED — student6, supervisor: instructor2
  const thesis10 = await prisma.thesis.upsert({
    where: { periodId_student1Id: { periodId: period251.id, student1Id: student6.id } },
    update: {},
    create: {
      periodId: period251.id,
      instructorId: instructor2.id,
      student1Id: student6.id,
      student1UserId: student6.userId,
      student1Name: student6.fullName,
      thesisTitle: 'Natural Language Processing for Vietnamese Text Summarization',
      goals: 'Tóm tắt văn bản tiếng Việt tự động sử dụng NLP.',
      agreedRequirements: 'Phase 1: Corpus building, baseline models\nPhase 2: Fine-tuned model, evaluation',
      status: ThesisStatus.DROPPED,
    },
  });

  console.log('[SEED] Created 7 additional theses in HK12526 for grading demo');

  // --- Thesis Enrollments for new theses ---
  const newThesisEnrollments = [
    { studentId: student7.id, thesisId: thesis4.id, status: ThesisEnrollmentStatus.VERIFIED, credits: 112 },
    { studentId: student8.id, thesisId: thesis5.id, status: ThesisEnrollmentStatus.VERIFIED, credits: 105 },
    { studentId: student9.id, thesisId: thesis6.id, status: ThesisEnrollmentStatus.VERIFIED, credits: 100 },
    { studentId: student10.id, thesisId: thesis7.id, status: ThesisEnrollmentStatus.VERIFIED, credits: 110 },
    { studentId: student11.id, thesisId: thesis8.id, status: ThesisEnrollmentStatus.VERIFIED, credits: 115 },
    { studentId: student12.id, thesisId: thesis9.id, status: ThesisEnrollmentStatus.VERIFIED, credits: 108 },
    { studentId: student6.id, thesisId: thesis10.id, status: ThesisEnrollmentStatus.VERIFIED, credits: 95 },
  ];

  for (const enr of newThesisEnrollments) {
    await prisma.thesisEnrollment.upsert({
      where: { studentId_thesisId: { studentId: enr.studentId, thesisId: enr.thesisId } },
      update: {},
      create: {
        studentId: enr.studentId,
        thesisId: enr.thesisId,
        periodId: period251.id,
        status: enr.status,
        creditsVerified: enr.credits,
        verifiedBy: admin.id,
        verifiedAt: new Date('2025-10-01'),
      },
    });
  }

  console.log('[SEED] Created 7 thesis enrollments for new theses');

  // --- Thesis Reviewers ---
  // reviewer != supervisor constraint enforced
  const reviewerAssignments = [
    { thesisId: thesis1.id, reviewerId: instructor3.id },   // thesis1: sup=inst1, rev=inst3
    { thesisId: thesis4.id, reviewerId: instructor4.id },   // thesis4: sup=inst2, rev=inst4
    { thesisId: thesis5.id, reviewerId: instructor5.id },   // thesis5: sup=inst1, rev=inst5
    { thesisId: thesis6.id, reviewerId: instructor3.id },   // thesis6: sup=inst2, rev=inst3
    { thesisId: thesis7.id, reviewerId: instructor6.id },   // thesis7: sup=inst1, rev=inst6
    { thesisId: thesis8.id, reviewerId: instructor5.id },   // thesis8: sup=inst2, rev=inst5
    { thesisId: thesis9.id, reviewerId: instructor4.id },   // thesis9: sup=inst1, rev=inst4
    // thesis10 (DROPPED) — no reviewer
  ];

  for (const ra of reviewerAssignments) {
    await prisma.thesisReviewer.upsert({
      where: { thesisId: ra.thesisId },
      update: {},
      create: {
        thesisId: ra.thesisId,
        reviewerId: ra.reviewerId,
        assignedBy: admin.id,
        assignedAt: new Date('2025-11-10'),
      },
    });
  }

  console.log('[SEED] Assigned reviewers to 7 theses');

  // --- Defense Council ---
  // Council 1: 3 members — handles theses that reached defense stage
  // Clean up first for re-seeding
  await prisma.defenseCouncilThesis.deleteMany({
    where: { council: { periodId: period251.id } },
  });
  await prisma.councilMember.deleteMany({
    where: { council: { periodId: period251.id } },
  });
  await prisma.defenseCouncil.deleteMany({
    where: { periodId: period251.id },
  });

  const council1 = await prisma.defenseCouncil.create({
    data: {
      periodId: period251.id,
      name: 'Hội đồng BV 1 - HK12526',
      members: {
        create: [
          { userId: instructor3.id, role: CouncilRole.CHAIR, position: 1 },
          { userId: instructor4.id, role: CouncilRole.MEMBER, position: 2 },
          { userId: instructor5.id, role: CouncilRole.SECRETARY, position: 3 },
        ],
      },
    },
  });

  console.log('[SEED] Created defense council with 3 members');

  // --- Assign theses to council ---
  // thesis1 (COMPLETED), thesis4 (COMPLETED), thesis5 (FAILED), thesis7 (DEFENSE_SCHEDULED)
  const councilTheses = [thesis1.id, thesis4.id, thesis5.id, thesis7.id];
  for (const tId of councilTheses) {
    await prisma.defenseCouncilThesis.create({
      data: { councilId: council1.id, thesisId: tId },
    });
  }

  console.log('[SEED] Assigned 4 theses to defense council');

  // --- Thesis Grades ---
  // Clean up for re-seeding
  await prisma.thesisGrade.deleteMany({
    where: { thesis: { periodId: period251.id } },
  });

  const gradeData = [
    // === thesis1 (COMPLETED, finalGrade=72.6) ===
    // HD=75 (supervisor: instructor1), PB=70 (reviewer: instructor3)
    // UV1=73 (inst3, pos1), UV2=72 (inst4, pos2), UV3=73 (inst5, pos3)
    // avg = (75+70+73+72+73)/5 = 72.6
    { thesisId: thesis1.id, graderId: instructor1.id, gradeType: GradeType.HD, score: 75, comment: 'Đề tài có tính ứng dụng cao, hoàn thành tốt.' },
    { thesisId: thesis1.id, graderId: instructor3.id, gradeType: GradeType.PB, score: 70, comment: 'Phần phân tích hệ thống cần chi tiết hơn.' },
    { thesisId: thesis1.id, graderId: instructor3.id, gradeType: GradeType.UV, score: 73 },
    { thesisId: thesis1.id, graderId: instructor4.id, gradeType: GradeType.UV, score: 72 },
    { thesisId: thesis1.id, graderId: instructor5.id, gradeType: GradeType.UV, score: 73 },

    // === thesis4 (COMPLETED, finalGrade=85.4) ===
    // HD=88 (sup: inst2), PB=82 (rev: inst4), UV1=86, UV2=84, UV3=87
    // avg = (88+82+86+84+87)/5 = 85.4
    { thesisId: thesis4.id, graderId: instructor2.id, gradeType: GradeType.HD, score: 88, comment: 'Nghiên cứu xuất sắc, mô hình đạt độ chính xác cao.' },
    { thesisId: thesis4.id, graderId: instructor4.id, gradeType: GradeType.PB, score: 82, comment: 'Tốt, cần bổ sung so sánh với các phương pháp khác.' },
    { thesisId: thesis4.id, graderId: instructor3.id, gradeType: GradeType.UV, score: 86 },
    { thesisId: thesis4.id, graderId: instructor4.id, gradeType: GradeType.UV, score: 84 },
    { thesisId: thesis4.id, graderId: instructor5.id, gradeType: GradeType.UV, score: 87 },

    // === thesis5 (FAILED, finalGrade=45.2) ===
    // HD=55 (sup: inst1), PB=48 (rev: inst5), UV1=42, UV2=38, UV3=43
    // avg = (55+48+42+38+43)/5 = 45.2
    { thesisId: thesis5.id, graderId: instructor1.id, gradeType: GradeType.HD, score: 55, comment: 'Sinh viên nỗ lực nhưng chưa đạt yêu cầu kỹ thuật.' },
    { thesisId: thesis5.id, graderId: instructor5.id, gradeType: GradeType.PB, score: 48, comment: 'Thiếu phân tích hiệu năng, code chưa tối ưu.' },
    { thesisId: thesis5.id, graderId: instructor3.id, gradeType: GradeType.UV, score: 42 },
    { thesisId: thesis5.id, graderId: instructor4.id, gradeType: GradeType.UV, score: 38 },
    { thesisId: thesis5.id, graderId: instructor5.id, gradeType: GradeType.UV, score: 43 },

    // === thesis6 (NOT_ELIGIBLE) — phase1 only, avg < 50 ===
    // HD=35 (sup: inst2), PB=42 (rev: inst3), avg = 38.5
    { thesisId: thesis6.id, graderId: instructor2.id, gradeType: GradeType.HD, score: 35, comment: 'Sinh viên thiếu tiến độ nghiêm trọng.' },
    { thesisId: thesis6.id, graderId: instructor3.id, gradeType: GradeType.PB, score: 42, comment: 'Đề tài chưa hoàn thiện, không đủ điều kiện bảo vệ.' },

    // === thesis7 (DEFENSE_SCHEDULED) — phase1 done, in council, UV pending ===
    // HD=78 (sup: inst1), PB=72 (rev: inst6), avg = 75 >= 50
    { thesisId: thesis7.id, graderId: instructor1.id, gradeType: GradeType.HD, score: 78, comment: 'Ý tưởng sáng tạo, cần hoàn thiện khi bảo vệ.' },
    { thesisId: thesis7.id, graderId: instructor6.id, gradeType: GradeType.PB, score: 72, comment: 'Phần IoT tốt, cần bổ sung bảo mật.' },

    // === thesis8 (ELIGIBLE_FOR_DEFENSE) — phase1 done, not in council ===
    // HD=80 (sup: inst2), PB=74 (rev: inst5), avg = 77 >= 50
    { thesisId: thesis8.id, graderId: instructor2.id, gradeType: GradeType.HD, score: 80, comment: 'Thiết kế phần cứng tốt.' },
    { thesisId: thesis8.id, graderId: instructor5.id, gradeType: GradeType.PB, score: 74, comment: 'Kết quả thí nghiệm cần thêm chi tiết.' },

    // === thesis9 (PHASE1_GRADING) — only HD submitted so far ===
    // HD=70 (sup: inst1), PB pending from inst4
    { thesisId: thesis9.id, graderId: instructor1.id, gradeType: GradeType.HD, score: 70, comment: 'Đề tài blockchain hay, đang chờ đánh giá phản biện.' },
  ];

  for (const grade of gradeData) {
    await prisma.thesisGrade.upsert({
      where: {
        thesisId_gradeType_graderId: {
          thesisId: grade.thesisId,
          gradeType: grade.gradeType,
          graderId: grade.graderId,
        },
      },
      update: {},
      create: {
        thesisId: grade.thesisId,
        graderId: grade.graderId,
        gradeType: grade.gradeType,
        score: grade.score,
        comment: grade.comment || null,
      },
    });
  }

  console.log('[SEED] Created thesis grades (HD, PB, UV) for 7 theses');

  // ============ BATCH CREDIT REQUIREMENTS ============
  console.log('[SEED] Creating batch credit requirements...');

  // Business rule: For academic year Y1-Y2, batch requirements must exist for all
  // [Y1-7 ... Y1-2] batch years × 5 majors (CE, CS, DS, IT, NE) = 30 pairs.
  // For 2025-2026: batches 2018, 2019, 2020, 2021, 2022, 2023 × 5 majors.
  // For 2026-2027 (planning): batches 2019, 2020, 2021, 2022, 2023, 2024 × 5 majors.
  const batchRequirements = [
    // 2018 Batch (Curriculum 2018)
    {
      batchYear: 2018,
      major: 'IT',
      totalRequiredCredits: 120,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2018',
    },
    {
      batchYear: 2018,
      major: 'CS',
      totalRequiredCredits: 126,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2018',
    },
    {
      batchYear: 2018,
      major: 'DS',
      totalRequiredCredits: 113,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2018',
    },
    {
      batchYear: 2018,
      major: 'CE',
      totalRequiredCredits: 125,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2018',
    },
    {
      batchYear: 2018,
      major: 'NE',
      totalRequiredCredits: 126,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2018',
    },

    // 2019 Batch (Curriculum 2019)
    {
      batchYear: 2019,
      major: 'IT',
      totalRequiredCredits: 120,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2019',
    },
    {
      batchYear: 2019,
      major: 'CS',
      totalRequiredCredits: 126,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2019',
    },
    {
      batchYear: 2019,
      major: 'DS',
      totalRequiredCredits: 114,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2019',
    },
    {
      batchYear: 2019,
      major: 'CE',
      totalRequiredCredits: 125,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2019',
    },
    {
      batchYear: 2019,
      major: 'NE',
      totalRequiredCredits: 126,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2019',
    },

    // 2020 Batch (Curriculum 2020)
    {
      batchYear: 2020,
      major: 'IT',
      totalRequiredCredits: 120,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2020',
    },
    {
      batchYear: 2020,
      major: 'CS',
      totalRequiredCredits: 126,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2020',
    },
    {
      batchYear: 2020,
      major: 'DS',
      totalRequiredCredits: 112,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2020',
    },
    {
      batchYear: 2020,
      major: 'CE',
      totalRequiredCredits: 125,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2020',
    },
    {
      batchYear: 2020,
      major: 'NE',
      totalRequiredCredits: 126,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2020',
    },

    // 2021 Batch (Curriculum 2021)
    {
      batchYear: 2021,
      major: 'IT',
      totalRequiredCredits: 120,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2021',
    },
    {
      batchYear: 2021,
      major: 'CS',
      totalRequiredCredits: 120,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2021',
    },
    {
      batchYear: 2021,
      major: 'DS',
      totalRequiredCredits: 110,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2021',
    },
    {
      batchYear: 2021,
      major: 'CE',
      totalRequiredCredits: 125,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2021',
    },
    {
      batchYear: 2021,
      major: 'NE',
      totalRequiredCredits: 126,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2021',
    },

    // 2022 Batch (Curriculum 2022)
    {
      batchYear: 2022,
      major: 'IT',
      totalRequiredCredits: 122,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2022',
    },
    {
      batchYear: 2022,
      major: 'CS',
      totalRequiredCredits: 122,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2022',
    },
    {
      batchYear: 2022,
      major: 'DS',
      totalRequiredCredits: 111,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2022',
    },
    {
      batchYear: 2022,
      major: 'CE',
      totalRequiredCredits: 127,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2022',
    },
    {
      batchYear: 2022,
      major: 'NE',
      totalRequiredCredits: 127,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2022',
    },

    // 2023 Batch (Curriculum 2022)
    {
      batchYear: 2023,
      major: 'IT',
      totalRequiredCredits: 122,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2022',
    },
    {
      batchYear: 2023,
      major: 'CS',
      totalRequiredCredits: 122,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2022',
    },
    {
      batchYear: 2023,
      major: 'DS',
      totalRequiredCredits: 111,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2022',
    },
    {
      batchYear: 2023,
      major: 'CE',
      totalRequiredCredits: 127,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2022',
    },
    {
      batchYear: 2023,
      major: 'NE',
      totalRequiredCredits: 127,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2022',
    },

    // 2024 Batch (Curriculum 2022) — needed for 2026-2027 planning period
    {
      batchYear: 2024,
      major: 'IT',
      totalRequiredCredits: 122,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2022',
    },
    {
      batchYear: 2024,
      major: 'CS',
      totalRequiredCredits: 122,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2022',
    },
    {
      batchYear: 2024,
      major: 'DS',
      totalRequiredCredits: 111,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2022',
    },
    {
      batchYear: 2024,
      major: 'CE',
      totalRequiredCredits: 127,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2022',
    },
    {
      batchYear: 2024,
      major: 'NE',
      totalRequiredCredits: 127,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2022',
    },
  ];

  for (const requirement of batchRequirements) {
    await prisma.batchCreditRequirement.upsert({
      where: {
        batchYear_major: {
          batchYear: requirement.batchYear,
          major: requirement.major,
        },
      },
      update: {},
      create: {
        ...requirement,
        createdBy: admin.userId,
      },
    });
  }

  console.log(
    `[SEED] Created ${batchRequirements.length} batch credit requirements (batches 2018–2024 × 5 majors)`,
  );

  console.log('[SEED] Database seeded successfully');
  console.log('[SEED] Test accounts:');
  console.log('  - Admin: admin@hcmiu.edu.vn (admin123)');
  console.log('  - Instructor: instructor1@hcmiu.edu.vn (instructor123) — Ph.D. Nguyen Van A');
  console.log('  - Instructor: instructor2@hcmiu.edu.vn (instructor123) — Assoc. Prof. Tran Thi B');
  console.log('  - Instructor: instructor3@hcmiu.edu.vn (instructor123) — Ph.D. Le Minh C');
  console.log('  - Instructor: instructor4@hcmiu.edu.vn (instructor123) — Assoc. Prof. Pham Van D');
  console.log('  - Instructor: instructor5@hcmiu.edu.vn (instructor123) — Ph.D. Nguyen Thi E');
  console.log('  - Instructor: instructor6@hcmiu.edu.vn (instructor123) — M.Sc. Tran Van F');
  console.log('  - Students: student2-12@student.hcmiu.edu.vn (student123)');
  console.log('');
  console.log('[SEED] Grading demo (HK12526):');
  console.log('  - thesis1: COMPLETED (72.6) — student2');
  console.log('  - thesis4: COMPLETED (85.4) — student7');
  console.log('  - thesis5: FAILED (45.2)    — student8');
  console.log('  - thesis6: NOT_ELIGIBLE      — student9');
  console.log('  - thesis7: DEFENSE_SCHEDULED — student10 (UV grades pending)');
  console.log('  - thesis8: ELIGIBLE_FOR_DEFENSE — student11');
  console.log('  - thesis9: PHASE1_GRADING    — student12 (PB grade pending)');
  console.log('  - thesis10: DROPPED          — student6');
  console.log('  - Defense Council: inst3 (CHAIR), inst4 (MEMBER), inst5 (SECRETARY)');
  console.log('');
}

main()
  .catch((e) => {
    console.error('[SEED] Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
