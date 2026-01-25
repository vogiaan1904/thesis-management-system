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

  // HK12324 - 2 years ago (2023-2024 Sem 1)
  const dates231 = createPeriodDates(24);
  const period231 = await prisma.period.upsert({
    where: { code: 'HK12324' },
    update: {},
    create: {
      code: 'HK12324',
      name: 'Semester 1',
      academicYear: '2023-2024',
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

  // HK22324 - 18 months ago (2023-2024 Sem 2)
  const dates232 = createPeriodDates(18);
  const period232 = await prisma.period.upsert({
    where: { code: 'HK22324' },
    update: {},
    create: {
      code: 'HK22324',
      name: 'Semester 2',
      academicYear: '2023-2024',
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

  // HK12425 - 10 months ago (2024-2025 Sem 1)
  const dates241 = createPeriodDates(10);
  const period241 = await prisma.period.upsert({
    where: { code: 'HK12425' },
    update: {},
    create: {
      code: 'HK12425',
      name: 'Semester 1',
      academicYear: '2024-2025',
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
    where: { code: 'HK22425' },
    update: {},
    create: {
      code: 'HK22425',
      name: 'Semester 2',
      academicYear: '2024-2025',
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

  const hk12526_phase1Deadline = new Date(hk12526_verificationDate);
  hk12526_phase1Deadline.setMonth(hk12526_verificationDate.getMonth() + 2);

  const hk12526_phase2Deadline = new Date(hk12526_phase1Deadline);
  hk12526_phase2Deadline.setMonth(hk12526_phase1Deadline.getMonth() + 1);
  hk12526_phase2Deadline.setDate(hk12526_phase2Deadline.getDate() + 15);

  const period251 = await prisma.period.upsert({
    where: { code: 'HK12526' },
    update: {},
    create: {
      code: 'HK12526',
      name: 'Semester 1',
      academicYear: '2025-2026',
      status: PeriodStatus.EXECUTION,
      planningStartDate: hk12526_planningStart,
      planningEndDate: hk12526_planningEnd,
      registrationStartDate: hk12526_regStart,
      registrationEndDate: hk12526_regEnd,
      reviewDeadline: hk12526_reviewDeadline,
      verificationDate: hk12526_verificationDate,
      phase1Deadline: hk12526_phase1Deadline,
      phase2Deadline: hk12526_phase2Deadline,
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

  const HK22526_phase1Deadline = new Date(now);
  HK22526_phase1Deadline.setDate(now.getDate() + 60); // In 2 months

  const HK22526_phase2Deadline = new Date(now);
  HK22526_phase2Deadline.setDate(now.getDate() + 120); // In 4 months

  const period252 = await prisma.period.upsert({
    where: { code: 'HK22525' },
    update: {
      status: PeriodStatus.REGISTRATION,
      registrationStartDate: HK22526_regStart,
      registrationEndDate: HK22526_regEnd,
      isCurrent: true,
    },
    create: {
      code: 'HK22525',
      name: 'Semester 2',
      academicYear: '2025-2026',
      status: PeriodStatus.REGISTRATION,
      planningStartDate: HK22526_planningStart,
      planningEndDate: HK22526_planningEnd,
      registrationStartDate: HK22526_regStart,
      registrationEndDate: HK22526_regEnd,
      reviewDeadline: HK22526_reviewDeadline,
      verificationDate: HK22526_verificationDate,
      phase1Deadline: HK22526_phase1Deadline,
      phase2Deadline: HK22526_phase2Deadline,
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

  // Topic derived from template 1 (ML Research) - Available for ITCSIU22241 to register via OAuth
  const topic1 = await prisma.topic.upsert({
    where: { topicCode: 'HK22526-LVTN-001' },
    update: {},
    create: {
      topicCode: 'HK22526-LVTN-001',
      semester: 'HK22526',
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
    where: { topicCode: 'HK22526-DATN-001' },
    update: {},
    create: {
      topicCode: 'HK22526-DATN-001',
      semester: 'HK22526',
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
    where: { topicCode: 'HK22526-DACN-001' },
    update: {},
    create: {
      topicCode: 'HK22526-DACN-001',
      semester: 'HK22526',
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
    where: { topicCode: 'HK22526-DCLV-001' },
    update: {},
    create: {
      topicCode: 'HK22526-DCLV-001',
      semester: 'HK22526',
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
    where: { topicCode: 'HK22526-LVTN-002' },
    update: {},
    create: {
      topicCode: 'HK22526-LVTN-002',
      semester: 'HK22526',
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
    where: { topicCode: 'HK12526-LVTN-001' },
    update: {},
    create: {
      topicCode: 'HK12526-LVTN-001',
      semester: 'HK12526',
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

  // Note: ITCSIU22241 (VO GIA AN) will register via Microsoft OAuth - not seeded here

  // Registration Summary:
  // - Student2 (ITITIU20002): HK12526 topic (VERIFIED) - Has completed thesis
  // - Student3 (ITITIU21003): HK22526 topic3 (PENDING), HK22526 topic5 (DENIED)
  // - Student4 (ITITIU21004): HK22526 topic2 (ACCEPTED)

  // Student4 applies to topic2 (HK22526) and gets accepted
  const reg2 = await prisma.registration.upsert({
    where: {
      studentId_topicId: { studentId: student4.id, topicId: topic2.id },
    },
    update: {},
    create: {
      student: { connect: { id: student4.id } },
      topic: { connect: { id: topic2.id } },
      period: { connect: { id: period252.id } },
      registrationType: 'PRE_THESIS_APPLICATION',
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
      student: { connect: { id: student3.id } },
      topic: { connect: { id: topic3.id } },
      period: { connect: { id: period252.id } },
      registrationType: 'PRE_THESIS_APPLICATION',
      status: RegistrationStatus.PENDING_INSTRUCTOR_REVIEW,
      motivationLetter: 'Tôi quan tâm đến IoT và muốn áp dụng vào thực tế.',
    },
  });

  // Student3 applies to topic5 (HK22526) but gets denied
  const reg4 = await prisma.registration.upsert({
    where: {
      studentId_topicId: { studentId: student3.id, topicId: topic5.id },
    },
    update: {},
    create: {
      student: { connect: { id: student3.id } },
      topic: { connect: { id: topic5.id } },
      period: { connect: { id: period252.id } },
      registrationType: 'PRE_THESIS_APPLICATION',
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
      student: { connect: { id: student2.id } },
      topic: { connect: { id: topic251_1.id } },
      period: { connect: { id: period251.id } },
      registrationType: 'PRE_THESIS_APPLICATION',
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
  // Thesis is now linked directly to students, period, and instructor
  const thesis2 = await prisma.thesis.upsert({
    where: { id: 'thesis-student2-hk12526' },
    update: {},
    create: {
      id: 'thesis-student2-hk12526',
      period: { connect: { id: period251.id } },
      instructor: { connect: { id: instructor1.id } },
      student1: { connect: { id: student2.id } },
      // Denormalized fields for display
      student1UserId: student2.userId,
      student1Name: student2.fullName,
      thesisTitle: 'Hệ thống quản lý đăng ký đề tài luận văn',
      goals: 'Xây dựng hệ thống web quản lý đăng ký đề tài luận văn tốt nghiệp.',
      status: ThesisStatus.COMPLETED,
      phase1SubmittedAt: new Date('2024-11-10'),
      phase2SubmittedAt: new Date('2024-12-20'),
      completedAt: new Date('2024-12-28'),
    },
  });

  // Link the existing registration to this thesis
  await prisma.registration.update({
    where: { id: reg5.id },
    data: {
      thesis: { connect: { id: thesis2.id } },
      registrationType: 'THESIS_REGISTRATION',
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
      major: 'IT',
      totalRequiredCredits: 120,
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

    // 2019 Batch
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
      major: 'CE',
      totalRequiredCredits: 125,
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

    // 2021 Batch
    {
      batchYear: 2021,
      major: 'NE',
      totalRequiredCredits: 126,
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
    `[SEED] Created ${batchRequirements.length} batch credit requirements`,
  );

  console.log('[SEED] Database seeded successfully');
  console.log('[SEED] Test accounts:');
  console.log('  - Admin: admin@cse.hcmiu.edu.vn (admin123)');
  console.log('  - Instructor: instructor1@cse.hcmiu.edu.vn (instructor123)');
  console.log('  - Instructor: instructor2@cse.hcmiu.edu.vn (instructor123)');
  console.log('  - Student: student2@student.hcmiu.edu.vn (student123)');
  console.log('  - Student: student3@student.hcmiu.edu.vn (student123)');
  console.log('  - Student: student4@student.hcmiu.edu.vn (student123)');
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
