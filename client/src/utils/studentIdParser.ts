/**
 * Student ID Parser Utility
 *
 * Parses student IDs in the format: DDMMPPYYYY (e.g., ITITIU20001)
 * - DD: Department code (2 chars)
 * - MM: Major code (2 chars)
 * - PP: Program type (2 chars)
 * - YYYY+: Year and sequence number
 */

export interface StudentIdInfo {
  department: string;
  departmentCode: string;
  major: string;
  majorCode: string;
  program: string;
  programCode: string;
  year?: string;
}

// Department and Major mappings based on the 4-character code (DDMM)
const DEPARTMENT_MAJOR_MAP: Record<string, { department: string; major: string }> = {
  // BA - Business/Management
  'BABA': { department: 'Business Administration', major: 'Quản trị kinh doanh (Business Administration)' },

  // BE - Biomedical Engineering
  'BEBE': { department: 'Biomedical Engineering', major: 'Kỹ thuật y sinh (Biomedical Engineering)' },

  // BT - Biotechnology/Biology/Chemistry
  'BTBT': { department: 'Biotechnology', major: 'Công nghệ sinh học (Biotechnology)' },
  'BTFT': { department: 'Biotechnology', major: 'Công nghệ thực phẩm (Food Technology)' },
  'BTBC': { department: 'Biotechnology', major: 'Hóa học (Chemistry/Biochemistry)' },

  // SE - Aerospace Engineering
  'SESE': { department: 'Aerospace Engineering', major: 'Kỹ thuật không gian (Aerospace Engineering)' },

  // CE - Civil Engineering
  'CECE': { department: 'Civil Engineering', major: 'Kỹ thuật xây dựng (Civil Engineering)' },
  'CECM': { department: 'Civil Engineering', major: 'Quản lý xây dựng (Construction Management)' },

  // FA - Finance/Accounting
  'FAFB': { department: 'Finance & Accounting', major: 'Tài chính - Ngân hàng (Finance-Banking)' },
  'FAAC': { department: 'Finance & Accounting', major: 'Kế toán (Accounting)' },

  // MA - Mathematics
  'MAMA': { department: 'Mathematics', major: 'Toán ứng dụng (Applied Mathematics)' },

  // IE - Industrial Engineering
  'IELS': { department: 'Industrial Engineering', major: 'Logistics và Quản lý chuỗi cung ứng (Logistics)' },
  'IEIE': { department: 'Industrial Engineering', major: 'Kỹ thuật hệ thống công nghiệp (Industrial Systems Engineering)' },

  // EN - English/Languages
  'ENEN': { department: 'English', major: 'Ngôn ngữ Anh (English)' },

  // IT - Information Technology
  'ITIT': { department: 'Information Technology', major: 'Công nghệ thông tin (Information Technology)' },
  'ITCS': { department: 'Information Technology', major: 'Khoa học máy tính (Computer Science)' },
  'ITDS': { department: 'Information Technology', major: 'Khoa học dữ liệu (Data Science)' },

  // CH - Chemical Engineering
  'CHCE': { department: 'Chemical Engineering', major: 'Kỹ thuật hóa học (Chemical Engineering)' },
  'CHEV': { department: 'Chemical Engineering', major: 'Kỹ thuật môi trường (Environmental Engineering)' },

  // EE - Electrical & Electronics Engineering
  'EEAC': { department: 'Electrical & Electronics Engineering', major: 'Kỹ thuật điều khiển và tự động hóa (Automation & Control)' },
  'EEEE': { department: 'Electrical & Electronics Engineering', major: 'Kỹ thuật điện tử - viễn thông (Electronics-Telecommunications)' },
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
 * Parse a student ID to extract department, major, and program information
 * @param studentId - Student ID in format DDMMPPYYYY (e.g., ITITIU20001)
 * @returns StudentIdInfo object with parsed information, or null if invalid
 */
export function parseStudentId(studentId: string | undefined | null): StudentIdInfo | null {
  if (!studentId || studentId.length < 8) {
    return null;
  }

  // Extract parts: first 4 chars = department+major, next 2 = program, rest = year+seq
  const deptMajorCode = studentId.substring(0, 4).toUpperCase();
  const programCode = studentId.substring(4, 6).toUpperCase();
  const yearPart = studentId.substring(6);

  // Look up department and major
  const deptMajor = DEPARTMENT_MAJOR_MAP[deptMajorCode];
  if (!deptMajor) {
    // Unknown code - return generic info
    return {
      department: deptMajorCode.substring(0, 2),
      departmentCode: deptMajorCode.substring(0, 2),
      major: deptMajorCode,
      majorCode: deptMajorCode,
      program: PROGRAM_MAP[programCode] || programCode,
      programCode: programCode,
      year: yearPart.substring(0, 2),
    };
  }

  // Look up program type
  const program = PROGRAM_MAP[programCode] || programCode;

  return {
    department: deptMajor.department,
    departmentCode: deptMajorCode.substring(0, 2),
    major: deptMajor.major,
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
 * Get display-friendly department name (short version)
 */
export function getShortDepartmentName(info: StudentIdInfo | null): string {
  if (!info) return 'Unknown';

  const shortNames: Record<string, string> = {
    'Information Technology': 'IT',
    'Business Administration': 'BA',
    'Biomedical Engineering': 'BME',
    'Biotechnology': 'BT',
    'Aerospace Engineering': 'AE',
    'Civil Engineering': 'CE',
    'Finance & Accounting': 'FA',
    'Mathematics': 'MATH',
    'Industrial Engineering': 'IE',
    'English': 'ENG',
    'Chemical Engineering': 'ChE',
    'Electrical & Electronics Engineering': 'EE',
  };

  return shortNames[info.department] || info.departmentCode;
}

/**
 * Get display-friendly major name (Vietnamese, short version)
 */
export function getShortMajorName(info: StudentIdInfo | null): string {
  if (!info) return 'Unknown';

  // Extract the Vietnamese abbreviation from the major string
  const match = info.major.match(/\(([^)]+)\)/);
  if (match) {
    return match[1]; // Returns the part in parentheses
  }

  return info.major;
}
