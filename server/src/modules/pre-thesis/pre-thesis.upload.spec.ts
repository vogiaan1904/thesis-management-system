// We exercise the upload fileFilter logic directly as a pure function,
// mirroring the dual MIME + extension check enforced in the controller.

function makeFileFilter() {
  const allowedMimes = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
  ];
  const allowedExtensions = /\.(pdf|docx|doc)$/i;

  return (
    _req: unknown,
    file: { mimetype: string; originalname: string },
    callback: (err: Error | null, accept: boolean) => void,
  ) => {
    const mimeOk = allowedMimes.includes(file.mimetype);
    const extOk = allowedExtensions.test(file.originalname);
    if (mimeOk && extOk) {
      callback(null, true);
    } else {
      callback(new Error('Only PDF and DOCX files are allowed'), false);
    }
  };
}

describe('pre-thesis upload fileFilter', () => {
  const filter = makeFileFilter();

  it('accepts a legitimate PDF', (done) => {
    filter(
      null,
      { mimetype: 'application/pdf', originalname: 'thesis.pdf' },
      (err, ok) => {
        expect(err).toBeNull();
        expect(ok).toBe(true);
        done();
      },
    );
  });

  it('accepts a legitimate DOCX', (done) => {
    filter(
      null,
      {
        mimetype:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        originalname: 'thesis.docx',
      },
      (err, ok) => {
        expect(err).toBeNull();
        expect(ok).toBe(true);
        done();
      },
    );
  });

  it('rejects a file with PDF MIME but .exe extension (MIME spoofing)', (done) => {
    filter(
      null,
      { mimetype: 'application/pdf', originalname: 'malware.exe' },
      (err, ok) => {
        expect(err).not.toBeNull();
        expect(ok).toBe(false);
        done();
      },
    );
  });

  it('rejects a file with correct extension but spoofed MIME', (done) => {
    filter(
      null,
      { mimetype: 'text/html', originalname: 'page.pdf' },
      (err, ok) => {
        expect(err).not.toBeNull();
        expect(ok).toBe(false);
        done();
      },
    );
  });
});
