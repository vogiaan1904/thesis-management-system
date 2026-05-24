-- =============================================================================
-- SQL Seed: SEM3-2526 Pre-Thesis Topics
-- Fictional instructors; sample topics only.
--
-- Run AFTER the staging seed (npm run prisma:seed:staging)
-- Usage: cd server && npx prisma db execute --file prisma/sql/sem3-2526-topics.sql
--
-- 30 topics total (TT=14 skipped — instructor unavailable):
--   23 THESIS  (S32526T001–S32526T023)
--    7 CAPSTONE (S32526C001–S32526C007)
--    1 additional CAPSTONE (S32526C008) for Demo Instructor 01
--
-- All topics: ACTIVE, maxStudents = 10, currentStudents = 0 (no applications)
-- =============================================================================

BEGIN;

-- =============================================================================
-- SECTION 1: PRE-THESIS TOPICS
-- =============================================================================

-- S32526T001 — Demo Instructor 14 — Multi-modal recommender systems / Data mining
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T001',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'Multi-modal recommender systems, data mining, and multi-modal search engine',
  'Research topics covering multi-modal data analysis and mining, data mining techniques, and information retrieval with multi-modal search engines.',
  NULL, NULL,
  10, 0,
  'Java, Python, Data mining',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor14@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526T002 — Demo Instructor 07 — IoT, AIoT, and Mobile Application
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T002',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'IoT, AIoT, and Mobile Application',
  'Any topics related to IoT, AIoT, and Mobile Application. Students are encouraged to discuss with the supervisor to define their specific topic.',
  NULL, NULL,
  10, 0,
  'Java, Python, SQL, Android, Arduino, or Raspberry Pi',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor07@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526T003 — Demo Instructor 12 — Machine Learning for edge devices (IoT)
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T003',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'Machine Learning for edge devices (IoT) based on medical, sensor, and Nvidia systems — including VLSI design',
  'Research on leveraging Machine Learning for edge devices (IoT) in medical, sensor, and Nvidia-based systems, as well as VLSI design for related applications. Topics include FPGA design, robotics, Edge AIoT applications, and biomedical applications.',
  NULL, NULL,
  10, 0,
  'Python, C#, Machine Learning, Deep Learning, Android, Nvidia devices, VLSI',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor12@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526T004 — Demo Instructor 06 — Data analysis system
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T004',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'Data analysis system',
  'Analyze data to support decision-making or supervise a problem domain. Students will design and build a data analysis system with practical applications.',
  NULL, NULL,
  10, 0,
  'Java, Python',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor06@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526T005 — Demo Instructor 06 — Image classification, Object detection
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T005',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'Image classification and object detection',
  'Research on image classification techniques combined with deep learning to propose an effective image classification and object detection model.',
  NULL, NULL,
  10, 0,
  'Python, Deep Learning',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor06@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526T006 — Demo Instructor 06 — GNN and applications of GNN
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T006',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'Graph Neural Networks and their applications',
  'Applying Graph Neural Network (GNN) models for network analysis, recommendation systems, feature matching, and knowledge graph construction.',
  NULL, NULL,
  10, 0,
  'Python, Deep Learning, Graph theory basics',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor06@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526T007 — Demo Instructor 15 — Data Mining, AI/ML/DL Healthcare
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T007',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'Data Mining, Pattern Mining, Classification, Decision Support Systems, Data Analytics, AI/ML/DL in Healthcare',
  'Topics related to data mining, pattern mining, classification, decision support systems, data analytics, artificial intelligence, machine learning, and deep learning applied to healthcare. Students may discuss with the supervisor or propose a creative new idea.',
  NULL, NULL,
  10, 0,
  'Java, C#, Python',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor15@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526T008 — Demo Instructor 21 — Deep learning, federated learning, semantic communication, LLM
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T008',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'Deep learning, federated learning, edge inference, collaborative inference, semantic communication, and LLM',
  'Students will work in the supervisor''s research projects on semantic communications. Topics include deep learning, federated learning, edge inference, collaborative inference, semantic communication systems, and large language models.',
  NULL, NULL,
  10, 0,
  'Python, web development basics',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor21@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526T009 — Demo Instructor 08 — Cryptography, secure network communication
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T009',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'Cryptography, secure network communication, authentication, computer networks, and Linux systems',
  'Topics related to cryptography, secure network communication, authentication protocols, computer networks, and Linux systems administration and security. Students should discuss specific topics with the supervisor.',
  NULL, NULL,
  10, 0,
  'Computer networks, systems, cryptography',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor08@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526T010 — Demo Instructor 20 — Software Engineering, Microservices, Blockchain, Algorithmic trading
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T010',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'Software Engineering, Microservices, DevOps, NLP, Blockchain, and Algorithmic trading systems',
  'Topics on software engineering methodologies, microservices architecture, DevOps practices, natural language processing, blockchain technology, and algorithmic trading systems. Specific direction to be discussed with the supervisor.',
  NULL, NULL,
  10, 0,
  'Software engineering fundamentals, programming proficiency',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor20@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526T011 — Demo Instructor 23 — HCI, Brain-Computer Interface, Hardware, Human Behaviours
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T011',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'Human-Computer Interaction, Brain-Computer Interface, Hardware (Arduino/IoT/Embedded Systems/DSP), and Human Behaviours',
  'Research topics including: (1) Human-Computer Interaction and UI/UX design; (2) Brain-Computer Interface; (3) Hardware engineering with Arduino, IoT, and Embedded Systems including Digital Signal Processing; (4) Food and eating behaviours and human behaviours analysis. Discuss with supervisor to define a specific topic.',
  NULL, NULL,
  10, 0,
  'Strong research interest, good programming skills, good time management and project management skills',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor23@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526T012 — Demo Instructor 04 — YOLO-Patch-Based-Inference
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T012',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'YOLO Patch-Based Inference',
  'Research on the Divide and Conquer algorithm and its applications in the YOLO object detection library, specifically applying patch-based inference for improved detection of small objects.',
  NULL, NULL,
  10, 0,
  'AI, Deep Learning, PyTorch',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor04@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526T013 — Demo Instructor 04 — Multi-modal Learning
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T013',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'Multi-modal Learning',
  'Multi-modal learning involves using multiple types of data or input modalities (e.g., text, images, audio) to train a model. The goal is to improve model performance and capability by leveraging complementary information from different data types.',
  NULL, NULL,
  10, 0,
  'AI, Deep Learning, PyTorch',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor04@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526T014 — Demo Instructor 04 — Diffusion Models
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T014',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'Diffusion Models in generative AI',
  'Diffusion Models play a significant role in generative AI, especially in the context of creating high-quality and realistic data such as images, text, and audio. Research focuses on understanding, implementing, and extending diffusion model architectures.',
  NULL, NULL,
  10, 0,
  'AI, Deep Learning, PyTorch',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor04@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526T015 — Demo Instructor 04 — EmerNeRF
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T015',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'EmerNeRF: Emergent Spatial-Temporal Scene Decomposition via Self-Supervision',
  'EmerNeRF is a self-supervised approach that utilizes neural fields for spatial-temporal decomposition, motion estimation, and the lifting of foundation features for dynamic scene understanding.',
  NULL, NULL,
  10, 0,
  'AI, Deep Learning, PyTorch',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor04@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526T016 — Demo Instructor 04 — DeepFM Model
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T016',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'DeepFM Model: combining Factorization Machines and Deep Neural Networks',
  'The DeepFM model combines Factorization Machines and Deep Neural Networks. Factorization Machines capture arbitrarily high-order feature interactions, while deep neural networks encode higher-order and more complex feature interactions at lower computational cost.',
  NULL, NULL,
  10, 0,
  'AI, Deep Learning, PyTorch',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor04@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526T017 — Demo Instructor 04 — Pattern Recognition: 1D Time-Series
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T017',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'Pattern Recognition: Applications in 1D Time-Series Data Analysis',
  'Research on pattern recognition techniques with applications in 1D time-series data analysis. Discuss specific problem domain with supervisor.',
  NULL, NULL,
  10, 0,
  'AI, Deep Learning, PyTorch',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor04@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526T018 — Demo Instructor 16 — Human activity recognition, Emotion recognition, Image-Text generation
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T018',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'Human activity recognition, virtual character visualization, emotion recognition, and image-text generation',
  'Research topics including: (1) Human activity recognition using machine learning; (2) Virtual character visualization and simulation; (3) Emotion recognition; (4) Image-text generation. Discuss specific topic with supervisor.',
  NULL, NULL,
  10, 0,
  'Java, Python, Deep Learning, Computer Vision, Natural Language Processing',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor16@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526T019 — Demo Instructor 02 (+ Demo Instructor 03) — Binary neural network classifier on-chip
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T019',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'On-chip real-time training of Binary Neural Network classifier circuit for waste classification',
  'Design and implement an on-chip real-time training system for a Binary Neural Network (BNN) classifier circuit targeting waste classification applications. Discuss specific implementation direction with supervisor.',
  NULL, NULL,
  10, 0,
  'VLSI design, FPGA',
  NULL,
  '[{"name": "Demo Instructor 03", "email": "instructor03@example.com"}]'::jsonb,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor02@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526T020 — Demo Instructor 11 — Deep learning in CV, image processing, multimedia generation
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T020',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'Deep learning in computer vision, image processing, computer graphics, and multimedia generation',
  'Topics related to using deep learning in computer vision, image processing, and computer graphics, particularly on multimedia generation. Deep learning techniques in other application fields are also welcome. Contact the supervisor to discuss and explore a specific direction.',
  NULL, NULL,
  10, 0,
  'Python, Deep Learning',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor11@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526T021 — Demo Instructor 05 — Applications using Large Language Models
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T021',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'Applications using Large Language Models',
  'Research and build intelligent systems powered by large language models, including chatbots, question-answering systems, and content summarization applications.',
  NULL, NULL,
  10, 0,
  'Python, Large Language Models',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor05@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526T022 — Demo Instructor 05 — Pattern Mining and AI/Machine Learning
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T022',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'Pattern Mining and AI/Machine Learning Applications',
  'Two research directions: (1) Pattern Mining — solving problems in data mining such as high-utility temporal patterns, spatial-temporal co-occurring patterns, clustering and classifying temporal patterns, and distributed solutions for temporal patterns in big time series; (2) AI/Machine Learning — applications related to artificial intelligence.',
  NULL, NULL,
  10, 0,
  'Python, C++, Java',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor05@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526T023 — Demo Instructor 18 — Computer Graphics, CV, Games, VR/AR, DSS, Recommendation Systems
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526T023',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'THESIS'::"TopicType",
  'Computer Graphics, Image Processing, Computer Vision, Games, VR/AR applications, Decision Support Systems, and Recommendation Systems',
  'Research and implementation topics spanning Computer Graphics, Image Processing, Computer Vision, game development, Virtual Reality and Augmented Reality applications, Decision Support Systems, smart web platforms, and Recommendation Systems. Machine learning and AI techniques are encouraged across all areas. Topics may come from the lecturer or be proposed by the student.',
  NULL, NULL,
  10, 0,
  'Programming languages (C++, Java, Python) and appropriate tools and techniques for implementation',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor18@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526C001 — Demo Instructor 06 — Student support systems
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526C001',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'CAPSTONE'::"TopicType",
  'Student support systems',
  'Design and build systems to support students in learning, including learning management features, progress tracking, and personalized assistance.',
  NULL, NULL,
  10, 0,
  'Web technologies',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor06@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526C002 — Demo Instructor 18 — Web Application Development (eCommerce, ERP, VR/AR, ML)
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526C002',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'CAPSTONE'::"TopicType",
  'Web Application Development (eCommerce, ERP, DSS, Expert System, Recommendation System) and Computer Graphics, Games, VR/AR, medical image processing, and Machine Learning',
  'Topics based on web application development (both front-end and back-end): eCommerce, business management, ERP, Decision Support Systems, Expert Systems, and Recommendation Systems. Also covers Computer Graphics, Games, VR & AR applications using Unity 3D, Web 3D, etc., image and medical image processing, and Machine Learning integration.',
  NULL, NULL,
  10, 0,
  'Java, C++ programming languages, DBMS',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor18@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526C003 — Demo Instructor 09 — Web Application Development or Game development
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526C003',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'CAPSTONE'::"TopicType",
  'Web Application Development or Game development',
  'Topics related to web application development or game development. Students are encouraged to discuss with the supervisor to define a specific topic.',
  NULL, NULL,
  10, 0,
  'Node.js, React, Go, C++, C#',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor09@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526C004 — Demo Instructor 09 + Demo Instructor 10 — MOOC platform development
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526C004',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'CAPSTONE'::"TopicType",
  'MOOC platform development: cooperative tools, interactive methods, AI chatbot, multi-language support, and log event analysis for open edX',
  'Five sub-topics for the open edX MOOC platform: (1) Development and experiment of cooperative tools for MOOC courses — build and test cooperative tools integrated with a real open edX system; (2) Development of online interactive methods for open learning resources; (3) Development of an AI chatbot for assisting online learners in MOOC courses; (4) Multi-language support (English, Vietnamese with caption and voice) for MOOC courses on open edX; (5) Investigation of emerging approaches for log event analysis — propose and test approaches for analyzing log event datasets.',
  NULL, NULL,
  10, 0,
  'Web development, open edX familiarity preferred',
  NULL,
  '[{"name": "Demo Instructor 10", "email": "instructor10@example.com"}]'::jsonb,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor09@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526C005 — Demo Instructor 19 — Web application / Computer Vision
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526C005',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'CAPSTONE'::"TopicType",
  'Web application or Computer Vision application',
  'Computer Vision application project or web application project. Topic direction to be discussed with supervisor.',
  NULL, NULL,
  10, 0,
  'Python, tools and techniques for web application development',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor19@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526C006 — Demo Instructor 17 — Web application
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526C006',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'CAPSTONE'::"TopicType",
  'Web application development',
  'Web application project. Students will design, develop, and deploy a full-stack web application. Specific topic to be discussed with the supervisor.',
  NULL, NULL,
  10, 0,
  'Java, Python, tools and techniques for web application development',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor17@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526C007 — Demo Instructor 13 — Web/mobile applications
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526C007',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'CAPSTONE'::"TopicType",
  'Web and mobile application development',
  'Development of web or mobile applications. Topic to be discussed with the supervisor.',
  NULL, NULL,
  10, 0,
  'Machine Learning, Deep Learning, Java, Python, C++',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor13@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;

