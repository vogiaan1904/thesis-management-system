export interface ExtraInstructorData {
  name: string;
  title?: string;
  email?: string;
  phone?: string;
  company?: string;
  position?: string;
  university?: string;
  department?: string;
  specialization?: string;
  type: 'internal' | 'industry' | 'external-university';
}

export interface TopicRegistrationFormData {
  // Student Information
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentProgram: string;
  studentProgramLabel: string;

  // Topic Information
  topicCode: string;
  topicTitleVn: string;
  topicTitleEn?: string;
  topicType: string;
  topicTypeLabel: string;
  topicDescription: string;

  // Thesis Project Details
  thesisTitle?: string;
  thesisGoals?: string;
  thesisRequirements?: string;
  teamMember2Id?: string;
  teamMember2Name?: string;
  hasTeamMember: boolean;

  // Main Instructor
  instructorName: string;
  instructorEmail: string;
  instructorTitle?: string;

  // Extra Instructors
  extraInstructors: ExtraInstructorData[];
  hasExtraInstructors: boolean;

  // Period/Registration Information
  periodCode: string;
  periodName: string;
  academicYear: string;
  registrationDate: string;
  generatedAt: string;
}
