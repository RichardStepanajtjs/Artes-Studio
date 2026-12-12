import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  attachmentHeader,
  cleanFileName,
  hasValidSignature,
  isAllowedFile,
  MAX_FILE_SIZE,
  MAX_FILES_PER_UPLOAD,
  multerOptions,
} from './reference-files.js';

let dir: string;
beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'artes-signatures-'));
});
afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

async function fileWith(name: string, content: Buffer): Promise<string> {
  const filePath = path.join(dir, Math.random().toString(16).slice(2));
  await writeFile(filePath, content);
  return filePath;
}

describe('file signatures', () => {
  const webp = Buffer.concat([
    Buffer.from('RIFF'),
    Buffer.alloc(4),
    Buffer.from('WEBPVP8 '),
  ]);

  it.each([
    ['photo.jpg', Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0])],
    ['photo.JPEG', Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0, 0, 0, 0])],
    ['image.webp', webp],
    ['drawing.pdf', Buffer.from('%PDF-1.7\n')],
  ])('accepts a real %s', async (name, content) => {
    expect(await hasValidSignature(await fileWith(name, content), name)).toBe(
      true,
    );
  });

  it.each(['photo.jpg', 'image.webp', 'drawing.pdf', 'sketch.png'])(
    'rejects HTML renamed to %s',
    async (name) => {
      const html = Buffer.from('<html><script>alert(1)</script>');
      expect(await hasValidSignature(await fileWith(name, html), name)).toBe(
        false,
      );
    },
  );

  it('passes CAD formats without a signature through', async () => {
    const content = Buffer.from('anything');
    expect(
      await hasValidSignature(await fileWith('m.stl', content), 'm.stl'),
    ).toBe(true);
    expect(
      await hasValidSignature(await fileWith('m.obj', content), 'm.obj'),
    ).toBe(true);
  });
});

describe('multer options', () => {
  const options = multerOptions('/tmp/uploads');
  const filter = (originalname: string, mimetype: string) =>
    new Promise<{ error: unknown; accepted: boolean }>((resolve) => {
      (options.fileFilter as any)({}, { originalname, mimetype }, (
        error: unknown,
        accepted: boolean,
      ) => resolve({ error, accepted }));
    });

  it('limits the size and number of files per request', () => {
    expect(options.limits).toEqual({
      fileSize: MAX_FILE_SIZE,
      files: MAX_FILES_PER_UPLOAD,
    });
    expect(MAX_FILE_SIZE).toBe(20 * 1024 * 1024);
  });

  it('accepts an allowed file', async () => {
    await expect(filter('ring.stl', 'model/stl')).resolves.toEqual({
      error: null,
      accepted: true,
    });
  });

  it('rejects a forbidden file with a 400 error', async () => {
    const { error, accepted } = await filter('x.svg', 'image/svg+xml');
    expect(accepted).toBe(false);
    expect((error as { getStatus(): number }).getStatus()).toBe(400);
  });
});

describe('reference file helpers', () => {
  it('accepts whitelisted extensions with a matching MIME type', () => {
    expect(isAllowedFile('ring.STL', 'application/octet-stream')).toBe(true);
    expect(isAllowedFile('sketch.jpg', 'image/jpeg')).toBe(true);
  });

  it('rejects other extensions and mismatched MIME types', () => {
    expect(isAllowedFile('script.exe', 'application/octet-stream')).toBe(false);
    expect(isAllowedFile('page.html', 'text/html')).toBe(false);
    expect(isAllowedFile('photo.jpg', 'text/html')).toBe(false);
  });

  it('strips directories and control characters from names', () => {
    expect(cleanFileName('C:\\Users\\me\\ring "v2".png')).toBe('ring v2.png');
    expect(cleanFileName('../../etc/passwd')).toBe('passwd');
  });

  it('falls back to "file" and limits the length to 200 characters', () => {
    expect(cleanFileName('"\u0001"')).toBe('file');
    expect(cleanFileName('a'.repeat(300) + '.png')).toHaveLength(200);
  });

  it('builds an attachment header with a UTF-8 file name', () => {
    expect(attachmentHeader('ringé.pdf')).toBe(
      `attachment; filename="ring_.pdf"; filename*=UTF-8''ring%C3%A9.pdf`,
    );
  });
});