-- S32526C008 — Demo Instructor 01 — LLM-Generated Alpha, Federated Learning for Healthcare, AI-Driven Image Animation
INSERT INTO pre_thesis_topics (
  id, "topicCode", "periodId", "topicType",
  title, description,
  "phase1Requirements", "phase2Requirements",
  "maxStudents", "currentStudents",
  prerequisites, "references", "extraInstructors",
  status, "templateId", "instructorId",
  "createdAt", "updatedAt"
) VALUES (
  gen_random_uuid(), 'S32526C008',
  (SELECT id FROM periods WHERE code = 'SEM3-2526'),
  'CAPSTONE'::"TopicType",
  'ML/AI specific topics: LLM-Generated Alpha for market forecasting, stock prediction, robust ASR for telecommunications, Federated Learning for healthcare, and AI-driven image animation',
  'Five specific applied ML/AI topics: (1) LLM-Generated Alpha for Long-Term Market Forecasting with LightGBM; (2) LLM-Generated Formulaic Alphas and Cross-Company Sentiment for Stock Prediction using XGBoost; (3) Robust low-latency Automatic Speech Recognition (ASR) for telecommunication environments; (4) Federated Learning for Privacy-Preserving AI in Healthcare Applications; (5) AI-Driven Image Animation: Transforming Static Images into Dynamic Visuals.',
  NULL, NULL,
  10, 0,
  'Machine Learning, Deep Learning, Python',
  NULL, NULL,
  'ACTIVE'::"TopicStatus", NULL,
  (SELECT id FROM users WHERE email = 'instructor01@example.com'),
  NOW(), NOW()
) ON CONFLICT ("topicCode") DO NOTHING;


