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
    where: { email: 'admin@cse.hcmiu.edu.vn' },
    update: {},
    create: {
      userId: 'ADMIN001',
      fullName: 'Nguyen Thi Admin',
      email: 'admin@cse.hcmiu.edu.vn',
      password: adminPassword,
      role: UserRole.ADMIN,
      authProvider: 'local',
    },
  });

  // Instructors
  const instructor1Password = await bcrypt.hash('instructor123', SALT_ROUNDS);
  const instructor1 = await prisma.user.upsert({
    where: { email: 'instructor1@cse.hcmiu.edu.vn' },
    update: {},
    create: {
      userId: 'INST001',
      fullName: 'TS. Nguyen Van A',
      email: 'instructor1@cse.hcmiu.edu.vn',
      password: instructor1Password,
      role: UserRole.INSTRUCTOR,
      authProvider: 'local',
    },
  });

  const instructor2Password = await bcrypt.hash('instructor123', SALT_ROUNDS);
  const instructor2 = await prisma.user.upsert({
    where: { email: 'instructor2@cse.hcmiu.edu.vn' },
    update: {},
    create: {
      userId: 'INST002',
      fullName: 'PGS. Tran Thi B',
      email: 'instructor2@cse.hcmiu.edu.vn',
      password: instructor2Password,
      role: UserRole.INSTRUCTOR,
      authProvider: 'local',
    },
  });

  // Students
  const studentPassword = await bcrypt.hash('student123', SALT_ROUNDS);

  // Note: ITCSIU22999 (VO GIA AN) will use Microsoft OAuth login - not seeded here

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
      userId: 'ITCSIU22930',
      fullName: 'Nguyen Hoang Nam',
      email: 'student6@student.hcmiu.edu.vn',
      password: studentPassword,
      role: UserRole.STUDENT,
      major: 'Computer Science',
      program: 'IU',
      authProvider: 'local',
    },
  });

  console.log('[SEED] Created 8 users (1 Admin, 2 Instructors, 5 Students)');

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

  // Topic derived from template 1 (ML Research) - Available for ITCSIU22999 to apply via OAuth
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

  // Note: ITCSIU22999 (VO GIA AN) will apply via Microsoft OAuth - not seeded here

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
  console.log('  - Admin: admin@cse.hcmiu.edu.vn (admin123)');
  console.log('  - Instructor: instructor1@cse.hcmiu.edu.vn (instructor123)');
  console.log('  - Instructor: instructor2@cse.hcmiu.edu.vn (instructor123)');
  console.log('  - Student: student2@student.hcmiu.edu.vn (student123)');
  console.log('  - Student: student3@student.hcmiu.edu.vn (student123)');
  console.log('  - Student: student4@student.hcmiu.edu.vn (student123)');
  console.log('  - Student: student5@student.hcmiu.edu.vn (student123)');
  console.log('  - Student: student6@student.hcmiu.edu.vn (student123)');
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
