# Document Templates

This directory contains DOCX templates for generating documents using docxtemplater.

## How to Use

1. Create your template using Microsoft Word (.docx format)
2. Use placeholders in the format: `{variableName}`
3. For loops, use: `{#arrayName}...content...{/arrayName}`
4. For conditionals, use: `{#condition}...content...{/condition}`
5. Save the template file in this directory

## Topic Registration Form Template

**Required filename:** `topic-registration.docx`

### Available Placeholders

#### Student Information
- `{studentId}` - Student ID
- `{studentName}` - Full name
- `{studentEmail}` - Email address
- `{studentProgram}` - Program code (CQ, CN, etc.)
- `{studentProgramLabel}` - Program label in Vietnamese

#### Topic Information
- `{topicCode}` - Topic code (e.g., SEM1-2526-DCLV-010)
- `{topicTitleVn}` - Topic title in Vietnamese
- `{topicTitleEn}` - Topic title in English (optional)
- `{topicType}` - Topic type code (DCLV, DACN, etc.)
- `{topicTypeLabel}` - Topic type label in Vietnamese
- `{topicDescription}` - Topic description

#### Thesis Project Details
- `{thesisTitle}` - Specific thesis project title
- `{thesisGoals}` - Thesis goals and objectives
- `{thesisRequirements}` - Agreed requirements and deliverables
- `{teamMember2Id}` - Second team member student ID (optional)
- `{teamMember2Name}` - Second team member full name (optional)
- `{hasTeamMember}` - Boolean flag for conditional team member section

#### Main Instructor
- `{instructorName}` - Instructor's full name
- `{instructorEmail}` - Instructor's email
- `{instructorTitle}` - Instructor's title (optional)

#### Extra Instructors (Loop)
```
{#hasExtraInstructors}
{#extraInstructors}
  - Name: {name}
  - Title: {title}
  - Email: {email}
  - Phone: {phone}
  - Type: {type}

  For Industry Advisors:
  - Company: {company}
  - Position: {position}

  For External University Advisors:
  - University: {university}
  - Department: {department}

  - Specialization: {specialization}
{/extraInstructors}
{/hasExtraInstructors}
```

#### Period/Registration Information
- `{periodCode}` - Period code (e.g., SEM1-2526)
- `{periodName}` - Period name in Vietnamese
- `{academicYear}` - Academic year (e.g., 2024-2025)
- `{registrationDate}` - Date when student applied
- `{generatedAt}` - Date when document was generated

### Example Template Structure

```
CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
Độc lập - Tự do - Hạnh phúc

PHIẾU ĐĂNG KÝ ĐỀ TÀI

1. Thông tin sinh viên:
   - MSSV: {studentId}
   - Họ và tên: {studentName}
   - Email: {studentEmail}
   - Hệ đào tạo: {studentProgramLabel}

2. Thông tin đề tài:
   - Mã đề tài: {topicCode}
   - Loại đề tài: {topicTypeLabel}
   - Tên đề tài (tiếng Việt): {topicTitleVn}
   - Tên đề tài (tiếng Anh): {topicTitleEn}
   - Mô tả: {topicDescription}

3. Thông tin đề tài cụ thể (Thesis Project):
   - Tên đề tài: {thesisTitle}
   - Mục tiêu: {thesisGoals}
   - Yêu cầu: {thesisRequirements}
{#hasTeamMember}
   - Thành viên nhóm 2: {teamMember2Name} (MSSV: {teamMember2Id})
{/hasTeamMember}

4. Giảng viên hướng dẫn chính:
   - Họ và tên: {instructorName}
   - Email: {instructorEmail}

{#hasExtraInstructors}
5. Giảng viên hướng dẫn phụ / Cố vấn:
{#extraInstructors}
   - Họ và tên: {title} {name}
   - Email: {email}
   - Loại: {type}
   {#company}- Công ty: {company}{/company}
   {#position}- Vị trí: {position}{/position}
   {#university}- Trường: {university}{/university}
   {#department}- Khoa: {department}{/department}

{/extraInstructors}
{/hasExtraInstructors}

Ngày đăng ký: {registrationDate}
Ngày tạo phiếu: {generatedAt}
Học kỳ: {periodName} ({academicYear})
```

## Notes

- Empty/null values will be rendered as empty strings
- Conditional sections only render if the condition is truthy
- Loop sections iterate over arrays
- For nested conditionals within loops, use the field name directly (e.g., `{#company}`)