-- =============================================================================
-- SECTION 2: DOMAIN ASSIGNMENTS
-- =============================================================================

-- S32526T001 — Recommender Systems, Data Mining, Information Retrieval, Machine Learning
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T001' AND d.name IN (
  'Recommender Systems', 'Data Mining', 'Information Retrieval', 'Machine Learning'
) ON CONFLICT DO NOTHING;

-- S32526T002 — Internet of Things, Mobile Computing, Machine Learning, Embedded Systems
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T002' AND d.name IN (
  'Internet of Things', 'Mobile Computing', 'Machine Learning', 'Embedded Systems'
) ON CONFLICT DO NOTHING;

-- S32526T003 — Machine Learning, Edge Computing, Embedded Systems, FPGA Design, Internet of Things, Deep Learning
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T003' AND d.name IN (
  'Machine Learning', 'Edge Computing', 'Embedded Systems', 'FPGA Design', 'Internet of Things', 'Deep Learning'
) ON CONFLICT DO NOTHING;

-- S32526T004 — Data Science, Data Analytics, Machine Learning
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T004' AND d.name IN (
  'Data Science', 'Data Analytics', 'Machine Learning'
) ON CONFLICT DO NOTHING;

-- S32526T005 — Computer Vision, Deep Learning, Image Classification, Object Detection
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T005' AND d.name IN (
  'Computer Vision', 'Deep Learning', 'Image Classification', 'Object Detection'
) ON CONFLICT DO NOTHING;

