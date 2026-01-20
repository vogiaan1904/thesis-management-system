import * as fs from 'fs';
import * as path from 'path';
import Docxtemplater from 'docxtemplater';
import PizZip from 'pizzip';

export class DocxGenerator {
  /**
   * Generate a DOCX file from a template
   * @param templateName - Name of template file in templates/documents directory
   * @param data - Data object to populate template placeholders
   * @returns Buffer containing the generated DOCX file
   */
  static generate(templateName: string, data: Record<string, any>): Buffer {
    try {
      // Construct template path
      const templatePath = path.join(
        process.cwd(),
        'templates',
        'documents',
        templateName,
      );

      // Check if template exists
      if (!fs.existsSync(templatePath)) {
        throw new Error(`Template file not found: ${templatePath}`);
      }

      // Load template file
      const content = fs.readFileSync(templatePath, 'binary');

      // Create zip from template
      const zip = new PizZip(content);

      // Create docxtemplater instance
      const doc = new Docxtemplater(zip, {
        paragraphLoop: true,
        linebreaks: true,
        nullGetter: () => '', // Return empty string for null/undefined values
      });

      // Render the document with data
      doc.render(data);

      // Generate buffer
      const buffer = doc.getZip().generate({
        type: 'nodebuffer',
        compression: 'DEFLATE',
      });

      return buffer;
    } catch (error) {
      if (error.properties && error.properties.errors) {
        // Docxtemplater-specific error
        const errorMessages = error.properties.errors
          .map((err: any) => {
            return `${err.name}: ${err.message} at ${err.properties.id}`;
          })
          .join(', ');
        throw new Error(`Template rendering error: ${errorMessages}`);
      }
      throw error;
    }
  }

  /**
   * Check if a template file exists
   * @param templateName - Name of template file
   * @returns Boolean indicating if template exists
   */
  static templateExists(templateName: string): boolean {
    const templatePath = path.join(
      process.cwd(),
      'templates',
      'documents',
      templateName,
    );
    return fs.existsSync(templatePath);
  }

  /**
   * List all available template files
   * @returns Array of template filenames
   */
  static listTemplates(): string[] {
    const templatesDir = path.join(process.cwd(), 'templates', 'documents');

    if (!fs.existsSync(templatesDir)) {
      return [];
    }

    return fs
      .readdirSync(templatesDir)
      .filter((file) => file.endsWith('.docx'));
  }
}
