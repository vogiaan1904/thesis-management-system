/**
 * Student ID Parser Utility - CSE HCMIU
 *
 * Parses student IDs in the format: ITMMPPBBXXX (e.g., ITCSIU22241)
 * - IT: Department code (2 chars) - always IT for CSE students
 * - MM: Major code (2 chars) - CS, IT, DS, CE, NE
 * - PP: Program type (2 chars) - IU, CQ, CN, etc.
 * - BB: Batch year (2 digits) - e.g., 22 for 2022
 * - XXX: Sequence number (3 digits)
 *
 * Example: ITCSIU22241 = IT dept + CS major + IU program + batch 22 + seq 241
 *
 * Note: This is CSE-specific, only recognizes IT majors
 */

export interface StudentIdInfo {
  isValid: boolean;
  department?: string;
  major?: string;
  majorCode?: string;
  program?: string;
  programCode?: string;
  batchYear?: number;
  sequenceNumber?: string;
  errorMessage?: string;
}

// CSE Major mappings (IT department only)
const CSE_MAJOR_MAP: Record<string, string> = {
  // IT - Information Technology (CSE majors only)
  IT: 'Công nghệ thông tin (Information Technology)',
  CS: 'Khoa học máy tính (Computer Science)',
  DS: 'Khoa học dữ liệu (Data Science)',
  CE: 'Kỹ thuật máy tính (Computer Engineering)',
  NE: 'Kỹ thuật mạng (Network Engineering)',
};

// Program type mappings
const PROGRAM_MAP: Record<string, string> = {
  IU: 'Chính quy (Regular)', // International University standard
  WE: 'Liên thông (Articulation)', // Work-Experience pathway
  PT: 'Bán thời gian (Part-time)', // Part-time
  CQ: 'Chính quy (Regular)', // Chính quy
  CN: 'Chất lượng cao (High Quality)', // Chất lượng cao
  B2: 'Bằng 2 (Second Degree)', // Bằng 2
  SN: 'Song ngữ (Bilingual)', // Song ngữ
  VH: 'Vừa làm vừa học (Part-time)', // VLVH - Vừa làm vừa học
  TX: 'Từ xa (Distance)', // Từ xa
};

/**
 * Parse a CSE student ID to extract major and program information
 * @param studentId - Student ID in format ITMMPPBBXXX (e.g., ITCSIU22241)
 * @returns StudentIdInfo object with parsed information
 */
export function parseStudentId(
  studentId: string | undefined | null,
): StudentIdInfo {
  if (!studentId) {
    return { isValid: false, errorMessage: 'Student ID is required' };
  }

  const upperStudentId = studentId.toUpperCase().trim();

  // Validate length: IT(2) + MM(2) + PP(2) + BB(2) + XXX(3) = 11 chars
  if (upperStudentId.length !== 11) {
    return {
      isValid: false,
      errorMessage: `Invalid student ID length. Expected 11 characters (e.g., ITCSIU22241), got ${upperStudentId.length}`,
    };
  }

  // Extract parts
  const department = upperStudentId.substring(0, 2);
  const majorCode = upperStudentId.substring(2, 4);
  const programCode = upperStudentId.substring(4, 6);
  const batchStr = upperStudentId.substring(6, 8);
  const sequenceNumber = upperStudentId.substring(8, 11);

  // Validate department (must be IT)
  if (department !== 'IT') {
    return {
      isValid: false,
      errorMessage: `Invalid department code: ${department}. Must be 'IT' for CSE students`,
    };
  }

  // Validate major
  const major = CSE_MAJOR_MAP[majorCode];
  if (!major) {
    return {
      isValid: false,
      errorMessage: `Invalid major code: ${majorCode}. Valid codes: ${Object.keys(CSE_MAJOR_MAP).join(', ')}`,
    };
  }

  // Validate program
  const program = PROGRAM_MAP[programCode];
  if (!program) {
    return {
      isValid: false,
      errorMessage: `Invalid program code: ${programCode}. Valid codes: ${Object.keys(PROGRAM_MAP).join(', ')}`,
    };
  }

  // Validate batch year (must be 2 digits)
  if (!/^\d{2}$/.test(batchStr)) {
    return {
      isValid: false,
      errorMessage: `Invalid batch year: ${batchStr}. Must be 2 digits (e.g., 22 for 2022)`,
    };
  }

  // Validate sequence number (must be 3 digits)
  if (!/^\d{3}$/.test(sequenceNumber)) {
    return {
      isValid: false,
      errorMessage: `Invalid sequence number: ${sequenceNumber}. Must be 3 digits`,
    };
  }

  const batchYear = 2000 + parseInt(batchStr, 10);

  return {
    isValid: true,
    department,
    major,
    majorCode,
    program,
    programCode,
    batchYear,
    sequenceNumber,
  };
}

/**
 * Extract student ID from email address
 * @param email - Email in format ITITIU20001@student.hcmiu.edu.vn
 * @returns Student ID or null if not found
 */
export function extractStudentIdFromEmail(
  email: string | undefined | null,
): string | null {
  if (!email) return null;

  // Extract the part before @ symbol
  const atIndex = email.indexOf('@');
  if (atIndex === -1) return null;

  const localPart = email.substring(0, atIndex);

  // Check if it looks like a student ID (starts with letters, followed by numbers)
  if (/^[A-Za-z]{4,6}\d+$/.test(localPart)) {
    return localPart.toUpperCase();
  }

  return null;
}

/**
 * Get short major name (extract the English part from parentheses)
 */
export function getShortMajorName(info: StudentIdInfo): string | null {
  if (!info.isValid || !info.major) return null;

  // Extract the English name from parentheses
  const match = info.major.match(/\(([^)]+)\)/);
  if (match) {
    return match[1];
  }

  return info.major;
}

/**
 * Validate student ID format
 * @param studentId - Student ID to validate
 * @returns true if valid, false otherwise
 */
export function isValidStudentId(
  studentId: string | undefined | null,
): boolean {
  return parseStudentId(studentId).isValid;
}

/**
 * Get validation error message for student ID
 * @param studentId - Student ID to validate
 * @returns error message if invalid, undefined if valid
 */
export function getStudentIdValidationError(
  studentId: string | undefined | null,
): string | undefined {
  const result = parseStudentId(studentId);
  return result.isValid ? undefined : result.errorMessage;
}