-- S32526T006 — Machine Learning, Knowledge Graphs, Recommender Systems, Graph Databases
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T006' AND d.name IN (
  'Machine Learning', 'Knowledge Graphs', 'Recommender Systems', 'Graph Databases'
) ON CONFLICT DO NOTHING;

-- S32526T007 — Data Mining, Machine Learning, Health Informatics, Predictive Analytics
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T007' AND d.name IN (
  'Data Mining', 'Machine Learning', 'Health Informatics', 'Predictive Analytics', 'Data Analytics'
) ON CONFLICT DO NOTHING;

-- S32526T008 — Deep Learning, Federated Learning, Large Language Models, Signal Processing, Natural Language Processing
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T008' AND d.name IN (
  'Deep Learning', 'Federated Learning', 'Large Language Models', 'Signal Processing', 'Natural Language Processing'
) ON CONFLICT DO NOTHING;

-- S32526T009 — Cybersecurity, Cryptography, Computer Networks, Authentication Systems
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T009' AND d.name IN (
  'Cybersecurity', 'Cryptography', 'Computer Networks', 'Authentication Systems'
) ON CONFLICT DO NOTHING;

-- S32526T010 — Software Engineering, Microservices, Blockchain, Natural Language Processing, Distributed Systems
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T010' AND d.name IN (
  'Software Engineering', 'Microservices', 'Blockchain', 'Natural Language Processing', 'Distributed Systems'
) ON CONFLICT DO NOTHING;

