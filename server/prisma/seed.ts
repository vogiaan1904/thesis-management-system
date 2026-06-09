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

  const adminPassword = await bcrypt.hash('ttknuongAdmin123', SALT_ROUNDS);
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

  const instructorPassword = await bcrypt.hash('instructor123', SALT_ROUNDS);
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

  console.log('[SEED] Created 1 admin, 23 instructors, 1 demo student');

  // ============ PERIODS ============
  console.log('[SEED] Creating 4 periods...');

  // Period 1 (LAST): SEM1-2526 — Semester 1 2025-2026 — EXECUTION (late stage, submission deadline passed)
  const period1 = await prisma.period.upsert({
    where: { code: 'SEM1-2526' },
    update: {},
    create: {
      code: 'SEM1-2526',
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

  // Period 2 (CURRENT): SEM2-2526 — Semester 2 2025-2026 — EXECUTION (mid-semester)
  const period2 = await prisma.period.upsert({
    where: { code: 'SEM2-2526' },
    update: {
      status: PeriodStatus.VERIFICATION,
      isCurrent: true,
    },
    create: {
      code: 'SEM2-2526',
      name: 'Semester 2',
      semester: 2,
      academicYear: '2025-2026',
      status: PeriodStatus.VERIFICATION,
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

  // Period 3 (SUMMER): SEM3-2526 — Semester 3 2025-2026 — REGISTRATION
  const periodSummer = await prisma.period.upsert({
    where: { code: 'SEM3-2526' },
    update: {},
    create: {
      code: 'SEM3-2526',
      name: 'Semester 3',
      semester: 3,
      academicYear: '2025-2026',
      status: PeriodStatus.REGISTRATION,
      planningStartDate: new Date('2026-05-15'),
      planningEndDate: new Date('2026-06-01'),
      registrationStartDate: new Date('2026-06-02'),
      registrationEndDate: new Date('2026-06-20'),
      reviewDeadline: new Date('2026-07-28'),
      verificationDate: new Date('2026-08-03'),
      submissionDeadline: new Date('2026-10-15'),
      maxApplicationsPerStudent: 3,
      isCurrent: false,
      autoTransition: false,
    },
  });

  // Period 4 (NEXT): SEM1-2627 — Semester 1 2026-2027 — PLANNING
  await prisma.period.upsert({
    where: { code: 'SEM1-2627' },
    update: {},
    create: {
      code: 'SEM1-2627',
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

  console.log(
    '[SEED] Created 4 periods: SEM1-2526 (last, EXECUTION), SEM2-2526 (current, EXECUTION), SEM3-2526 (summer, REGISTRATION), SEM1-2627 (next, PLANNING)',
  );

  // ============ RESEARCH DOMAINS & DOMAIN GROUPS ============
  console.log(
    '[SEED] Creating research domains and domain groups (ACM CCS-based taxonomy)...',
  );

  // Domain taxonomy: ~25 groups, ~180 domains, cross-group memberships
  const DOMAIN_TAXONOMY: {
    group: string;
    description: string;
    domains: string[];
  }[] = [
    {
      group: 'Artificial Intelligence',
      description:
        'Core AI concepts including knowledge representation, reasoning, planning, and intelligent agents',
      domains: [
        'Artificial Intelligence',
        'Knowledge Representation',
        'Expert Systems',
        'Multi-Agent Systems',
        'Intelligent Agents',
        'Planning & Scheduling',
        'Reasoning Systems',
        'Fuzzy Logic',
        // Cross-group members from other groups:
        'Deep Learning',
        'Natural Language Processing',
        'Knowledge Graphs',
        'Explainable AI',
        'Reinforcement Learning',
        'Game Theory',
      ],
    },
    {
      group: 'Machine Learning',
      description: 'Statistical and neural approaches to learning from data',
      domains: [
        'Machine Learning',
        'Deep Learning',
        'Neural Networks',
        'Reinforcement Learning',
        'Transfer Learning',
        'Federated Learning',
        'Generative AI',
        'Large Language Models',
        'AutoML',
        'Supervised Learning',
        'Unsupervised Learning',
        'Ensemble Methods',
        // Cross-group:
        'Recommender Systems',
        'Anomaly Detection',
      ],
    },
    {
      group: 'Natural Language Processing',
      description:
        'Text and language understanding, generation, and processing',
      domains: [
        'Natural Language Processing',
        'Text Mining',
        'Sentiment Analysis',
        'Machine Translation',
        'Information Extraction',
        'Speech Recognition',
        'Question Answering',
        'Text Classification',
        'Conversational AI',
        'Named Entity Recognition',
        'Large Language Models',
      ],
    },
    {
      group: 'Computer Vision & Image Processing',
      description:
        'Visual data analysis, image understanding, and video processing',
      domains: [
        'Computer Vision',
        'Image Processing',
        'Object Detection',
        'Image Segmentation',
        'Video Analysis',
        'Face Recognition',
        'Optical Character Recognition',
        '3D Vision',
        'Medical Imaging',
        'Scene Understanding',
        'Image Classification',
      ],
    },
    {
      group: 'Data Science & Analytics',
      description:
        'Data analysis, mining, visualization, and statistical learning',
      domains: [
        'Data Science',
        'Data Analytics',
        'Data Mining',
        'Big Data',
        'Data Visualization',
        'Statistical Learning',
        'Predictive Analytics',
        'Time Series Analysis',
        'Anomaly Detection',
        'Feature Engineering',
        'Data Preprocessing',
        'Recommender Systems',
      ],
    },
    {
      group: 'Database & Information Systems',
      description:
        'Database design, management, and information system architectures',
      domains: [
        'Database Systems',
        'Relational Databases',
        'NoSQL Databases',
        'Graph Databases',
        'Data Warehousing',
        'Query Optimization',
        'Distributed Databases',
        'Data Modeling',
        'Data Integration',
        'In-Memory Databases',
      ],
    },
    {
      group: 'Information Retrieval & Web',
      description:
        'Search, retrieval, knowledge management, and web technologies',
      domains: [
        'Information Retrieval',
        'Search Engines',
        'Recommender Systems',
        'Knowledge Graphs',
        'Semantic Web',
        'Web Mining',
        'Collaborative Filtering',
        'Question Answering',
      ],
    },
    {
      group: 'Computer Networks',
      description:
        'Network protocols, architectures, wireless, and mobile networking',
      domains: [
        'Computer Networks',
        'Network Protocols',
        'Wireless Networks',
        'Mobile Networks',
        'Software-Defined Networking',
        'Network Performance',
        'Content Delivery Networks',
        'Network Monitoring',
        'Ad Hoc Networks',
        '5G Networks',
        'IoT Protocols',
      ],
    },
    {
      group: 'Distributed & Cloud Systems',
      description:
        'Cloud computing, distributed architectures, and scalable systems',
      domains: [
        'Distributed Systems',
        'Cloud Computing',
        'Microservices',
        'Edge Computing',
        'Serverless Computing',
        'Service-Oriented Architecture',
        'Peer-to-Peer Systems',
        'Fog Computing',
        'Containerization',
        'Load Balancing',
        'Virtualization',
      ],
    },
    {
      group: 'Cybersecurity',
      description: 'Security, cryptography, privacy, and digital forensics',
      domains: [
        'Cybersecurity',
        'Cryptography',
        'Intrusion Detection',
        'Malware Analysis',
        'Access Control',
        'Authentication Systems',
        'Digital Forensics',
        'Vulnerability Analysis',
        'Web Security',
        'Privacy Engineering',
        'Penetration Testing',
        // Cross-group:
        'Anomaly Detection',
        'Smart Contracts',
        'Blockchain',
      ],
    },
    {
      group: 'Internet of Things',
      description:
        'IoT devices, sensor networks, smart systems, and ambient intelligence',
      domains: [
        'Internet of Things',
        'Sensor Networks',
        'Smart Home',
        'Wearable Computing',
        'Industrial IoT',
        'Smart City',
        'IoT Protocols',
        'Ambient Intelligence',
        // Cross-group:
        'Edge Computing',
        'Embedded Systems',
      ],
    },
    {
      group: 'Software Engineering',
      description:
        'Software development methodologies, testing, architecture, and quality',
      domains: [
        'Software Engineering',
        'Software Architecture',
        'Software Testing',
        'Agile Development',
        'DevOps',
        'Continuous Integration',
        'Code Quality',
        'Requirements Engineering',
        'Design Patterns',
        'Software Metrics',
        'Software Maintenance',
      ],
    },
    {
      group: 'Programming Languages & Compilers',
      description:
        'Language design, type systems, compilation, and program analysis',
      domains: [
        'Programming Languages',
        'Compilers',
        'Type Systems',
        'Functional Programming',
        'Object-Oriented Programming',
        'Domain-Specific Languages',
        'Static Analysis',
        'Program Verification',
      ],
    },
    {
      group: 'Computer Graphics & Visualization',
      description:
        'Graphics rendering, 3D modeling, animation, and scientific visualization',
      domains: [
        'Computer Graphics',
        '3D Modeling',
        'Rendering',
        'Animation',
        'Geometric Modeling',
        'Scientific Visualization',
        'Shader Programming',
        'Ray Tracing',
        'Data Visualization',
      ],
    },
    {
      group: 'Human-Computer Interaction',
      description:
        'User interfaces, experience design, usability, and accessibility',
      domains: [
        'Human-Computer Interaction',
        'User Interface Design',
        'User Experience',
        'Usability Testing',
        'Accessibility',
        'Interaction Design',
        'Mobile UI',
        'Voice Interfaces',
        'Gesture Recognition',
        'UI/UX Design & Research',
      ],
    },
    {
      group: 'Robotics & Autonomous Systems',
      description:
        'Robotic systems, autonomous navigation, perception, and control',
      domains: [
        'Robotics',
        'Robot Navigation',
        'Robot Perception',
        'Autonomous Systems',
        'Drone Technology',
        'Swarm Robotics',
        'Human-Robot Interaction',
        'Motion Planning',
        'Control Systems',
        // Cross-group:
        'Reinforcement Learning',
        'Computer Vision',
      ],
    },
    {
      group: 'Algorithms & Complexity',
      description:
        'Algorithm design, computational complexity, and optimization',
      domains: [
        'Algorithms',
        'Computational Complexity',
        'Graph Algorithms',
        'Optimization Algorithms',
        'Approximation Algorithms',
        'Parallel Algorithms',
        'Dynamic Programming',
        'Combinatorial Optimization',
        'Heuristic Algorithms',
      ],
    },
    {
      group: 'Mathematics of Computing',
      description:
        'Mathematical foundations including numerical analysis, statistics, and discrete math',
      domains: [
        'Numerical Analysis',
        'Mathematical Optimization',
        'Probability & Statistics',
        'Discrete Mathematics',
        'Information Theory',
        'Computational Geometry',
        'Game Theory',
        'Linear Algebra',
      ],
    },
    {
      group: 'Operating Systems & Architecture',
      description:
        'OS design, computer architecture, parallel and high-performance computing',
      domains: [
        'Operating Systems',
        'Computer Architecture',
        'Parallel Computing',
        'High-Performance Computing',
        'Memory Management',
        'Virtualization',
        'Real-Time Systems',
        'GPU Computing',
        'Embedded Systems',
      ],
    },
    {
      group: 'Blockchain & Distributed Ledger',
      description:
        'Blockchain technology, smart contracts, and decentralized systems',
      domains: [
        'Blockchain',
        'Smart Contracts',
        'Cryptocurrency',
        'Decentralized Applications',
        'Consensus Algorithms',
        'Distributed Ledger Technology',
      ],
    },
    {
      group: 'Bioinformatics & Health Informatics',
      description:
        'Computational biology, genomics, and health information systems',
      domains: [
        'Bioinformatics',
        'Computational Biology',
        'Genomics',
        'Biomedical Informatics',
        'Health Informatics',
        'Medical Informatics',
        'Clinical Decision Support',
        // Cross-group:
        'Medical Imaging',
      ],
    },
    {
      group: 'Education Technology',
      description:
        'E-learning, intelligent tutoring, and educational computing',
      domains: [
        'Educational Technology',
        'E-Learning',
        'Intelligent Tutoring Systems',
        'Learning Analytics',
        'Gamification',
        'Adaptive Learning',
      ],
    },
    {
      group: 'Virtual & Augmented Reality',
      description: 'VR, AR, mixed reality, and immersive computing',
      domains: [
        'Virtual Reality',
        'Augmented Reality',
        'Mixed Reality',
        '3D Interaction',
        'Immersive Computing',
        'Spatial Computing',
      ],
    },
    {
      group: 'Signal & Audio Processing',
      description: 'Signal processing, audio analysis, and speech technologies',
      domains: [
        'Signal Processing',
        'Digital Signal Processing',
        'Audio Processing',
        'Speech Processing',
        'Music Information Retrieval',
        // Cross-group:
        'Speech Recognition',
      ],
    },
    {
      group: 'Ethics & Social Computing',
      description:
        'AI ethics, fairness, explainability, and computational social science',
      domains: [
        'AI Ethics',
        'Explainable AI',
        'Responsible Computing',
        'Computational Social Science',
        'Misinformation Detection',
        'Fairness in AI',
      ],
    },
    {
      group: 'Web & Mobile Development',
      description:
        'Web technologies, mobile development, and frontend/backend engineering',
      domains: [
        'Web Technologies',
        'Mobile Computing',
        'Progressive Web Apps',
        'Cross-Platform Development',
        'Frontend Engineering',
        'Backend Engineering',
        'UI/UX Design & Research',
      ],
    },
    {
      group: 'Embedded Systems & Hardware',
      description:
        'Embedded systems, FPGA, microcontrollers, and hardware-software co-design',
      domains: [
        'Embedded Systems',
        'FPGA Design',
        'Microcontroller Programming',
        'Real-Time Operating Systems',
        'Hardware-Software Co-Design',
      ],
    },
  ];

  // 1. Collect all unique domain names across all groups
  const allDomainNames = [
    ...new Set(DOMAIN_TAXONOMY.flatMap((g) => g.domains)),
  ];
  const domains: Record<string, string> = {};
  for (const name of allDomainNames) {
    const d = await prisma.domain.upsert({
      where: { name },
      update: {},
      create: { name, needsGroupClassification: false },
    });
    domains[name] = d.id;
  }
  console.log(`[SEED] Created ${allDomainNames.length} domains`);

  // 2. Seed domain groups + memberships
  let totalMemberships = 0;
  for (const def of DOMAIN_TAXONOMY) {
    const group = await prisma.domainGroup.upsert({
      where: { name: def.group },
      update: { description: def.description },
      create: { name: def.group, description: def.description },
    });
    for (const domainName of def.domains) {
      await prisma.domainGroupMember.upsert({
        where: {
          groupId_domainId: {
            groupId: group.id,
            domainId: domains[domainName],
          },
        },
        update: {},
        create: { groupId: group.id, domainId: domains[domainName] },
      });
      totalMemberships++;
    }
  }
  console.log(
    `[SEED] Created ${DOMAIN_TAXONOMY.length} domain groups with ${totalMemberships} memberships`,
  );

  // 3. Instructor domain assignments (based on real supervised thesis topics)
  const instructorDomainPairs = [
    // INST001 (Dang Tam Nhan): burnout detection, vocabulary recommendation, question generation, EEG, TTS, streaming anomaly detection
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
    // INST002 (Dinh Duc Anh Vu): SRAM/RISC-V VLSI, FPGA CNN accelerators, IoT smart factory, edge AI fire/insect/exam detection
    { instructorId: inst2.id, domainId: domains['Embedded Systems'] },
    { instructorId: inst2.id, domainId: domains['FPGA Design'] },
    { instructorId: inst2.id, domainId: domains['Internet of Things'] },
    { instructorId: inst2.id, domainId: domains['Computer Architecture'] },
    { instructorId: inst2.id, domainId: domains['Edge Computing'] },
    { instructorId: inst2.id, domainId: domains['Computer Vision'] },
    { instructorId: inst2.id, domainId: domains['Deep Learning'] },
    // INST003 (Vo Minh Thanh): co-supervises with Dinh Duc Anh Vu on IoT/FPGA/edge AI theses
    { instructorId: inst3.id, domainId: domains['Internet of Things'] },
    { instructorId: inst3.id, domainId: domains['Edge Computing'] },
    { instructorId: inst3.id, domainId: domains['Embedded Systems'] },
    { instructorId: inst3.id, domainId: domains['Computer Vision'] },
    { instructorId: inst3.id, domainId: domains['FPGA Design'] },
    { instructorId: inst3.id, domainId: domains['Computer Architecture'] },
    // INST004 (Ha Viet Uyen Synh): Wyckoff financial analysis, MedSAM medical imaging, health platforms
    { instructorId: inst4.id, domainId: domains['Machine Learning'] },
    { instructorId: inst4.id, domainId: domains['Computer Vision'] },
    { instructorId: inst4.id, domainId: domains['Medical Imaging'] },
    { instructorId: inst4.id, domainId: domains['Data Science'] },
    { instructorId: inst4.id, domainId: domains['Deep Learning'] },
    { instructorId: inst4.id, domainId: domains['Health Informatics'] },
    // INST005 (Ho Long Van): LLM chatbots (diabetes, cardio, maternity), teaching assistant, time series, medical image classification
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
    // INST006 (Huynh Kha Tu): U-Net stem cell segmentation, traffic sign detection, GNN IELTS, LLM learning, skin disease, car/laptop AI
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
    // INST007 (Le Duy Tan): IoT smart parking/air quality/elderly home, mobile coffee app, facial skin disease DL, BrainTrain ADHD
    { instructorId: inst7.id, domainId: domains['Internet of Things'] },
    { instructorId: inst7.id, domainId: domains['Smart Home'] },
    { instructorId: inst7.id, domainId: domains['Embedded Systems'] },
    { instructorId: inst7.id, domainId: domains['Machine Learning'] },
    { instructorId: inst7.id, domainId: domains['Computer Vision'] },
    { instructorId: inst7.id, domainId: domains['Mobile Computing'] },
    { instructorId: inst7.id, domainId: domains['Deep Learning'] },
    // INST008 (Le Hai Duong): E2E encrypted chat/storage/voting, phishing detection, SD-WAN LLM, cloud log analysis, GCN recommender
    { instructorId: inst8.id, domainId: domains['Cybersecurity'] },
    { instructorId: inst8.id, domainId: domains['Cryptography'] },
    { instructorId: inst8.id, domainId: domains['Computer Networks'] },
    { instructorId: inst8.id, domainId: domains['Cloud Computing'] },
    { instructorId: inst8.id, domainId: domains['Web Security'] },
    { instructorId: inst8.id, domainId: domains['Privacy Engineering'] },
    // INST009 (Le Thanh Son): thesis management, kanban, auction, HR, game dev, exam system, co-supervises MOOC platform with Tran Manh Ha
    { instructorId: inst9.id, domainId: domains['Software Engineering'] },
    { instructorId: inst9.id, domainId: domains['Web Technologies'] },
    { instructorId: inst9.id, domainId: domains['Backend Engineering'] },
    { instructorId: inst9.id, domainId: domains['Frontend Engineering'] },
    { instructorId: inst9.id, domainId: domains['Software Architecture'] },
    // INST010 (Tran Manh Ha): co-supervises MOOC platform theses (auto-grading, captioning, RAG chatbot, learning analytics, H5P)
    { instructorId: inst10.id, domainId: domains['Educational Technology'] },
    { instructorId: inst10.id, domainId: domains['E-Learning'] },
    { instructorId: inst10.id, domainId: domains['Learning Analytics'] },
    { instructorId: inst10.id, domainId: domains['Software Engineering'] },
    { instructorId: inst10.id, domainId: domains['Web Technologies'] },
    // INST011 (Le Thi Ngoc Hanh): image retrieval CLIP, cartoon motion, artwork detection/reconstruction, GAN dehazing/deraining, camouflage, audio spoofing
    { instructorId: inst11.id, domainId: domains['Computer Vision'] },
    { instructorId: inst11.id, domainId: domains['Image Processing'] },
    { instructorId: inst11.id, domainId: domains['Deep Learning'] },
    { instructorId: inst11.id, domainId: domains['Generative AI'] },
    { instructorId: inst11.id, domainId: domains['Information Retrieval'] },
    // INST012 (Ly Tu Nga): IoT air quality RL, smart home, edge monitoring, image search recommendation, LMS, RAG knowledge management
    { instructorId: inst12.id, domainId: domains['Internet of Things'] },
    { instructorId: inst12.id, domainId: domains['Machine Learning'] },
    { instructorId: inst12.id, domainId: domains['Recommender Systems'] },
    { instructorId: inst12.id, domainId: domains['Web Technologies'] },
    { instructorId: inst12.id, domainId: domains['Computer Vision'] },
    { instructorId: inst12.id, domainId: domains['Reinforcement Learning'] },
    // INST013 (Nguyen Quang Phu): laundry/freight management, e-commerce AI chat, 3D model generator, multiplayer party game
    { instructorId: inst13.id, domainId: domains['Software Engineering'] },
    { instructorId: inst13.id, domainId: domains['Web Technologies'] },
    { instructorId: inst13.id, domainId: domains['Frontend Engineering'] },
    { instructorId: inst13.id, domainId: domains['Computer Graphics'] },
    { instructorId: inst13.id, domainId: domains['3D Modeling'] },
    // INST014 (Nguyen Thi Thanh Sang): legal knowledge graphs, fashion/aspect recommendation, Vietnamese emotion recognition, vector DB, LangChain chatbot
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
    // INST015 (Nguyen Thi Thuy Loan): XAI cardiovascular/medication, toxic speech, crop/diabetes/depression prediction, demand forecasting, football xG
    { instructorId: inst15.id, domainId: domains['Machine Learning'] },
    { instructorId: inst15.id, domainId: domains['Data Science'] },
    { instructorId: inst15.id, domainId: domains['Predictive Analytics'] },
    { instructorId: inst15.id, domainId: domains['Health Informatics'] },
    { instructorId: inst15.id, domainId: domains['Explainable AI'] },
    { instructorId: inst15.id, domainId: domains['Deep Learning'] },
    // INST016 (Nguyen Trung Ky): medical image analysis (lung/chest X-ray), text-to-image, COPD respiratory sounds, emotion recognition, student recommendation
    { instructorId: inst16.id, domainId: domains['Computer Vision'] },
    { instructorId: inst16.id, domainId: domains['Deep Learning'] },
    { instructorId: inst16.id, domainId: domains['Medical Imaging'] },
    { instructorId: inst16.id, domainId: domains['Machine Learning'] },
    { instructorId: inst16.id, domainId: domains['Generative AI'] },
    { instructorId: inst16.id, domainId: domains['Sentiment Analysis'] },
    // INST017 (Nguyen Trung Nghia): book/marketplace recommendation systems, photography booking, crypto trading, co-supervised RAG/electronics store
    { instructorId: inst17.id, domainId: domains['Web Technologies'] },
    { instructorId: inst17.id, domainId: domains['Recommender Systems'] },
    { instructorId: inst17.id, domainId: domains['Software Engineering'] },
    { instructorId: inst17.id, domainId: domains['Artificial Intelligence'] },
    // INST018 (Nguyen Van Sinh): VR tourism/ocean sim, AR cultural heritage, 3D apartment, DSS (stock/thesis/research), cervical/brain tumor MRI, ERP, EEG
    { instructorId: inst18.id, domainId: domains['Artificial Intelligence'] },
    { instructorId: inst18.id, domainId: domains['Virtual Reality'] },
    { instructorId: inst18.id, domainId: domains['Augmented Reality'] },
    { instructorId: inst18.id, domainId: domains['Software Engineering'] },
    { instructorId: inst18.id, domainId: domains['Web Technologies'] },
    { instructorId: inst18.id, domainId: domains['Computer Vision'] },
    { instructorId: inst18.id, domainId: domains['Deep Learning'] },
    { instructorId: inst18.id, domainId: domains['3D Modeling'] },
    // INST019 (Thai Trung Tin): co-supervises with Ha Viet Uyen Synh — HealthMate, book exchange, ECG atrial fibrillation, expense tracker
    { instructorId: inst19.id, domainId: domains['Artificial Intelligence'] },
    { instructorId: inst19.id, domainId: domains['Internet of Things'] },
    { instructorId: inst19.id, domainId: domains['Machine Learning'] },
    { instructorId: inst19.id, domainId: domains['Web Technologies'] },
    { instructorId: inst19.id, domainId: domains['Mobile Computing'] },
    { instructorId: inst19.id, domainId: domains['Health Informatics'] },
    // INST020 (Tran Thanh Tung): multi-blockchain lending, ZK proofs logistics/P2P, verifiable credentials, neuro-symbolic RAG, agentic RAG, game difficulty ML
    { instructorId: inst20.id, domainId: domains['Blockchain'] },
    { instructorId: inst20.id, domainId: domains['Smart Contracts'] },
    { instructorId: inst20.id, domainId: domains['Distributed Systems'] },
    { instructorId: inst20.id, domainId: domains['Artificial Intelligence'] },
    { instructorId: inst20.id, domainId: domains['Privacy Engineering'] },
    { instructorId: inst20.id, domainId: domains['Large Language Models'] },
    { instructorId: inst20.id, domainId: domains['Cryptography'] },
    // INST021 (Vo Thi Luu Phuong): football recognition, Chronos time series, respiratory sounds, federated backdoor detection, semantic communication, multilingual speech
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
    // INST022 (Nguyen Toan Van): co-supervises semantic communication theses — multi-hop, federated LoRA, privacy-aware, adversarial
    { instructorId: inst22.id, domainId: domains['Signal Processing'] },
    { instructorId: inst22.id, domainId: domains['Machine Learning'] },
    { instructorId: inst22.id, domainId: domains['Distributed Systems'] },
    { instructorId: inst22.id, domainId: domains['Deep Learning'] },
    { instructorId: inst22.id, domainId: domains['Federated Learning'] },
    { instructorId: inst22.id, domainId: domains['Privacy Engineering'] },
    // INST023 (Vi Chi Thanh): co-supervises mobile Bluetooth attendance system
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
  console.log(`[SEED] Assigned domains to 23 instructors`);

  // ============ PRE-THESIS TOPIC TEMPLATES ============
  console.log('[SEED] Creating pre-thesis topic templates...');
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
  console.log('[SEED] Created 5 pre-thesis topic templates');

  // ============ TEMPLATE DOMAIN ASSIGNMENTS ============
  console.log('[SEED] Assigning domains to templates...');
  const templateDomainPairs = [
    // template1: ML Research → AI, Machine Learning, Data Science
    { templateId: template1.id, domainId: domains['Artificial Intelligence'] },
    { templateId: template1.id, domainId: domains['Machine Learning'] },
    { templateId: template1.id, domainId: domains['Data Science'] },
    // template2: Web System → Software Engineering, Web Technologies
    { templateId: template2.id, domainId: domains['Software Engineering'] },
    { templateId: template2.id, domainId: domains['Web Technologies'] },
    // template3: IoT System → IoT, Embedded Systems, Sensor Networks
    { templateId: template3.id, domainId: domains['Internet of Things'] },
    { templateId: template3.id, domainId: domains['Embedded Systems'] },
    { templateId: template3.id, domainId: domains['Sensor Networks'] },
    // template4: Mobile App → Mobile Computing, Cross-Platform Development
    { templateId: template4.id, domainId: domains['Mobile Computing'] },
    {
      templateId: template4.id,
      domainId: domains['Cross-Platform Development'],
    },
    // template5: AI Healthcare → Deep Learning, Computer Vision, Medical Imaging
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
  console.log(`[SEED] Assigned domains to ${5} templates`);

  // ============ SEM1-2526 (LAST) DATA ============
  console.log('[SEED] Seeding SEM1-2526 (last semester) data...');

  // --- SEM1-2526 Pre-Thesis Topics (4) ---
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
      instructorId: inst9.id,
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
      instructorId: inst5.id,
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
      instructorId: inst6.id,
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
      instructorId: inst7.id,
    },
  });

  // Assign domains to SEM1-2526 topics (matching their template domains)
  const hk12526TopicDomains = [
    // S12526C001 (Web System) → Software Engineering, Web Technologies
    {
      topicCode: 'S12526C001',
      domainIds: [domains['Software Engineering'], domains['Web Technologies']],
    },
    // S12526T001 (ML Research) → AI, Machine Learning, Data Science
    {
      topicCode: 'S12526T001',
      domainIds: [
        domains['Artificial Intelligence'],
        domains['Machine Learning'],
        domains['Data Science'],
      ],
    },
    // S12526T002 (AI Healthcare) → Deep Learning, Computer Vision, Medical Imaging
    {
      topicCode: 'S12526T002',
      domainIds: [
        domains['Deep Learning'],
        domains['Computer Vision'],
        domains['Medical Imaging'],
      ],
    },
    // S12526C002 (IoT) → IoT, Embedded Systems, Sensor Networks
    {
      topicCode: 'S12526C002',
      domainIds: [
        domains['Internet of Things'],
        domains['Embedded Systems'],
        domains['Sensor Networks'],
      ],
    },
  ];
  for (const entry of hk12526TopicDomains) {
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
  console.log('[SEED]   SEM1-2526: 4 topics with domains (no student data)');

  // ============ SEM2-2526 (CURRENT) DATA ============
  console.log('[SEED] Seeding SEM2-2526 (current semester) data...');

  // --- SEM2-2526 Pre-Thesis Topics (5) ---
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

  // Assign domains to SEM2-2526 topics
  const hk22526TopicDomains = [
    // S22526C001 (Web System) → Software Engineering, Web Technologies
    {
      topicCode: 'S22526C001',
      domainIds: [domains['Software Engineering'], domains['Web Technologies']],
    },
    // S22526T001 (ML Research) → AI, Machine Learning, Data Science
    {
      topicCode: 'S22526T001',
      domainIds: [
        domains['Artificial Intelligence'],
        domains['Machine Learning'],
        domains['Data Science'],
      ],
    },
    // S22526T002 (Mobile App) → Mobile Computing, Cross-Platform Development
    {
      topicCode: 'S22526T002',
      domainIds: [
        domains['Mobile Computing'],
        domains['Cross-Platform Development'],
      ],
    },
    // S22526C002 (IoT) → IoT, Embedded Systems, Sensor Networks
    {
      topicCode: 'S22526C002',
      domainIds: [
        domains['Internet of Things'],
        domains['Embedded Systems'],
        domains['Sensor Networks'],
      ],
    },
    // S22526T003 (AI Healthcare) → Deep Learning, Computer Vision, Medical Imaging
    {
      topicCode: 'S22526T003',
      domainIds: [
        domains['Deep Learning'],
        domains['Computer Vision'],
        domains['Medical Imaging'],
      ],
    },
  ];
  for (const entry of hk22526TopicDomains) {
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
  console.log('[SEED]   SEM2-2526: 5 topics with domains (no student data)');

  // ============ SEM3-2526 (SUMMER) DATA ============
  console.log('[SEED] Seeding SEM3-2526 (summer semester) data...');

  // --- SEM3-2526 Pre-Thesis Topics (5, same as SEM2-2526) ---
  await prisma.preThesisTopic.upsert({
    where: { topicCode: 'S32526C001' },
    update: {},
    create: {
      topicCode: 'S32526C001',
      periodId: periodSummer.id,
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
    where: { topicCode: 'S32526T001' },
    update: {},
    create: {
      topicCode: 'S32526T001',
      periodId: periodSummer.id,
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
    where: { topicCode: 'S32526T002' },
    update: {},
    create: {
      topicCode: 'S32526T002',
      periodId: periodSummer.id,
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
    where: { topicCode: 'S32526C002' },
    update: {},
    create: {
      topicCode: 'S32526C002',
      periodId: periodSummer.id,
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
    where: { topicCode: 'S32526T003' },
    update: {},
    create: {
      topicCode: 'S32526T003',
      periodId: periodSummer.id,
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

  // Assign domains to SEM3-2526 topics (same as SEM2-2526)
  const hk32526TopicDomains = [
    {
      topicCode: 'S32526C001',
      domainIds: [domains['Software Engineering'], domains['Web Technologies']],
    },
    {
      topicCode: 'S32526T001',
      domainIds: [
        domains['Artificial Intelligence'],
        domains['Machine Learning'],
        domains['Data Science'],
      ],
    },
    {
      topicCode: 'S32526T002',
      domainIds: [
        domains['Mobile Computing'],
        domains['Cross-Platform Development'],
      ],
    },
    {
      topicCode: 'S32526C002',
      domainIds: [
        domains['Internet of Things'],
        domains['Embedded Systems'],
        domains['Sensor Networks'],
      ],
    },
    {
      topicCode: 'S32526T003',
      domainIds: [
        domains['Deep Learning'],
        domains['Computer Vision'],
        domains['Medical Imaging'],
      ],
    },
  ];
  for (const entry of hk32526TopicDomains) {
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
  console.log(
    '[SEED]   SEM3-2526: 5 topics with domains (student data seeded via SQL)',
  );

  // ============ SEM1-2627 (NEXT) — PLANNING ============
  console.log('[SEED] Seeding SEM1-2627 (planning period) topics...');

  const period3 = await prisma.period.findUnique({
    where: { code: 'SEM1-2627' },
  });

  await prisma.preThesisTopic.upsert({
    where: { topicCode: 'S12627T001' },
    update: {},
    create: {
      topicCode: 'S12627T001',
      periodId: period3!.id,
      templateId: template1.id,
      topicType: TopicType.THESIS,
      title: 'Federated Learning for Privacy-Preserving Data Analysis',
      description:
        'Research and implement a federated learning framework that enables collaborative model training without sharing raw data, addressing privacy concerns in distributed data environments.',
      phase1Requirements:
        '- Literature review of federated learning frameworks\n- Privacy threat modeling\n- Proposed architecture design and baseline experiments',
      phase2Requirements:
        '- Framework implementation with differential privacy\n- Evaluation against centralized baselines\n- Final report and presentation',
      prerequisites:
        'Completed Machine Learning and Distributed Systems courses, Python knowledge',
      references: [
        {
          text: 'Federated Learning: Challenges, Methods, and Future Directions',
          url: 'https://arxiv.org/abs/1908.07873',
        },
        {
          text: 'PySyft Documentation',
          url: 'https://github.com/OpenMined/PySyft',
        },
      ],
      maxStudents: 2,
      currentStudents: 0,
      status: TopicStatus.ACTIVE,
      instructorId: inst21.id,
    },
  });

  await prisma.preThesisTopic.upsert({
    where: { topicCode: 'S12627T002' },
    update: {},
    create: {
      topicCode: 'S12627T002',
      periodId: period3!.id,
      templateId: template5.id,
      topicType: TopicType.THESIS,
      title:
        'Large Language Model Fine-Tuning for Vietnamese Legal Document Understanding',
      description:
        'Fine-tune a pre-trained large language model to understand and extract structured information from Vietnamese legal and administrative documents.',
      phase1Requirements:
        '- Survey of LLM fine-tuning methods (LoRA, QLoRA, etc.)\n- Dataset collection and annotation strategy\n- Baseline model evaluation',
      phase2Requirements:
        '- Fine-tuning pipeline implementation\n- Benchmark evaluation on legal NLP tasks\n- Demo interface and final report',
      prerequisites:
        'Completed NLP and Deep Learning courses, familiarity with Hugging Face Transformers',
      references: [
        {
          text: 'LoRA: Low-Rank Adaptation of Large Language Models',
          url: 'https://arxiv.org/abs/2106.09685',
        },
        {
          text: 'Hugging Face Transformers Documentation',
          url: 'https://huggingface.co/docs/transformers',
        },
      ],
      maxStudents: 2,
      currentStudents: 0,
      status: TopicStatus.ACTIVE,
      instructorId: inst5.id,
    },
  });

  await prisma.preThesisTopic.upsert({
    where: { topicCode: 'S12627T003' },
    update: {},
    create: {
      topicCode: 'S12627T003',
      periodId: period3!.id,
      templateId: template5.id,
      topicType: TopicType.THESIS,
      title:
        'Real-Time Object Detection and Tracking for Smart Traffic Management',
      description:
        'Develop a real-time computer vision system for detecting and tracking vehicles and pedestrians at urban intersections to support adaptive traffic signal control.',
      phase1Requirements:
        '- Survey of YOLO and tracking algorithms (ByteTrack, DeepSORT)\n- Dataset preparation from traffic cameras\n- Initial detection model benchmarking',
      phase2Requirements:
        '- Full detection + tracking pipeline implementation\n- Edge deployment optimization (TensorRT/ONNX)\n- Performance evaluation and final report',
      prerequisites:
        'Completed Computer Vision and Deep Learning courses, Python and OpenCV knowledge',
      references: [
        { text: 'YOLOv8 Documentation', url: 'https://docs.ultralytics.com' },
        {
          text: 'ByteTrack: Multi-Object Tracking by Associating Every Detection Box',
          url: 'https://arxiv.org/abs/2110.06864',
        },
      ],
      maxStudents: 2,
      currentStudents: 0,
      status: TopicStatus.ACTIVE,
      instructorId: inst6.id,
    },
  });

  await prisma.preThesisTopic.upsert({
    where: { topicCode: 'S12627C001' },
    update: {},
    create: {
      topicCode: 'S12627C001',
      periodId: period3!.id,
      templateId: template2.id,
      topicType: TopicType.CAPSTONE,
      title: 'Blockchain-Based Academic Credential Verification Platform',
      description:
        'Design and build a decentralized platform that issues and verifies academic credentials (diplomas, transcripts) using blockchain smart contracts, eliminating certificate fraud.',
      phase1Requirements:
        '- Requirements analysis and smart contract design\n- Technology stack selection (Ethereum/Solana, IPFS)\n- Prototype smart contract and wallet integration',
      phase2Requirements:
        '- Full platform implementation (issuing, verification UI, API)\n- Security audit and gas optimization\n- Deployment and documentation',
      prerequisites:
        'Completed Blockchain and Web Development courses, basic Solidity knowledge',
      references: [
        {
          text: 'Ethereum Smart Contract Best Practices',
          url: 'https://consensys.github.io/smart-contract-best-practices/',
        },
        { text: 'IPFS Documentation', url: 'https://docs.ipfs.tech' },
      ],
      maxStudents: 3,
      currentStudents: 0,
      status: TopicStatus.ACTIVE,
      instructorId: inst20.id,
    },
  });

  await prisma.preThesisTopic.upsert({
    where: { topicCode: 'S12627C002' },
    update: {},
    create: {
      topicCode: 'S12627C002',
      periodId: period3!.id,
      templateId: template3.id,
      topicType: TopicType.CAPSTONE,
      title: 'Edge AI-Powered Smart Home Energy Management System',
      description:
        'Build an IoT system that uses on-device ML inference to predict household energy consumption patterns and automatically optimize appliance scheduling to reduce electricity costs.',
      phase1Requirements:
        '- System architecture design (sensors, edge device, cloud dashboard)\n- Energy dataset collection and ML model selection\n- Hardware prototype',
      phase2Requirements:
        '- Edge model deployment (TFLite/ONNX on Raspberry Pi)\n- Automation rules engine implementation\n- Real-world testing and final report',
      prerequisites:
        'Completed IoT and Embedded Systems courses, basic ML knowledge',
      references: [
        {
          text: 'TensorFlow Lite for Microcontrollers',
          url: 'https://www.tensorflow.org/lite/microcontrollers',
        },
        {
          text: 'Home Assistant Developer Documentation',
          url: 'https://developers.home-assistant.io',
        },
      ],
      maxStudents: 2,
      currentStudents: 0,
      status: TopicStatus.ACTIVE,
      instructorId: inst7.id,
    },
  });

  await prisma.preThesisTopic.upsert({
    where: { topicCode: 'S12627T004' },
    update: {},
    create: {
      topicCode: 'S12627T004',
      periodId: period3!.id,
      templateId: template4.id,
      topicType: TopicType.THESIS,
      title: 'Explainable AI for Clinical Decision Support in Oncology',
      description:
        'Develop and evaluate explainable machine learning models that assist oncologists in predicting treatment outcomes, with a focus on interpretability and clinical trustworthiness.',
      phase1Requirements:
        '- Literature review of XAI methods (SHAP, LIME, attention mechanisms)\n- Clinical dataset acquisition and preprocessing\n- Baseline model training',
      phase2Requirements:
        '- XAI model implementation and explanation generation\n- Clinical validation with domain expert feedback\n- Final report and presentation',
      prerequisites:
        'Completed Machine Learning and Biomedical Informatics courses',
      references: [
        {
          text: 'SHAP: A Unified Approach to Explaining Machine Learning Model Predictions',
          url: 'https://shap.readthedocs.io',
        },
        {
          text: 'Interpretable Machine Learning (Molnar)',
          url: 'https://christophm.github.io/interpretable-ml-book/',
        },
      ],
      maxStudents: 1,
      currentStudents: 0,
      status: TopicStatus.ACTIVE,
      instructorId: inst15.id,
    },
  });

  // Assign domains to SEM1-2627 topics
  const hk12627TopicDomains = [
    // S12627T001 (Federated Learning) → Federated Learning, Machine Learning, Distributed Systems, Privacy Engineering
    {
      topicCode: 'S12627T001',
      domainIds: [
        domains['Federated Learning'],
        domains['Machine Learning'],
        domains['Distributed Systems'],
        domains['Privacy Engineering'],
      ],
    },
    // S12627T002 (LLM Fine-Tuning) → Large Language Models, Natural Language Processing, Deep Learning
    {
      topicCode: 'S12627T002',
      domainIds: [
        domains['Large Language Models'],
        domains['Natural Language Processing'],
        domains['Deep Learning'],
      ],
    },
    // S12627T003 (Traffic Detection) → Computer Vision, Object Detection, Deep Learning
    {
      topicCode: 'S12627T003',
      domainIds: [
        domains['Computer Vision'],
        domains['Object Detection'],
        domains['Deep Learning'],
      ],
    },
    // S12627C001 (Blockchain Credentials) → Blockchain, Smart Contracts, Decentralized Applications, Web Security
    {
      topicCode: 'S12627C001',
      domainIds: [
        domains['Blockchain'],
        domains['Smart Contracts'],
        domains['Decentralized Applications'],
        domains['Web Security'],
      ],
    },
    // S12627C002 (Smart Home Energy) → Internet of Things, Edge Computing, Machine Learning, Embedded Systems
    {
      topicCode: 'S12627C002',
      domainIds: [
        domains['Internet of Things'],
        domains['Edge Computing'],
        domains['Machine Learning'],
        domains['Embedded Systems'],
      ],
    },
    // S12627T004 (XAI Oncology) → Explainable AI, Machine Learning, Health Informatics, Clinical Decision Support
    {
      topicCode: 'S12627T004',
      domainIds: [
        domains['Explainable AI'],
        domains['Machine Learning'],
        domains['Health Informatics'],
        domains['Clinical Decision Support'],
      ],
    },
  ];
  for (const entry of hk12627TopicDomains) {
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
  console.log('[SEED]   SEM1-2627: 6 topics with domains (planning period)');

  // ============ BATCH CREDIT REQUIREMENTS ============
  // Coverage rule: for academic year Y1-Y2, need [Y1-7..Y1-2] × 5 majors.
  // SEM1-2526 (2025-2026): batches 2018..2023
  // SEM2-2526 (2025-2026): batches 2018..2023
  // SEM1-2627 (2026-2027): batches 2019..2024
  // Union: 2018..2024 × 5 majors = 35 requirements
  console.log(
    '[SEED] Creating batch credit requirements (2018-2024 × 5 majors)...',
  );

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
      where: {
        batchYear_major: { batchYear: req.batchYear, major: req.major },
      },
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
  console.log(
    `[SEED] Created ${batchRequirements.length} batch credit requirements`,
  );

  console.log('');
  console.log('[SEED] ==================== SUMMARY ====================');
  console.log('[SEED] Database seeded successfully');
  console.log('');
  console.log('[SEED] Test accounts:');
  console.log('  Admin: admin@hcmiu.edu.vn / admin123');
  console.log(
    '  Instructors: <name>@hcmiu.edu.vn / instructor123 (23 instructors)',
  );
  console.log(
    '  e.g. dang.tam.nhan@hcmiu.edu.vn, ho.long.van@hcmiu.edu.vn, le.thanh.son@hcmiu.edu.vn',
  );
  console.log('');
  console.log('[SEED] Periods:');
  console.log('  SEM1-2526 (Last)    — EXECUTION    — Sem 1 2025-2026');
  console.log(
    '  SEM2-2526 (Current) — EXECUTION    — Sem 2 2025-2026 [isCurrent=true]',
  );
  console.log('  SEM3-2526 (Summer)  — REGISTRATION — Summer 2025-2026');
  console.log('  SEM1-2627 (Next)    — PLANNING     — Sem 1 2026-2027');
  console.log('');
  console.log('[SEED] SEM1-2526 (last): 4 topics');
  console.log('[SEED] SEM2-2526 (current): 5 topics');
  console.log(
    '[SEED] SEM3-2526 (summer): 5 topics (same as SEM2-2526, student data via SQL)',
  );
  console.log(
    '[SEED] SEM1-2627 (next): 6 topics (PLANNING — 4 THESIS, 2 CAPSTONE)',
  );
  console.log('');
  console.log(
    '[SEED] 1 demo student: student@student.hcmiu.edu.vn / student123',
  );
  console.log(
    '[SEED] Bulk students are seeded separately via SQL (prisma/sql/).',
  );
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
