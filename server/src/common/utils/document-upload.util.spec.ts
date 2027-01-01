import { BadRequestException } from '@nestjs/common';
import { documentUploadOptions } from './document-upload.util';

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

function check(mimetype: string, originalname: string) {
  const callback = jest.fn();
  documentUploadOptions.fileFilter(
    {},
    { mimetype, originalname } as any,
    callback,
  );
  const [error, accepted] = callback.mock.calls[0];
  return { error, accepted };
}

describe('documentUploadOptions', () => {
  it.each([
    ['application/pdf', 'thesis.pdf'],
    ['application/pdf', 'THESIS.PDF'],
    [DOCX_MIME, 'thesis.docx'],
    ['application/msword', 'thesis.doc'],
  ])('should accept %s named %s', (mimetype, name) => {
    expect(check(mimetype, name)).toEqual({ error: null, accepted: true });
  });

  it.each([
    ['a PDF type with an .exe name', 'application/pdf', 'malware.exe'],
    ['a .pdf name with an HTML type', 'text/html', 'page.pdf'],
  ])('should reject %s as a bad request', (_case, mimetype, name) => {
    const { error, accepted } = check(mimetype, name);

    expect(accepted).toBe(false);
    expect(error).toBeInstanceOf(BadRequestException);
  });
});