-- S32526T011 — Human-Computer Interaction, Embedded Systems, Signal Processing, Mobile Computing
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T011' AND d.name IN (
  'Human-Computer Interaction', 'Embedded Systems', 'Signal Processing', 'Mobile Computing'
) ON CONFLICT DO NOTHING;

-- S32526T012 — Computer Vision, Object Detection, Deep Learning
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T012' AND d.name IN (
  'Computer Vision', 'Object Detection', 'Deep Learning'
) ON CONFLICT DO NOTHING;

-- S32526T013 — Machine Learning, Deep Learning, Natural Language Processing
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T013' AND d.name IN (
  'Machine Learning', 'Deep Learning', 'Natural Language Processing'
) ON CONFLICT DO NOTHING;

-- S32526T014 — Generative AI, Deep Learning, Image Processing
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T014' AND d.name IN (
  'Generative AI', 'Deep Learning', 'Image Processing'
) ON CONFLICT DO NOTHING;

-- S32526T015 — Computer Vision, Deep Learning, 3D Vision
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T015' AND d.name IN (
  'Computer Vision', 'Deep Learning', '3D Vision'
) ON CONFLICT DO NOTHING;

-- S32526T016 — Deep Learning, Recommender Systems, Machine Learning
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T016' AND d.name IN (
  'Deep Learning', 'Recommender Systems', 'Machine Learning'
) ON CONFLICT DO NOTHING;

-- S32526T017 — Machine Learning, Deep Learning, Time Series Analysis, Signal Processing
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T017' AND d.name IN (
  'Machine Learning', 'Deep Learning', 'Time Series Analysis', 'Signal Processing'
) ON CONFLICT DO NOTHING;

