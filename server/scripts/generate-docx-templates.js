/**
 * Generates supervisor-grade.docx and reviewer-grade.docx template files
 * for use with docxtemplater. Run with:
 *   node scripts/generate-docx-templates.js
 */

const PizZip = require('pizzip');
const path = require('path');
const fs = require('fs');

const OUT_DIR = path.join(__dirname, '..', 'docs', 'export_templates');
fs.mkdirSync(OUT_DIR, { recursive: true });

// ─── Grading criteria definitions ────────────────────────────────────────────
const CRITERIA = [
  { index: 1, max: 15, description: 'Research problem understanding & literature review' },
  { index: 2, max: 10, description: 'Problem formulation & realistic constraints' },
  { index: 3, max: 20, description: 'Methods, tools & instrumentation' },
  { index: 4, max: 20, description: 'Results meet/exceed objectives' },
  { index: 5, max: 10, description: 'Evaluation of validity/reliability' },
  { index: 6, max: 10, description: 'Significance & applicability' },
  { index: 7, max: 15, description: 'Oral presentation & defense' },
];

// ─── XML helpers ─────────────────────────────────────────────────────────────

function bold(text) {
  return `<w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${text}</w:t></w:r>`;
}

function normal(text) {
  return `<w:r><w:t xml:space="preserve">${text}</w:t></w:r>`;
}

function para(...runs) {
  return `<w:p>${runs.join('')}</w:p>`;
}

function spacePara() {
  return `<w:p><w:pPr><w:spacing w:after="120"/></w:pPr></w:p>`;
}

function heading(text) {
  return `<w:p>
    <w:pPr>
      <w:jc w:val="center"/>
      <w:rPr><w:b/><w:sz w:val="28"/></w:rPr>
    </w:pPr>
    <w:r><w:rPr><w:b/><w:sz w:val="28"/></w:rPr><w:t>${text}</w:t></w:r>
  </w:p>`;
}

function subheading(text) {
  return `<w:p>
    <w:pPr><w:jc w:val="center"/></w:pPr>
    ${bold(text)}
  </w:p>`;
}

function labelValue(label, placeholder) {
  return para(bold(`${label}: `), normal(`{${placeholder}}`));
}

// Table cell helper
function tc(content, bold = false, width = null, shade = null) {
  const widthXml = width ? `<w:tcW w:w="${width}" w:type="dxa"/>` : '';
  const shadeXml = shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${shade}"/>` : '';
  const textRun = bold
    ? `<w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${content}</w:t></w:r>`
    : `<w:r><w:t xml:space="preserve">${content}</w:t></w:r>`;
  return `<w:tc>
    <w:tcPr>${widthXml}${shadeXml}<w:tcBorders>
      <w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/>
      <w:left w:val="single" w:sz="4" w:space="0" w:color="000000"/>
      <w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/>
      <w:right w:val="single" w:sz="4" w:space="0" w:color="000000"/>
    </w:tcBorders></w:tcPr>
    <w:p><w:r>${bold ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${content}</w:t></w:r></w:p>
  </w:tc>`;
}

function tcCenter(content, isBold = false, width = null) {
  const widthXml = width ? `<w:tcW w:w="${width}" w:type="dxa"/>` : '';
  return `<w:tc>
    <w:tcPr>${widthXml}<w:tcBorders>
      <w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/>
      <w:left w:val="single" w:sz="4" w:space="0" w:color="000000"/>
      <w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/>
      <w:right w:val="single" w:sz="4" w:space="0" w:color="000000"/>
    </w:tcBorders></w:tcPr>
    <w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r>${isBold ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${content}</w:t></w:r></w:p>
  </w:tc>`;
}

function tableRow(...cells) {
  return `<w:tr>${cells.join('')}</w:tr>`;
}

function criteriaTable() {
  const headerRow = tableRow(
    tcCenter('#', true, 400),
    tc('Criterion', true, 4800),
    tcCenter('Max', true, 700),
    tcCenter('Score', true, 700),
  );

  const rows = CRITERIA.map(c =>
    tableRow(
      tcCenter(String(c.index), false, 400),
      tc(c.description, false, 4800),
      tcCenter(String(c.max), false, 700),
      tcCenter(`{criteria-${c.index}-grade}`, false, 700),
    )
  );

  const totalRow = tableRow(
    tcCenter('', false, 400),
    tc('Total', true, 4800),
    tcCenter('100', true, 700),
    tcCenter('{total-grade}', true, 700),
  );

  return `<w:tbl>
    <w:tblPr>
      <w:tblStyle w:val="TableGrid"/>
      <w:tblW w:w="6600" w:type="dxa"/>
      <w:tblBorders>
        <w:insideH w:val="single" w:sz="4" w:space="0" w:color="000000"/>
        <w:insideV w:val="single" w:sz="4" w:space="0" w:color="000000"/>
      </w:tblBorders>
    </w:tblPr>
    ${headerRow}
    ${rows.join('\n    ')}
    ${totalRow}
  </w:tbl>`;
}

