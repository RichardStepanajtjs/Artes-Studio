import { BadRequestException } from '@nestjs/common';
import type { MulterModuleOptions } from '@nestjs/platform-express';
import { open } from 'node:fs/promises';
import path from 'node:path';

export const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB
export const MAX_FILES_PER_UPLOAD = 10;
export const MAX_FILES_PER_COMMISSION = 20;

// Allowed extensions with the MIME types browsers send for them. CAD formats
// have no reliable MIME type, so octet-stream is accepted for those.
const ALLOWED: Record<string, readonly string[]> = {
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.png': ['image/png'],
  '.webp': ['image/webp'],
  '.pdf': ['application/pdf'],
  '.stl': [
    'model/stl',
    'model/x.stl-binary',
    'model/x.stl-ascii',
    'application/sla',
    'application/vnd.ms-pki.stl',
    'application/octet-stream',
  ],
  '.3dm': ['model/vnd.3dm', 'application/octet-stream'],
  '.obj': ['model/obj', 'text/plain', 'application/octet-stream'],
};

export const ALLOWED_EXTENSIONS = Object.keys(ALLOWED);

// File signatures ("magic bytes") for formats that have one. Checked after the
// upload, so a renamed executable cannot pass as an image or PDF.
const SIGNATURES: Record<string, (head: Buffer) => boolean> = {
  '.jpg': (h) => h.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
  '.jpeg': (h) => h.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
  '.png': (h) =>
    h
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  '.webp': (h) =>
    h.subarray(0, 4).toString('latin1') === 'RIFF' &&
    h.subarray(8, 12).toString('latin1') === 'WEBP',
  '.pdf': (h) => h.subarray(0, 5).toString('latin1') === '%PDF-',
};

export function isAllowedFile(originalName: string, mimeType: string): boolean {
  const ext = path.extname(originalName).toLowerCase();
  return ALLOWED[ext]?.includes(mimeType) ?? false;
}

export async function hasValidSignature(
  filePath: string,
  originalName: string,
): Promise<boolean> {
  const check = SIGNATURES[path.extname(originalName).toLowerCase()];
  if (!check) return true;

  const handle = await open(filePath, 'r');
  try {
    const head = Buffer.alloc(12);
    await handle.read(head, 0, head.length, 0);
    return check(head);
  } finally {
    await handle.close();
  }
}

export function multerOptions(uploadDir: string): MulterModuleOptions {
  return {
    // Multer stores each file under a random name without extension; the
    // original name is only kept in the database.
    dest: uploadDir,
    limits: { fileSize: MAX_FILE_SIZE, files: MAX_FILES_PER_UPLOAD },
    fileFilter: (_req, file, cb) => {
      if (isAllowedFile(file.originalname, file.mimetype)) {
        cb(null, true);
      } else {
        cb(
          new BadRequestException(
            `File type not allowed. Allowed: ${ALLOWED_EXTENSIONS.join(', ')}`,
          ),
          false,
        );
      }
    },
  };
}

// The fields of a multer file that the service uses (avoids depending on @types/multer).
export interface UploadedReferenceFile {
  originalname: string;
  mimetype: string;
  size: number;
  path: string;
  filename: string;
}

// Keeps the display name safe for headers and the UI.
export function cleanFileName(name: string): string {
  const base = path.basename(name.replace(/\\/g, '/'));
  // eslint-disable-next-line no-control-regex
  const cleaned = base.replace(/[\u0000-\u001f\u007f"]/g, '').trim();
  return (cleaned || 'file').slice(0, 200);
}

// Content-Disposition with an ASCII fallback and the UTF-8 name (RFC 6266).
export function attachmentHeader(name: string): string {
  const ascii = name.replace(/[^\x20-\x7e]/g, '_');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}
