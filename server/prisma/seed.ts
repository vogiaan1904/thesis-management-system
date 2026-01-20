// prisma/seed.ts
import {
  PrismaClient,
  UserRole,
  TopicType,
  TopicStatus,
  PeriodStatus,
  RegistrationStatus,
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
      program: 'CN',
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
      program: 'CQ',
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
      major: 'Computer Science',
      program: 'CN',
      authProvider: 'local',
    },
  });

  console.log('[SEED] Created 6 users (1 Admin, 2 Instructors, 3 Students)');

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

    const phase1Deadline = new Date(verificationDate);
    phase1Deadline.setMonth(verificationDate.getMonth() + 2);

    const phase2Deadline = new Date(phase1Deadline);
    phase2Deadline.setMonth(phase1Deadline.getMonth() + 1);
    phase2Deadline.setDate(phase2Deadline.getDate() + 15);

    return {
      planningStart,
      planningEnd,
      regStart,
      regEnd,
      reviewDeadline,
      verificationDate,
      phase1Deadline,
      phase2Deadline,
    };
  }

  // ========== HISTORICAL PERIODS (EXECUTION phase - archived) ==========

  // HK231 - 2 years ago (2023 Sem 1)
  const dates231 = createPeriodDates(24);
  const period231 = await prisma.period.upsert({
    where: { code: 'HK231' },
    update: {},
    create: {
      code: 'HK231',
      name: 'Học kỳ 1 năm 2023',
      academicYear: '2022-2023',
      status: PeriodStatus.EXECUTION,
      planningStartDate: dates231.planningStart,
      planningEndDate: dates231.planningEnd,
      registrationStartDate: dates231.regStart,
      registrationEndDate: dates231.regEnd,
      reviewDeadline: dates231.reviewDeadline,
      verificationDate: dates231.verificationDate,
      phase1Deadline: dates231.phase1Deadline,
      phase2Deadline: dates231.phase2Deadline,
      maxApplicationsPerStudent: 3,
      isCurrent: false,
    },
  });

  // HK232 - 18 months ago (2023 Sem 2)
  const dates232 = createPeriodDates(18);
  const period232 = await prisma.period.upsert({
    where: { code: 'HK232' },
    update: {},
    create: {
      code: 'HK232',
      name: 'Học kỳ 2 năm 2023',
      academicYear: '2022-2023',
      status: PeriodStatus.EXECUTION,
      planningStartDate: dates232.planningStart,
      planningEndDate: dates232.planningEnd,
      registrationStartDate: dates232.regStart,
      registrationEndDate: dates232.regEnd,
      reviewDeadline: dates232.reviewDeadline,
      verificationDate: dates232.verificationDate,
      phase1Deadline: dates232.phase1Deadline,
      phase2Deadline: dates232.phase2Deadline,
      maxApplicationsPerStudent: 3,
      isCurrent: false,
    },
  });

  // HK233 - 12 months ago (2023 Summer)
  const dates233 = createPeriodDates(12);
  const period233 = await prisma.period.upsert({
    where: { code: 'HK233' },
    update: {},
    create: {
      code: 'HK233',
      name: 'Học kỳ hè năm 2023',
      academicYear: '2022-2023',
      status: PeriodStatus.EXECUTION,
      planningStartDate: dates233.planningStart,
      planningEndDate: dates233.planningEnd,
      registrationStartDate: dates233.regStart,
      registrationEndDate: dates233.regEnd,
      reviewDeadline: dates233.reviewDeadline,
      verificationDate: dates233.verificationDate,
      phase1Deadline: dates233.phase1Deadline,
      phase2Deadline: dates233.phase2Deadline,
      maxApplicationsPerStudent: 3,
      isCurrent: false,
    },
  });

  // HK241 - 10 months ago (2024 Sem 1)
  const dates241 = createPeriodDates(10);
  const period241 = await prisma.period.upsert({
    where: { code: 'HK241' },
    update: {},
    create: {
      code: 'HK241',
      name: 'Học kỳ 1 năm 2024',
      academicYear: '2023-2024',
      status: PeriodStatus.EXECUTION,
      planningStartDate: dates241.planningStart,
      planningEndDate: dates241.planningEnd,
      registrationStartDate: dates241.regStart,
      registrationEndDate: dates241.regEnd,
      reviewDeadline: dates241.reviewDeadline,
      verificationDate: dates241.verificationDate,
      phase1Deadline: dates241.phase1Deadline,
      phase2Deadline: dates241.phase2Deadline,
      maxApplicationsPerStudent: 3,
      isCurrent: false,
    },
  });

  // HK242 - 6 months ago (2024 Sem 2)
  const dates242 = createPeriodDates(6);
  const period242 = await prisma.period.upsert({
    where: { code: 'HK242' },
    update: {},
    create: {
      code: 'HK242',
      name: 'Học kỳ 2 năm 2024',
      academicYear: '2023-2024',
      status: PeriodStatus.EXECUTION,
      planningStartDate: dates242.planningStart,
      planningEndDate: dates242.planningEnd,
      registrationStartDate: dates242.regStart,
      registrationEndDate: dates242.regEnd,
      reviewDeadline: dates242.reviewDeadline,
      verificationDate: dates242.verificationDate,
      phase1Deadline: dates242.phase1Deadline,
      phase2Deadline: dates242.phase2Deadline,
      maxApplicationsPerStudent: 3,
      isCurrent: false,
    },
  });

  // HK243 - 3 months ago (2024 Summer)
  const dates243 = createPeriodDates(3);
  const period243 = await prisma.period.upsert({
    where: { code: 'HK243' },
    update: {},
    create: {
      code: 'HK243',
      name: 'Học kỳ hè năm 2024',
      academicYear: '2023-2024',
      status: PeriodStatus.EXECUTION,
      planningStartDate: dates243.planningStart,
      planningEndDate: dates243.planningEnd,
      registrationStartDate: dates243.regStart,
      registrationEndDate: dates243.regEnd,
      reviewDeadline: dates243.reviewDeadline,
      verificationDate: dates243.verificationDate,
      phase1Deadline: dates243.phase1Deadline,
      phase2Deadline: dates243.phase2Deadline,
      maxApplicationsPerStudent: 3,
      isCurrent: false,
    },
  });

  // ========== RECENT PERIODS ==========

  // HK251 - Just finished (started 5 months ago, now in EXECUTION)
  const hk251_planningStart = new Date(now);
  hk251_planningStart.setMonth(now.getMonth() - 5);
  hk251_planningStart.setDate(1);

  const hk251_planningEnd = new Date(hk251_planningStart);
  hk251_planningEnd.setMonth(hk251_planningStart.getMonth() + 1);
  hk251_planningEnd.setDate(0);

  const hk251_regStart = new Date(hk251_planningEnd);
  hk251_regStart.setDate(hk251_regStart.getDate() + 1);

  const hk251_regEnd = new Date(hk251_regStart);
  hk251_regEnd.setDate(hk251_regStart.getDate() + 14);

  const hk251_reviewDeadline = new Date(hk251_regEnd);
  hk251_reviewDeadline.setDate(hk251_regEnd.getDate() + 7);

  const hk251_verificationDate = new Date(hk251_reviewDeadline);
  hk251_verificationDate.setDate(hk251_reviewDeadline.getDate() + 8);

  const hk251_phase1Deadline = new Date(hk251_verificationDate);
  hk251_phase1Deadline.setMonth(hk251_verificationDate.getMonth() + 2);

  const hk251_phase2Deadline = new Date(hk251_phase1Deadline);
  hk251_phase2Deadline.setMonth(hk251_phase1Deadline.getMonth() + 1);
  hk251_phase2Deadline.setDate(hk251_phase2Deadline.getDate() + 15);

  const period251 = await prisma.period.upsert({
    where: { code: 'HK251' },
    update: {},
    create: {
      code: 'HK251',
      name: 'Học kỳ 1 năm 2025',
      academicYear: '2024-2025',
      status: PeriodStatus.EXECUTION,
      planningStartDate: hk251_planningStart,
      planningEndDate: hk251_planningEnd,
      registrationStartDate: hk251_regStart,
      registrationEndDate: hk251_regEnd,
      reviewDeadline: hk251_reviewDeadline,
      verificationDate: hk251_verificationDate,
      phase1Deadline: hk251_phase1Deadline,
      phase2Deadline: hk251_phase2Deadline,
      maxApplicationsPerStudent: 3,
      isCurrent: false,
    },
  });

  // HK252 - Current active semester (REGISTRATION open)
  const hk252_planningStart = new Date(now);
  hk252_planningStart.setDate(now.getDate() - 14); // Started 14 days ago

  const hk252_planningEnd = new Date(now);
  hk252_planningEnd.setDate(now.getDate() - 8); // Ended 8 days ago

  const hk252_regStart = new Date(now);
  hk252_regStart.setDate(now.getDate() - 7); // Started 7 days ago

  const hk252_regEnd = new Date(now);
  hk252_regEnd.setDate(now.getDate() + 7); // Ends in 7 days

  const hk252_reviewDeadline = new Date(now);
  hk252_reviewDeadline.setDate(now.getDate() + 14); // In 14 days

  const hk252_verificationDate = new Date(now);
  hk252_verificationDate.setDate(now.getDate() + 21); // In 21 days

  const hk252_phase1Deadline = new Date(now);
  hk252_phase1Deadline.setDate(now.getDate() + 60); // In 2 months

  const hk252_phase2Deadline = new Date(now);
  hk252_phase2Deadline.setDate(now.getDate() + 120); // In 4 months

  const period252 = await prisma.period.upsert({
    where: { code: 'HK252' },
    update: {
      status: PeriodStatus.REGISTRATION,
      registrationStartDate: hk252_regStart,
      registrationEndDate: hk252_regEnd,
      isCurrent: true,
    },
    create: {
      code: 'HK252',
      name: 'Học kỳ 2 năm 2025',
      academicYear: '2024-2025',
      status: PeriodStatus.REGISTRATION,
      planningStartDate: hk252_planningStart,
      planningEndDate: hk252_planningEnd,
      registrationStartDate: hk252_regStart,
      registrationEndDate: hk252_regEnd,
      reviewDeadline: hk252_reviewDeadline,
      verificationDate: hk252_verificationDate,
      phase1Deadline: hk252_phase1Deadline,
      phase2Deadline: hk252_phase2Deadline,
      maxApplicationsPerStudent: 3,
      isCurrent: true,
    },
  });

  // HK253 - Summer semester (PLANNING)
  const hk253_planningStart = new Date(now);
  hk253_planningStart.setDate(now.getDate() + 14);

  const hk253_planningEnd = new Date(hk253_planningStart);
  hk253_planningEnd.setMonth(hk253_planningStart.getMonth() + 1);
  hk253_planningEnd.setDate(0);

  const hk253_regStart = new Date(hk253_planningEnd);
  hk253_regStart.setDate(hk253_regStart.getDate() + 15);

  const hk253_regEnd = new Date(hk253_regStart);
  hk253_regEnd.setDate(hk253_regStart.getDate() + 10); // Shorter for summer

  const period253 = await prisma.period.upsert({
    where: { code: 'HK253' },
    update: {},
    create: {
      code: 'HK253',
      name: 'Học kỳ hè năm 2025',
      academicYear: '2024-2025',
      status: PeriodStatus.PLANNING,
      planningStartDate: hk253_planningStart,
      planningEndDate: hk253_planningEnd,
      registrationStartDate: hk253_regStart,
      registrationEndDate: hk253_regEnd,
      maxApplicationsPerStudent: 3,
      isCurrent: false,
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
    where: { code: 'HK261' },
    update: {},
    create: {
      code: 'HK261',
      name: 'Học kỳ 1 năm 2026',
      academicYear: '2025-2026',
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
    '[SEED] Created 11 periods (6 historical EXECUTION, 1 current REGISTRATION, 4 future PLANNING)',
  );

  // ============ TOPIC TEMPLATES ============
  console.log('[SEED] Creating topic templates...');

  const template1 = await prisma.topicTemplate.upsert({
    where: { id: 'template-ml-research' },
    update: {},
    create: {
      id: 'template-ml-research',
      titleVn:
        'Nghiên cứu và ứng dụng Machine Learning trong phân tích dữ liệu',
      titleEn: 'Machine Learning Research and Application in Data Analysis',
      description:
        'Nghiên cứu các thuật toán Machine Learning tiên tiến và ứng dụng vào bài toán phân tích dữ liệu thực tế. Sinh viên sẽ được hướng dẫn từ lý thuyết đến thực hành với các bộ dữ liệu thực tế.',
      topicType: TopicType.LVTN,
      phase1Requirements:
        '- Báo cáo tổng quan về các thuật toán ML\n- Phân tích và lựa chọn bộ dữ liệu\n- Thiết kế giải pháp đề xuất',
      phase2Requirements:
        '- Triển khai mô hình ML\n- Đánh giá và so sánh kết quả\n- Báo cáo hoàn chỉnh và trình bày',
      prerequisites: 'Hoàn thành môn Machine Learning, có kiến thức Python',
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
      programTypes: ['CQ', 'CN'],
      defaultMaxStudents: 2,
      instructorId: instructor1.id,
    },
  });

  const template2 = await prisma.topicTemplate.upsert({
    where: { id: 'template-web-system' },
    update: {},
    create: {
      id: 'template-web-system',
      titleVn: 'Xây dựng hệ thống web quản lý doanh nghiệp',
      titleEn: 'Enterprise Web Management System Development',
      description:
        'Thiết kế và phát triển hệ thống web quản lý doanh nghiệp với các tính năng: quản lý nhân sự, quản lý dự án, báo cáo thống kê. Sử dụng công nghệ React/NestJS/PostgreSQL.',
      topicType: TopicType.DATN,
      phase1Requirements:
        '- Phân tích yêu cầu hệ thống\n- Thiết kế database schema\n- Wireframe giao diện người dùng',
      phase2Requirements:
        '- Triển khai đầy đủ chức năng\n- Testing và fix bugs\n- Deploy và documentation',
      prerequisites: 'Hoàn thành môn Web Development, Database',
      references: [
        { text: 'NestJS Documentation', url: 'https://docs.nestjs.com' },
        { text: 'React Documentation', url: 'https://react.dev' },
      ],
      programTypes: ['CQ', 'CN', 'B2'],
      defaultMaxStudents: 3,
      instructorId: instructor1.id,
    },
  });

  const template3 = await prisma.topicTemplate.upsert({
    where: { id: 'template-iot-system' },
    update: {},
    create: {
      id: 'template-iot-system',
      titleVn: 'Hệ thống IoT giám sát môi trường thông minh',
      titleEn: 'Smart Environmental Monitoring IoT System',
      description:
        'Thiết kế và triển khai hệ thống IoT để giám sát các thông số môi trường như nhiệt độ, độ ẩm, chất lượng không khí. Sử dụng ESP32, MQTT, và dashboard realtime.',
      topicType: TopicType.DACN,
      phase1Requirements:
        '- Thiết kế kiến trúc hệ thống\n- Lựa chọn cảm biến và thiết bị\n- Prototype ban đầu',
      phase2Requirements:
        '- Lắp đặt hệ thống hoàn chỉnh\n- Phát triển dashboard giám sát\n- Testing và calibration',
      prerequisites: 'Hoàn thành môn IoT, Embedded Systems',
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
      programTypes: ['CQ', 'CN'],
      defaultMaxStudents: 2,
      instructorId: instructor1.id,
    },
  });

  const template4 = await prisma.topicTemplate.upsert({
    where: { id: 'template-mobile-app' },
    update: {},
    create: {
      id: 'template-mobile-app',
      titleVn: 'Phát triển ứng dụng di động đa nền tảng',
      titleEn: 'Cross-Platform Mobile Application Development',
      description:
        'Xây dựng ứng dụng di động chạy trên cả iOS và Android sử dụng React Native hoặc Flutter. Tích hợp backend API và các tính năng như push notification, authentication.',
      topicType: TopicType.DCLV,
      phase1Requirements:
        '- Phân tích yêu cầu và thiết kế UI/UX\n- Thiết kế API backend\n- Setup development environment',
      phase2Requirements:
        '- Phát triển app hoàn chỉnh\n- Testing trên devices thật\n- Publish lên store (nếu có)',
      prerequisites:
        'Hoàn thành môn Mobile Development, có kiến thức React/Flutter',
      references: [
        {
          text: 'React Native Documentation',
          url: 'https://reactnative.dev/docs/getting-started',
        },
        { text: 'Flutter Documentation', url: 'https://docs.flutter.dev' },
      ],
      programTypes: ['CQ', 'CN', 'B2'],
      defaultMaxStudents: 2,
      instructorId: instructor1.id,
    },
  });

  const template5 = await prisma.topicTemplate.upsert({
    where: { id: 'template-ai-healthcare' },
    update: {},
    create: {
      id: 'template-ai-healthcare',
      titleVn: 'Ứng dụng AI trong chẩn đoán y tế',
      titleEn: 'AI Application in Medical Diagnosis',
      description:
        'Nghiên cứu và phát triển hệ thống AI hỗ trợ chẩn đoán bệnh từ hình ảnh y tế (X-ray, CT scan). Sử dụng deep learning và computer vision.',
      topicType: TopicType.LVTN,
      phase1Requirements:
        '- Nghiên cứu các mô hình deep learning cho medical imaging\n- Thu thập và xử lý dataset\n- Thiết kế kiến trúc mô hình',
      phase2Requirements:
        '- Training và fine-tuning model\n- Đánh giá hiệu suất\n- Xây dựng demo application',
      prerequisites: 'Hoàn thành môn Deep Learning, Computer Vision',
      references: [
        {
          text: 'PyTorch Medical Imaging',
          url: 'https://pytorch.org/vision/stable/index.html',
        },
      ],
      programTypes: ['CQ'],
      defaultMaxStudents: 1,
      instructorId: instructor2.id,
    },
  });

  console.log('[SEED] Created 5 topic templates');

  // ============ TOPICS ============
  console.log('[SEED] Creating topics...');

  // Topic derived from template 1 (ML Research) - Available for ITCSIU22999 to register via OAuth
  const topic1 = await prisma.topic.upsert({
    where: { topicCode: 'HK252-LVTN-001' },
    update: {},
    create: {
      topicCode: 'HK252-LVTN-001',
      semester: 'HK252',
      periodRef: { connect: { id: period252.id } },
      template: { connect: { id: template1.id } },
      topicType: TopicType.LVTN,
      titleVn:
        'Nghiên cứu và ứng dụng Machine Learning trong phân tích dữ liệu',
      titleEn: 'Machine Learning Research and Application in Data Analysis',
      description: template1.description,
      phase1Requirements: template1.phase1Requirements,
      phase2Requirements: template1.phase2Requirements,
      prerequisites: template1.prerequisites,
      references: template1.references as any,
      maxStudents: 2,
      currentStudents: 0,
      programTypes: ['CQ', 'CN'],
      status: TopicStatus.ACTIVE,
      instructor: { connect: { id: instructor1.id } },
    },
  });

  const topic2 = await prisma.topic.upsert({
    where: { topicCode: 'HK252-DATN-001' },
    update: {},
    create: {
      topicCode: 'HK252-DATN-001',
      semester: 'HK252',
      periodRef: { connect: { id: period252.id } },
      template: { connect: { id: template2.id } },
      topicType: TopicType.DATN,
      titleVn: 'Xây dựng hệ thống web quản lý doanh nghiệp',
      titleEn: 'Enterprise Web Management System Development',
      description: template2.description,
      phase1Requirements: template2.phase1Requirements,
      phase2Requirements: template2.phase2Requirements,
      prerequisites: template2.prerequisites,
      references: template2.references as any,
      maxStudents: 3,
      currentStudents: 1, // Student4 accepted
      programTypes: ['CQ', 'CN', 'B2'],
      status: TopicStatus.ACTIVE,
      instructor: { connect: { id: instructor1.id } },
    },
  });

  const topic3 = await prisma.topic.upsert({
    where: { topicCode: 'HK252-DACN-001' },
    update: {},
    create: {
      topicCode: 'HK252-DACN-001',
      semester: 'HK252',
      periodRef: { connect: { id: period252.id } },
      template: { connect: { id: template3.id } },
      topicType: TopicType.DACN,
      titleVn: 'Hệ thống IoT giám sát môi trường thông minh',
      titleEn: 'Smart Environmental Monitoring IoT System',
      description: template3.description,
      phase1Requirements: template3.phase1Requirements,
      phase2Requirements: template3.phase2Requirements,
      prerequisites: template3.prerequisites,
      references: template3.references as any,
      maxStudents: 2,
      currentStudents: 0,
      programTypes: ['CQ', 'CN'],
      status: TopicStatus.ACTIVE,
      instructor: { connect: { id: instructor1.id } },
    },
  });

  const topic4 = await prisma.topic.upsert({
    where: { topicCode: 'HK252-DCLV-001' },
    update: {},
    create: {
      topicCode: 'HK252-DCLV-001',
      semester: 'HK252',
      periodRef: { connect: { id: period252.id } },
      template: { connect: { id: template4.id } },
      topicType: TopicType.DCLV,
      titleVn: 'Phát triển ứng dụng di động đa nền tảng',
      titleEn: 'Cross-Platform Mobile Application Development',
      description: template4.description,
      phase1Requirements: template4.phase1Requirements,
      phase2Requirements: template4.phase2Requirements,
      prerequisites: template4.prerequisites,
      references: template4.references as any,
      maxStudents: 2,
      currentStudents: 0,
      programTypes: ['CQ', 'CN', 'B2'],
      status: TopicStatus.ACTIVE,
      instructor: { connect: { id: instructor1.id } },
    },
  });

  const topic5 = await prisma.topic.upsert({
    where: { topicCode: 'HK252-LVTN-002' },
    update: {},
    create: {
      topicCode: 'HK252-LVTN-002',
      semester: 'HK252',
      periodRef: { connect: { id: period252.id } },
      template: { connect: { id: template5.id } },
      topicType: TopicType.LVTN,
      titleVn: 'Ứng dụng AI trong chẩn đoán y tế',
      titleEn: 'AI Application in Medical Diagnosis',
      description: template5.description,
      phase1Requirements: template5.phase1Requirements,
      phase2Requirements: template5.phase2Requirements,
      prerequisites: template5.prerequisites,
      references: template5.references as any,
      maxStudents: 1,
      currentStudents: 0,
      programTypes: ['CQ'],
      status: TopicStatus.ACTIVE,
      instructor: { connect: { id: instructor2.id } },
    },
  });

  const topic251_1 = await prisma.topic.upsert({
    where: { topicCode: 'HK251-LVTN-001' },
    update: {},
    create: {
      topicCode: 'HK251-LVTN-001',
      semester: 'HK251',
      periodRef: { connect: { id: period251.id } },
      topicType: TopicType.LVTN,
      titleVn: 'Hệ thống quản lý đăng ký đề tài luận văn',
      titleEn: 'Thesis Registration Management System',
      description:
        'Xây dựng hệ thống web quản lý đăng ký đề tài luận văn tốt nghiệp.',
      maxStudents: 2,
      currentStudents: 1,
      programTypes: ['CQ', 'CN'],
      status: TopicStatus.FULL,
      instructor: { connect: { id: instructor1.id } },
    },
  });

  console.log('[SEED] Created 6 topics');

  // ============ REGISTRATIONS ============
  console.log('[SEED] Creating registrations...');

  // Note: ITCSIU22999 (VO GIA AN) will register via Microsoft OAuth - not seeded here

  // Registration Summary:
  // - Student2 (ITITIU20002): HK251 topic (VERIFIED) - Has completed thesis
  // - Student3 (ITITIU21003): HK252 topic3 (PENDING), HK252 topic5 (DENIED)
  // - Student4 (ITITIU21004): HK252 topic2 (ACCEPTED)

  // Student4 applies to topic2 (HK252) and gets accepted
  const reg2 = await prisma.registration.upsert({
    where: {
      studentId_topicId: { studentId: student4.id, topicId: topic2.id },
    },
    update: {},
    create: {
      studentId: student4.id,
      topicId: topic2.id,
      status: RegistrationStatus.INSTRUCTOR_ACCEPTED,
      motivationLetter:
        'Tôi có kinh nghiệm với React và muốn phát triển thêm kỹ năng backend.',
      instructorComment: 'Sinh viên có portfolio tốt, chấp nhận.',
      reviewedBy: instructor1.id,
      reviewedAt: new Date(),
    },
  });

  const reg3 = await prisma.registration.upsert({
    where: {
      studentId_topicId: { studentId: student3.id, topicId: topic3.id },
    },
    update: {},
    create: {
      studentId: student3.id,
      topicId: topic3.id,
      status: RegistrationStatus.PENDING_INSTRUCTOR_REVIEW,
      motivationLetter: 'Tôi quan tâm đến IoT và muốn áp dụng vào thực tế.',
    },
  });

  // Student3 applies to topic5 (HK252) but gets denied
  const reg4 = await prisma.registration.upsert({
    where: {
      studentId_topicId: { studentId: student3.id, topicId: topic5.id },
    },
    update: {},
    create: {
      studentId: student3.id,
      topicId: topic5.id,
      status: RegistrationStatus.INSTRUCTOR_DENIED,
      motivationLetter: 'Tôi muốn làm đề tài về AI.',
      instructorComment:
        'Sinh viên chưa hoàn thành môn Deep Learning, prerequisite bắt buộc.',
      reviewedBy: instructor2.id,
      reviewedAt: new Date(),
    },
  });

  const reg5 = await prisma.registration.upsert({
    where: {
      studentId_topicId: { studentId: student2.id, topicId: topic251_1.id },
    },
    update: {},
    create: {
      studentId: student2.id,
      topicId: topic251_1.id,
      status: RegistrationStatus.VERIFIED,
      instructorComment: 'Chấp nhận',
      reviewedBy: instructor1.id,
      reviewedAt: new Date('2024-09-10'),
      verifiedBy: admin.id,
      verifiedAt: new Date('2024-09-20'),
    },
  });

  console.log('[SEED] Created 4 registrations');

  // ============ THESES ============
  console.log('[SEED] Creating theses...');

  // Note: ITCSIU22999 (VO GIA AN) will create thesis after OAuth registration

  const thesis2 = await prisma.thesis.upsert({
    where: { registrationId: reg5.id },
    update: {},
    create: {
      registrationId: reg5.id,
      status: ThesisStatus.COMPLETED,
      phase1SubmittedAt: new Date('2024-11-10'),
      phase2SubmittedAt: new Date('2024-12-20'),
      completedAt: new Date('2024-12-28'),
    },
  });

  console.log('[SEED] Created 1 thesis');

  // ============ THESIS SUBMISSIONS ============
  console.log('[SEED] Creating thesis submissions...');

  // Submission for thesis 2 (completed thesis)
  await prisma.thesisSubmission.upsert({
    where: { id: 'submission-thesis2-phase1-report' },
    update: {},
    create: {
      id: 'submission-thesis2-phase1-report',
      thesisId: thesis2.id,
      type: SubmissionType.REPORT,
      phase: 1,
      fileName: 'BaoCao_GiaiDoan1.pdf',
      filePath: '/uploads/thesis/baocao-gd1.pdf',
      fileSize: 2500000,
      mimeType: 'application/pdf',
      description:
        'Báo cáo giai đoạn 1 - Phân tích yêu cầu và thiết kế hệ thống',
      submittedAt: new Date('2024-11-10'),
    },
  });

  await prisma.thesisSubmission.upsert({
    where: { id: 'submission-thesis2-phase1-repo' },
    update: {},
    create: {
      id: 'submission-thesis2-phase1-repo',
      thesisId: thesis2.id,
      type: SubmissionType.REPOSITORY,
      phase: 1,
      repositoryUrl: 'https://github.com/student2/thesis-management-system',
      repositoryName: 'Thesis Management System',
      description: 'Source code của hệ thống',
      submittedAt: new Date('2024-11-12'),
    },
  });

  await prisma.thesisSubmission.upsert({
    where: { id: 'submission-thesis2-phase2-report' },
    update: {},
    create: {
      id: 'submission-thesis2-phase2-report',
      thesisId: thesis2.id,
      type: SubmissionType.REPORT,
      phase: 2,
      fileName: 'BaoCao_CuoiKy.pdf',
      filePath: '/uploads/thesis/baocao-final.pdf',
      fileSize: 5000000,
      mimeType: 'application/pdf',
      description: 'Báo cáo cuối kỳ hoàn chỉnh',
      submittedAt: new Date('2024-12-20'),
    },
  });

  console.log('[SEED] Created 3 thesis submissions');

  // ============ BATCH CREDIT REQUIREMENTS ============
  console.log('[SEED] Creating batch credit requirements...');

  const batchRequirements = [
    // 2018 Batch
    {
      batchYear: 2018,
      major: 'ITITIT',
      program: '*',
      totalRequiredCredits: 120,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2018',
    },
    {
      batchYear: 2018,
      major: 'ITITDS',
      program: '*',
      totalRequiredCredits: 113,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2018',
    },

    // 2019 Batch
    {
      batchYear: 2019,
      major: 'ITITCS',
      program: '*',
      totalRequiredCredits: 126,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2019',
    },
    {
      batchYear: 2019,
      major: 'ITICE',
      program: '*',
      totalRequiredCredits: 125,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2019',
    },
    {
      batchYear: 2019,
      major: 'ITITDS',
      program: '*',
      totalRequiredCredits: 114,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2019',
    },

    // 2021 Batch
    {
      batchYear: 2021,
      major: 'ITINE',
      program: '*',
      totalRequiredCredits: 126,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2021',
    },
    {
      batchYear: 2021,
      major: 'ITICE',
      program: '*',
      totalRequiredCredits: 125,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2021',
    },
    {
      batchYear: 2021,
      major: 'ITITCS',
      program: '*',
      totalRequiredCredits: 120,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2021',
    },
    {
      batchYear: 2021,
      major: 'ITITDS',
      program: '*',
      totalRequiredCredits: 110,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      curriculumVersion: 'Curriculum 2021',
    },
  ];

  for (const requirement of batchRequirements) {
    await prisma.batchCreditRequirement.upsert({
      where: {
        batchYear_major_program: {
          batchYear: requirement.batchYear,
          major: requirement.major,
          program: requirement.program,
        },
      },
      update: {},
      create: {
        ...requirement,
        createdBy: admin.userId,
      },
    });
  }

  console.log(`[SEED] Created ${batchRequirements.length} batch credit requirements`);

  console.log('[SEED] Database seeded successfully');
  console.log('[SEED] Test accounts:');
  console.log('  - Admin: admin@cse.hcmiu.edu.vn (admin123)');
  console.log('  - Instructor: instructor1@cse.hcmiu.edu.vn (instructor123)');
  console.log('  - Instructor: instructor2@cse.hcmiu.edu.vn (instructor123)');
  console.log('  - Student: student2@student.hcmiu.edu.vn (student123)');
  console.log('  - Student: student3@student.hcmiu.edu.vn (student123)');
  console.log('  - Student: student4@student.hcmiu.edu.vn (student123)');
  console.log('');
  console.log('[SEED] Periods breakdown:');
  console.log('  - 6 historical EXECUTION periods (HK231-HK243)');
  console.log('  - 1 recent EXECUTION period (HK251) with completed thesis');
  console.log('  - 1 current REGISTRATION period (HK252)');
  console.log('  - 2 future PLANNING periods (HK253, HK261)');
}

main()
  .catch((e) => {
    console.error('[SEED] Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