function signatureSection(graderLabel) {
  return `
  ${spacePara()}
  ${para(bold('Comment: '), normal('{comment}'))}
  ${spacePara()}
  ${spacePara()}
  <w:p>
    <w:pPr><w:jc w:val="right"/></w:pPr>
    <w:r><w:t xml:space="preserve">Ho Chi Minh City, .................................</w:t></w:r>
  </w:p>
  <w:p>
    <w:pPr><w:jc w:val="right"/></w:pPr>
    ${bold(graderLabel)}
  </w:p>
  <w:p>
    <w:pPr><w:jc w:val="right"/></w:pPr>
    <w:r><w:rPr><w:i/></w:rPr><w:t>(Sign and write full name)</w:t></w:r>
  </w:p>
  ${spacePara()}
  ${spacePara()}
  ${spacePara()}
  <w:p>
    <w:pPr><w:jc w:val="right"/></w:pPr>
    <w:r><w:t xml:space="preserve">(Signature)</w:t></w:r>
  </w:p>
  `;
}

// ─── Full document XML ────────────────────────────────────────────────────────

function buildDocumentXml({ title, graderLabel, graderPlaceholder }) {
  const body = [
    heading('INTERNATIONAL UNIVERSITY — VIETNAM NATIONAL UNIVERSITY HCM'),
    subheading('SCHOOL OF COMPUTER SCIENCE AND ENGINEERING'),
    spacePara(),
    heading(title.toUpperCase()),
    spacePara(),
    labelValue('Student Name', 'student-full-name'),
    labelValue('Student ID', 'student-id'),
    labelValue('Thesis Title', 'thesis-title'),
    labelValue(graderLabel, graderPlaceholder),
    spacePara(),
    criteriaTable(),
    signatureSection(graderLabel),
  ].join('\n');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document
  xmlns:wpc="http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas"
  xmlns:cx="http://schemas.microsoft.com/office/drawing/2014/chartex"
  xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
  xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"
  xmlns:v="urn:schemas-microsoft-com:vml"
  xmlns:wp14="http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing"
  xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
  xmlns:w10="urn:schemas-microsoft-com:office:word"
  xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
  xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"
  xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml"
  xmlns:w16cid="http://schemas.microsoft.com/office/word/2016/wordml/cid"
  xmlns:w16se="http://schemas.microsoft.com/office/word/2015/wordml/symex"
  xmlns:wpg="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup"
  xmlns:wpi="http://schemas.microsoft.com/office/word/2010/wordprocessingInk"
  xmlns:wne="http://schemas.microsoft.com/office/word/2006/wordml"
  xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"
  mc:Ignorable="w14 w15 w16se w16cid wp14">
  <w:body>
    ${body}
    <w:sectPr>
      <w:pgSz w:w="12240" w:h="15840"/>
      <w:pgMar w:top="1440" w:right="1080" w:bottom="1440" w:left="1440"
               w:header="720" w:footer="720" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;
}

// ─── Minimal DOCX structure ───────────────────────────────────────────────────

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml"
    ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml"
    ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/settings.xml"
    ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>
</Types>`;

const RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1"
    Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument"
    Target="word/document.xml"/>
</Relationships>`;

const WORD_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1"
    Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles"
    Target="styles.xml"/>
  <Relationship Id="rId2"
    Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings"
    Target="settings.xml"/>
</Relationships>`;

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
          xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman"
                  w:hAnsi="Times New Roman" w:cs="Times New Roman"/>
        <w:sz w:val="24"/>
        <w:szCs w:val="24"/>
      </w:rPr>
    </w:rPrDefault>
  </w:docDefaults>
  <w:style w:type="table" w:styleId="TableGrid">
    <w:name w:val="Table Grid"/>
    <w:tblPr>
      <w:tblBorders>
        <w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/>
        <w:left w:val="single" w:sz="4" w:space="0" w:color="000000"/>
        <w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/>
        <w:right w:val="single" w:sz="4" w:space="0" w:color="000000"/>
        <w:insideH w:val="single" w:sz="4" w:space="0" w:color="000000"/>
        <w:insideV w:val="single" w:sz="4" w:space="0" w:color="000000"/>
      </w:tblBorders>
    </w:tblPr>
  </w:style>
</w:styles>`;

const SETTINGS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:defaultTabStop w:val="720"/>
</w:settings>`;

// ─── Build and write ──────────────────────────────────────────────────────────

function buildDocx(documentXml) {
  const zip = new PizZip();
  zip.file('[Content_Types].xml', CONTENT_TYPES);
  zip.file('_rels/.rels', RELS);
  zip.file('word/_rels/document.xml.rels', WORD_RELS);
  zip.file('word/document.xml', documentXml);
  zip.file('word/styles.xml', STYLES);
  zip.file('word/settings.xml', SETTINGS);
  return zip.generate({ type: 'nodebuffer', compression: 'DEFLATE' });
}

// Supervisor template
const supervisorXml = buildDocumentXml({
  title: 'Supervisor Grade Assessment Form',
  graderLabel: 'Supervisor',
  graderPlaceholder: 'supervisor-name',
});
const supervisorBuf = buildDocx(supervisorXml);
fs.writeFileSync(path.join(OUT_DIR, 'supervisor-grade.docx'), supervisorBuf);
console.log('Created supervisor-grade.docx');

// Reviewer template
const reviewerXml = buildDocumentXml({
  title: 'Reviewer Grade Assessment Form',
  graderLabel: 'Reviewer',
  graderPlaceholder: 'reviewer-name',
});
const reviewerBuf = buildDocx(reviewerXml);
fs.writeFileSync(path.join(OUT_DIR, 'reviewer-grade.docx'), reviewerBuf);
console.log('Created reviewer-grade.docx');

console.log('Done — templates written to docs/export_templates/');
