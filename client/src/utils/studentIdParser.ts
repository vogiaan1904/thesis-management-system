/**
 * Student ID Parser Utility - CSE HCMIU
 *
 * Parses student IDs in the format: DDMMPPYYYY (e.g., ITITIU20001)
 * - DD: Department code (2 chars) - always IT for CSE students
 * - MM: Major code (2 chars)
 * - PP: Program type (2 chars)
 * - YYYY+: Year and sequence number
 *
 * Note: This is CSE-specific, only recognizes IT majors
 */

export interface StudentIdInfo {
  major: string;
  majorCode: string;
  program: string;
  programCode: string;
  year?: string;
}

// CSE Major mappings (IT department only)
const CSE_MAJOR_MAP: Record<string, string> = {
  'ITIT': 'Công nghệ thông tin (Information Technology)',
  'ITCS': 'Khoa học máy tính (Computer Science)',
  'ITDS': 'Khoa học dữ liệu (Data Science)',
};

// Program type mappings
const PROGRAM_MAP: Record<string, string> = {
  'IU': 'Chính quy (Regular)',           // International University standard
  'WE': 'Liên thông (Articulation)',     // Work-Experience pathway
  'PT': 'Bán thời gian (Part-time)',     // Part-time
  'CQ': 'Chính quy (Regular)',           // Chính quy
  'CN': 'Chất lượng cao (High Quality)', // Chất lượng cao
  'B2': 'Bằng 2 (Second Degree)',        // Bằng 2
  'SN': 'Song ngữ (Bilingual)',          // Song ngữ
  'VH': 'Vừa làm vừa học (Part-time)',   // VLVH - Vừa làm vừa học
  'TX': 'Từ xa (Distance)',              // Từ xa
};

/**
 * Parse a CSE student ID to extract major and program information
 * @param studentId - Student ID in format DDMMPPYYYY (e.g., ITITIU20001)
 * @returns StudentIdInfo object with parsed information, or null if invalid or not CSE
 */
export function parseStudentId(studentId: string | undefined | null): StudentIdInfo | null {
  if (!studentId || studentId.length < 8) {
    return null;
  }

  // Extract parts: first 4 chars = department+major, next 2 = program, rest = year+seq
  const deptMajorCode = studentId.substring(0, 4).toUpperCase();
  const programCode = studentId.substring(4, 6).toUpperCase();
  const yearPart = studentId.substring(6);

  // Look up CSE major
  const major = CSE_MAJOR_MAP[deptMajorCode];
  if (!major) {
    // Not a recognized CSE major - return null
    return null;
  }

  // Look up program type
  const program = PROGRAM_MAP[programCode] || programCode;

  return {
    major: major,
    majorCode: deptMajorCode,
    program: program,
    programCode: programCode,
    year: yearPart.substring(0, 2),
  };
}

/**
 * Extract student ID from email address
 * @param email - Email in format ITITIU20001@student.hcmiu.edu.vn
 * @returns Student ID or null if not found
 */
export function extractStudentIdFromEmail(email: string | undefined | null): string | null {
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
export function getShortMajorName(info: StudentIdInfo | null): string | null {
  if (!info) return null;

  // Extract the English name from parentheses
  const match = info.major.match(/\(([^)]+)\)/);
  if (match) {
    return match[1];
  }

  return info.major;
}

/**
 * Get short department name - CSE HCMIU specific
 * Always returns 'CSE' for valid IT student IDs
 */
export function getShortDepartmentName(): string {
  // Always return CSE since this is CSE-only system
  return 'CSE';
}
