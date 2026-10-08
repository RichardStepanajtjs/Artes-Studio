import {
  attachmentHeader,
  cleanFileName,
  isAllowedFile,
} from './reference-files.js';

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

  it('builds an attachment header with a UTF-8 file name', () => {
    expect(attachmentHeader('ringé.pdf')).toBe(
      `attachment; filename="ring_.pdf"; filename*=UTF-8''ring%C3%A9.pdf`,
    );
  });
});