-- S32526T018 — Computer Vision, Deep Learning, Natural Language Processing, Machine Learning
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T018' AND d.name IN (
  'Computer Vision', 'Deep Learning', 'Natural Language Processing', 'Machine Learning'
) ON CONFLICT DO NOTHING;

-- S32526T019 — Embedded Systems, FPGA Design, Deep Learning, Computer Vision
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T019' AND d.name IN (
  'Embedded Systems', 'FPGA Design', 'Deep Learning', 'Computer Vision'
) ON CONFLICT DO NOTHING;

-- S32526T020 — Computer Vision, Image Processing, Deep Learning, Generative AI, Computer Graphics
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T020' AND d.name IN (
  'Computer Vision', 'Image Processing', 'Deep Learning', 'Generative AI', 'Computer Graphics'
) ON CONFLICT DO NOTHING;

-- S32526T021 — Large Language Models, Natural Language Processing, Conversational AI
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T021' AND d.name IN (
  'Large Language Models', 'Natural Language Processing', 'Conversational AI'
) ON CONFLICT DO NOTHING;

-- S32526T022 — Data Mining, Machine Learning, Artificial Intelligence, Time Series Analysis
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T022' AND d.name IN (
  'Data Mining', 'Machine Learning', 'Artificial Intelligence', 'Time Series Analysis'
) ON CONFLICT DO NOTHING;

-- S32526T023 — Computer Graphics, Computer Vision, Image Processing, Virtual Reality, Augmented Reality, Artificial Intelligence
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526T023' AND d.name IN (
  'Computer Graphics', 'Computer Vision', 'Image Processing', 'Virtual Reality', 'Augmented Reality', 'Artificial Intelligence'
) ON CONFLICT DO NOTHING;

-- S32526C001 — Educational Technology, Web Technologies, Software Engineering
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526C001' AND d.name IN (
  'Educational Technology', 'Web Technologies', 'Software Engineering'
) ON CONFLICT DO NOTHING;

-- S32526C002 — Web Technologies, Software Engineering, Computer Graphics, Virtual Reality, Augmented Reality
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526C002' AND d.name IN (
  'Web Technologies', 'Software Engineering', 'Computer Graphics', 'Virtual Reality', 'Augmented Reality'
) ON CONFLICT DO NOTHING;

-- S32526C003 — Web Technologies, Software Engineering, Backend Engineering, Frontend Engineering
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526C003' AND d.name IN (
  'Web Technologies', 'Software Engineering', 'Backend Engineering', 'Frontend Engineering'
) ON CONFLICT DO NOTHING;

-- S32526C004 — Educational Technology, E-Learning, Web Technologies, Software Engineering
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526C004' AND d.name IN (
  'Educational Technology', 'E-Learning', 'Web Technologies', 'Software Engineering'
) ON CONFLICT DO NOTHING;

-- S32526C005 — Web Technologies, Computer Vision, Software Engineering
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526C005' AND d.name IN (
  'Web Technologies', 'Computer Vision', 'Software Engineering'
) ON CONFLICT DO NOTHING;

-- S32526C006 — Web Technologies, Software Engineering, Backend Engineering
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526C006' AND d.name IN (
  'Web Technologies', 'Software Engineering', 'Backend Engineering'
) ON CONFLICT DO NOTHING;

-- S32526C007 — Web Technologies, Mobile Computing, Software Engineering, Machine Learning
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526C007' AND d.name IN (
  'Web Technologies', 'Mobile Computing', 'Software Engineering', 'Machine Learning'
) ON CONFLICT DO NOTHING;

-- S32526C008 — Machine Learning, Deep Learning, Large Language Models, Federated Learning, Computer Vision
INSERT INTO pre_thesis_topic_domains ("topicId", "domainId")
SELECT t.id, d.id FROM pre_thesis_topics t, domains d
WHERE t."topicCode" = 'S32526C008' AND d.name IN (
  'Machine Learning', 'Deep Learning', 'Large Language Models', 'Federated Learning', 'Computer Vision'
) ON CONFLICT DO NOTHING;

COMMIT;
