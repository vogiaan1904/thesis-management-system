// prisma/seed.ts
import {
  PrismaClient,
  UserRole,
  TopicType,
  TopicStatus,
  SemesterStatus,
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
    where: { email: 'admin@university.edu.vn' },
    update: {},
    create: {
      userId: 'ADMIN001',
      fullName: 'Nguyen Thi Admin',
      email: 'admin@university.edu.vn',
      password: adminPassword,
      role: UserRole.ADMIN,
      department: 'IT Administration',
      authProvider: 'local',
    },
  });

  // Department
  const deptPassword = await bcrypt.hash('dept123', SALT_ROUNDS);
  const dept = await prisma.user.upsert({
    where: { email: 'department@university.edu.vn' },
    update: {},
    create: {
      userId: 'DEPT001',
      fullName: 'Tran Van Department',
      email: 'department@university.edu.vn',
      password: deptPassword,
      role: UserRole.DEPARTMENT,
      department: 'Computer Science',
      authProvider: 'local',
    },
  });

  // Instructors
  const instructor1Password = await bcrypt.hash('instructor123', SALT_ROUNDS);
  const instructor1 = await prisma.user.upsert({
    where: { email: 'instructor1@university.edu.vn' },
    update: {},
    create: {
      userId: 'INST001',
      fullName: 'TS. Nguyen Van A',
      email: 'instructor1@university.edu.vn',
      password: instructor1Password,
      role: UserRole.INSTRUCTOR,
      department: 'Computer Science',
      authProvider: 'local',
    },
  });

  const instructor2Password = await bcrypt.hash('instructor123', SALT_ROUNDS);
  const instructor2 = await prisma.user.upsert({
    where: { email: 'instructor2@university.edu.vn' },
    update: {},
    create: {
      userId: 'INST002',
      fullName: 'PGS. Tran Thi B',
      email: 'instructor2@university.edu.vn',
      password: instructor2Password,
      role: UserRole.INSTRUCTOR,
      department: 'Computer Science',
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
      department: 'Computer Science',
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
      department: 'Computer Science',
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
      department: 'Computer Science',
      major: 'Computer Science',
      program: 'CN',
      authProvider: 'local',
    },
  });

  console.log(
    '[SEED] Created 7 users (1 Admin, 1 Dept, 2 Instructors, 3 Students)',
  );

  // ============ SEMESTERS ============
  console.log('[SEED] Creating semesters...');

  // Past semester (EXECUTION)
  const semester251 = await prisma.semester.upsert({
    where: { code: 'HK251' },
    update: {},
    create: {
      code: 'HK251',
      name: 'Học kỳ 1 năm 2025',
      academicYear: '2024-2025',
      status: SemesterStatus.EXECUTION,
      planningStartDate: new Date('2024-08-01'),
      planningEndDate: new Date('2024-08-31'),
      registrationStartDate: new Date('2024-09-01'),
      registrationEndDate: new Date('2024-09-15'),
      reviewDeadline: new Date('2024-09-22'),
      verificationDate: new Date('2024-09-30'),
      phase1Deadline: new Date('2024-11-15'),
      phase2Deadline: new Date('2024-12-31'),
      maxApplicationsPerStudent: 3,
      isActive: false,
    },
  });

  // Current active semester (REGISTRATION open)
  const now = new Date();
  const registrationStart = new Date(now);
  registrationStart.setDate(now.getDate() - 7); // Started 7 days ago
  const registrationEnd = new Date(now);
  registrationEnd.setDate(now.getDate() + 7); // Ends in 7 days

  const semester252 = await prisma.semester.upsert({
    where: { code: 'HK252' },
    update: {
      status: SemesterStatus.REGISTRATION,
      registrationStartDate: registrationStart,
      registrationEndDate: registrationEnd,
      isActive: true,
    },
    create: {
      code: 'HK252',
      name: 'Học kỳ 2 năm 2025',
      academicYear: '2024-2025',
      status: SemesterStatus.REGISTRATION,
      planningStartDate: new Date('2025-01-01'),
      planningEndDate: new Date('2025-01-15'),
      registrationStartDate: registrationStart,
      registrationEndDate: registrationEnd,
      reviewDeadline: new Date('2025-02-28'),
      verificationDate: new Date('2025-03-15'),
      phase1Deadline: new Date('2025-05-01'),
      phase2Deadline: new Date('2025-06-30'),
      maxApplicationsPerStudent: 3,
      isActive: true,
    },
  });

  // Future semester (PLANNING)
  const semester261 = await prisma.semester.upsert({
    where: { code: 'HK261' },
    update: {},
    create: {
      code: 'HK261',
      name: 'Học kỳ 1 năm 2026',
      academicYear: '2025-2026',
      status: SemesterStatus.PLANNING,
      planningStartDate: new Date('2025-07-01'),
      planningEndDate: new Date('2025-07-31'),
      registrationStartDate: new Date('2025-08-15'),
      registrationEndDate: new Date('2025-08-31'),
      maxApplicationsPerStudent: 3,
      isActive: false,
    },
  });

  console.log('[SEED] Created 3 semesters');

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
      department: 'Computer Science',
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
      department: 'Computer Science',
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
      department: 'Computer Science',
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
      department: 'Computer Science',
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
      department: 'Computer Science',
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
      semesterId: semester252.id,
      templateId: template1.id,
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
      department: 'Computer Science',
      instructorId: instructor1.id,
    },
  });

  const topic2 = await prisma.topic.upsert({
    where: { topicCode: 'HK252-DATN-001' },
    update: {},
    create: {
      topicCode: 'HK252-DATN-001',
      semester: 'HK252',
      semesterId: semester252.id,
      templateId: template2.id,
      topicType: TopicType.DATN,
      titleVn: 'Xây dựng hệ thống web quản lý doanh nghiệp',
      titleEn: 'Enterprise Web Management System Development',
      description: template2.description,
      phase1Requirements: template2.phase1Requirements,
      phase2Requirements: template2.phase2Requirements,
      prerequisites: template2.prerequisites,
      references: template2.references as any,
      maxStudents: 3,
      currentStudents: 0,
      programTypes: ['CQ', 'CN', 'B2'],
      status: TopicStatus.ACTIVE,
      department: 'Computer Science',
      instructorId: instructor1.id,
    },
  });

  const topic3 = await prisma.topic.upsert({
    where: { topicCode: 'HK252-DACN-001' },
    update: {},
    create: {
      topicCode: 'HK252-DACN-001',
      semester: 'HK252',
      semesterId: semester252.id,
      templateId: template3.id,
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
      department: 'Computer Science',
      instructorId: instructor1.id,
    },
  });

  const topic4 = await prisma.topic.upsert({
    where: { topicCode: 'HK252-DCLV-001' },
    update: {},
    create: {
      topicCode: 'HK252-DCLV-001',
      semester: 'HK252',
      semesterId: semester252.id,
      templateId: template4.id,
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
      department: 'Computer Science',
      instructorId: instructor1.id,
    },
  });

  const topic5 = await prisma.topic.upsert({
    where: { topicCode: 'HK252-LVTN-002' },
    update: {},
    create: {
      topicCode: 'HK252-LVTN-002',
      semester: 'HK252',
      semesterId: semester252.id,
      templateId: template5.id,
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
      department: 'Computer Science',
      instructorId: instructor2.id,
    },
  });

  const topic251_1 = await prisma.topic.upsert({
    where: { topicCode: 'HK251-LVTN-001' },
    update: {},
    create: {
      topicCode: 'HK251-LVTN-001',
      semester: 'HK251',
      semesterId: semester251.id,
      topicType: TopicType.LVTN,
      titleVn: 'Hệ thống quản lý đăng ký đề tài luận văn',
      titleEn: 'Thesis Registration Management System',
      description:
        'Xây dựng hệ thống web quản lý đăng ký đề tài luận văn tốt nghiệp.',
      maxStudents: 2,
      currentStudents: 1,
      programTypes: ['CQ', 'CN'],
      status: TopicStatus.FULL,
      department: 'Computer Science',
      instructorId: instructor1.id,
    },
  });

  console.log('[SEED] Created 6 topics');

  // ============ REGISTRATIONS ============
  console.log('[SEED] Creating registrations...');

  // Note: ITCSIU22999 (VO GIA AN) will register via Microsoft OAuth - not seeded here

  const reg2 = await prisma.registration.upsert({
    where: {
      studentId_topicId: { studentId: student2.id, topicId: topic2.id },
    },
    update: {},
    create: {
      studentId: student2.id,
      topicId: topic2.id,
      status: RegistrationStatus.INSTRUCTOR_ACCEPTED,
      creditsClaimed: 115,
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
      creditsClaimed: 110,
      motivationLetter: 'Tôi quan tâm đến IoT và muốn áp dụng vào thực tế.',
    },
  });

  const reg4 = await prisma.registration.upsert({
    where: {
      studentId_topicId: { studentId: student4.id, topicId: topic5.id },
    },
    update: {},
    create: {
      studentId: student4.id,
      topicId: topic5.id,
      status: RegistrationStatus.INSTRUCTOR_DENIED,
      creditsClaimed: 100,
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
      creditsClaimed: 110,
      creditsVerified: 110,
      instructorComment: 'Chấp nhận',
      reviewedBy: instructor1.id,
      reviewedAt: new Date('2024-09-10'),
      verifiedBy: dept.id,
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
  console.log('[SEED] Database seeded successfully');
  console.log('[SEED] Test accounts:');
  console.log('  - Admin: admin@university.edu.vn (admin123)');
  console.log('  - Department: department@university.edu.vn (dept123)');
  console.log('  - Instructor: instructor1@university.edu.vn (instructor123)');
  console.log('  - Instructor: instructor2@university.edu.vn (instructor123)');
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
