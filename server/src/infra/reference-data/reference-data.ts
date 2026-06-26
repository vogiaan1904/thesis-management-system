// server/src/infra/reference-data/reference-data.ts

export interface DomainGroupDefinition {
  group: string;
  description: string;
  domains: string[];
}

// ACM CCS-grounded research-domain taxonomy. Single source of truth for the
// domain catalog, consumed by the boot seeder and both prisma seed scripts.
// Domains may appear in multiple groups (cross-group memberships).
export const DOMAIN_TAXONOMY: DomainGroupDefinition[] = [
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

export interface BatchCreditRequirementSeed {
  batchYear: number;
  major: string;
  totalRequiredCredits: number;
  thesisCourseCredits: number;
  minimumPercentage: number;
  curriculumVersion: string;
}

const MAJORS = ['IT', 'CS', 'DS', 'CE', 'NE'] as const;
const CREDITS_BY_MAJOR: Record<string, number> = {
  IT: 120,
  CS: 126,
  DS: 113,
  CE: 125,
  NE: 126,
};

function buildBatchCreditRequirements(): BatchCreditRequirementSeed[] {
  const out: BatchCreditRequirementSeed[] = [];
  for (let year = 2018; year <= 2024; year++) {
    const curriculumVersion =
      year <= 2021 ? `Curriculum ${year}` : 'Curriculum 2022';
    for (const major of MAJORS) {
      out.push({
        batchYear: year,
        major,
        totalRequiredCredits: CREDITS_BY_MAJOR[major],
        thesisCourseCredits: 10,
        minimumPercentage: 0.9,
        curriculumVersion,
      });
    }
  }
  return out;
}

export const BATCH_CREDIT_REQUIREMENTS: BatchCreditRequirementSeed[] =
  buildBatchCreditRequirements();
