import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/mongoose';
import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { AuthUser } from '../auth/auth-user.interface.js';
import { MailService } from '../mail/mail.service.js';
import { CommissionsService } from './commissions.service.js';
import { Commission } from './schemas/commissions.schema.js';
import { Counter } from './schemas/counter.schema.js';
import { User } from '../users/schemas/users.schema.js';

const ownerId = new Types.ObjectId().toString();
const commissionId = new Types.ObjectId().toString();
const owner: AuthUser = {
  id: ownerId,
  email: 'owner@example.com',
  role: 'user',
};
const otherUser: AuthUser = {
  id: new Types.ObjectId().toString(),
  email: 'other@example.com',
  role: 'user',
};
const admin: AuthUser = {
  id: new Types.ObjectId().toString(),
  email: 'admin@example.com',
  role: 'admin',
};
const commission = {
  id: commissionId,
  owner: new Types.ObjectId(ownerId),
  status: 'received',
};

const exec = (result: unknown) => ({ exec: vi.fn().mockResolvedValue(result) });

const PNG_HEADER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
let uploadDir: string;

beforeAll(async () => {
  uploadDir = await mkdtemp(path.join(tmpdir(), 'artes-uploads-'));
});

afterAll(async () => {
  await rm(uploadDir, { recursive: true, force: true });
});

// Writes a file the way multer would and returns its multer description.
async function uploaded(
  originalname: string,
  mimetype: string,
  content: Buffer,
) {
  const filename = Math.random().toString(16).slice(2);
  const filePath = path.join(uploadDir, filename);
  await writeFile(filePath, content);
  return {
    originalname,
    mimetype,
    size: content.length,
    path: filePath,
    filename,
  };
}

describe('CommissionsService', () => {
  let service: CommissionsService;
  let model: Record<string, any>;
  let counters: Record<string, any>;
  let users: Record<string, any>;
  let env: Record<string, unknown>;
  const mail = { send: vi.fn() };

  beforeEach(async () => {
    mail.send.mockReset();
    env = {
      UPLOAD_DIR: uploadDir,
      APP_URL: 'https://example.com',
      ADMIN_NOTIFY_EMAIL: 'studio@example.com',
      MAX_OPEN_COMMISSIONS_PER_USER: 10,
      MAX_UPLOAD_MB_PER_USER: 500,
    };
    const findQuery = { sort: vi.fn(), exec: vi.fn().mockResolvedValue([]) };
    findQuery.sort.mockReturnValue(findQuery);
    model = {
      create: vi.fn(async (data: unknown) => data),
      find: vi.fn().mockReturnValue(findQuery),
      findById: vi.fn().mockReturnValue(exec(commission)),
      findByIdAndUpdate: vi.fn(),
      findByIdAndDelete: vi.fn(),
      countDocuments: vi.fn().mockReturnValue(exec(0)),
      aggregate: vi.fn().mockReturnValue(exec([])),
    };
    users = {
      findById: vi.fn().mockReturnValue(exec({ email: 'owner@example.com' })),
    };
    counters = {
      findOneAndUpdate: vi.fn().mockReturnValue(exec({ seq: 7 })),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommissionsService,
        { provide: getModelToken(Commission.name), useValue: model },
        { provide: getModelToken(Counter.name), useValue: counters },
        { provide: getModelToken(User.name), useValue: users },
        {
          provide: ConfigService,
          useValue: { get: (key: string) => env[key] },
        },
        { provide: MailService, useValue: mail },
      ],
    }).compile();

    service = module.get<CommissionsService>(CommissionsService);
  });

  it('sets the owner from the authenticated user, not from the body', async () => {
    await service.create(
      { name: 'A', email: 'a@example.com', phone: '1', description: 'Ring' },
      owner,
    );

    expect(model.create).toHaveBeenCalledWith(
      expect.objectContaining({ owner: ownerId }),
    );
  });

  it('gives a new commission the next order number of this year', async () => {
    await service.create(
      { name: 'A', email: 'a@example.com', phone: '1', description: 'Ring' },
      owner,
    );

    const year = new Date().getFullYear();
    expect(counters.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: `commission-${year}` },
      { $inc: { seq: 1 } },
      expect.objectContaining({ upsert: true }),
    );
    expect(model.create).toHaveBeenCalledWith(
      expect.objectContaining({ orderNumber: `AS-${year}-0007` }),
    );
  });

  it('notifies the studio about a new commission', async () => {
    await service.create(
      { name: 'A', email: 'a@example.com', phone: '1', description: 'Ring' },
      owner,
    );

    expect(mail.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'studio@example.com',
        text: expect.stringContaining('https://example.com/admin'),
      }),
    );
  });

  describe('limits', () => {
    const input = {
      name: 'A',
      email: 'a@example.com',
      phone: '1',
      description: 'Ring',
    };

    it('counts only open commissions of the user', async () => {
      await service.create(input, owner);

      expect(model.countDocuments).toHaveBeenCalledWith({
        owner: ownerId,
        status: { $ne: 'complete' },
      });
    });

    it('refuses a new commission at the open-commission limit', async () => {
      model.countDocuments.mockReturnValue(exec(10));

      await expect(service.create(input, owner)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(model.create).not.toHaveBeenCalled();
      expect(mail.send).not.toHaveBeenCalled();
    });

    it('does not limit admins', async () => {
      model.countDocuments.mockReturnValue(exec(999));

      await expect(service.create(input, admin)).resolves.toBeDefined();
      expect(model.countDocuments).not.toHaveBeenCalled();
    });
  });

  it('sends no studio mail when ADMIN_NOTIFY_EMAIL is not set', async () => {
    env.ADMIN_NOTIFY_EMAIL = undefined;
    const module = await Test.createTestingModule({
      providers: [
        CommissionsService,
        { provide: getModelToken(Commission.name), useValue: model },
        { provide: getModelToken(Counter.name), useValue: counters },
        { provide: getModelToken(User.name), useValue: users },
        { provide: ConfigService, useValue: { get: (key: string) => env[key] } },
        { provide: MailService, useValue: mail },
      ],
    }).compile();

    await module
      .get(CommissionsService)
      .create(
        { name: 'A', email: 'a@example.com', phone: '1', description: 'R' },
        owner,
      );

    expect(mail.send).not.toHaveBeenCalled();
  });

  it('pads order numbers to four digits and keeps larger numbers whole', async () => {
    const input = {
      name: 'A',
      email: 'a@example.com',
      phone: '1',
      description: 'Ring',
    };
    const year = new Date().getFullYear();

    counters.findOneAndUpdate.mockReturnValue(exec({ seq: 1 }));
    await service.create(input, owner);
    counters.findOneAndUpdate.mockReturnValue(exec({ seq: 12345 }));
    await service.create(input, owner);

    expect(model.create.mock.calls[0][0].orderNumber).toBe(`AS-${year}-0001`);
    expect(model.create.mock.calls[1][0].orderNumber).toBe(`AS-${year}-12345`);
  });

  it('returns 404 when updating or deleting with an invalid id', async () => {
    await expect(
      service.updateStatus('not-an-id', 'complete'),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove('not-an-id')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(model.findByIdAndUpdate).not.toHaveBeenCalled();
    expect(model.findByIdAndDelete).not.toHaveBeenCalled();
  });

  describe('findAll', () => {
    it('limits a user to their own commissions', async () => {
      await service.findAll(owner);
      expect(model.find).toHaveBeenCalledWith({ owner: ownerId });
    });

    it('lets an admin see all commissions, filtered by status', async () => {
      await service.findAll(admin, 'in_progress');
      expect(model.find).toHaveBeenCalledWith({ status: 'in_progress' });
    });
  });

  describe('findOne', () => {
    it('returns the commission to its owner', async () => {
      await expect(service.findOne(commissionId, owner)).resolves.toBe(
        commission,
      );
    });

    it('returns any commission to an admin', async () => {
      await expect(service.findOne(commissionId, admin)).resolves.toBe(
        commission,
      );
    });

    it("hides another user's commission with 404", async () => {
      await expect(
        service.findOne(commissionId, otherUser),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('returns 404 for an invalid id without querying', async () => {
      await expect(service.findOne('not-an-id', owner)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(model.findById).not.toHaveBeenCalled();
    });
  });

  it('updates the status with validators enabled', async () => {
    model.findByIdAndUpdate.mockReturnValue(
      exec({ ...commission, status: 'complete' }),
    );

    await service.updateStatus(commissionId, 'complete');

    expect(model.findByIdAndUpdate).toHaveBeenCalledWith(
      commissionId,
      { status: 'complete' },
      { returnDocument: 'after', runValidators: true },
    );
  });

  it("mails the new status to the owner's account address, not the form address", async () => {
    model.findByIdAndUpdate.mockReturnValue(
      exec({ ...commission, email: 'anyone@example.com', status: 'complete' }),
    );

    await service.updateStatus(commissionId, 'complete');

    expect(users.findById).toHaveBeenCalledWith(commission.owner);
    expect(mail.send).toHaveBeenCalledTimes(1);
    expect(mail.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'owner@example.com',
        text: expect.stringContaining('Afgerond'),
      }),
    );
  });

  it('sends no status mail when the owner no longer exists', async () => {
    model.findByIdAndUpdate.mockReturnValue(
      exec({ ...commission, status: 'complete' }),
    );
    users.findById.mockReturnValue(exec(null));

    await expect(
      service.updateStatus(commissionId, 'complete'),
    ).resolves.toBeDefined();
    expect(mail.send).not.toHaveBeenCalled();
  });

  it('sends no mail when the commission does not exist', async () => {
    model.findByIdAndUpdate.mockReturnValue(exec(null));

    await expect(
      service.updateStatus(commissionId, 'complete'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(mail.send).not.toHaveBeenCalled();
  });

  it('throws 404 when deleting a missing commission', async () => {
    model.findByIdAndDelete.mockReturnValue(exec(null));

    await expect(service.remove(commissionId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  describe('reference files', () => {
    let doc: Record<string, any>;

    beforeEach(() => {
      doc = {
        ...commission,
        referenceFiles: [],
        save: vi.fn(async function (this: unknown) {
          return this;
        }),
      };
      model.findById.mockReturnValue(exec(doc));
    });

    it('stores metadata for valid files', async () => {
      const file = await uploaded('sketch.png', 'image/png', PNG_HEADER);

      await service.addFiles(commissionId, owner, [file]);

      expect(doc.referenceFiles).toEqual([
        {
          originalName: 'sketch.png',
          storedName: file.filename,
          mimeType: 'image/png',
          size: PNG_HEADER.length,
        },
      ]);
      expect(existsSync(file.path)).toBe(true);
    });

    it('rejects a file whose content does not match its extension and deletes it', async () => {
      const file = await uploaded(
        'photo.png',
        'image/png',
        Buffer.from('MZ not a png'),
      );

      await expect(
        service.addFiles(commissionId, owner, [file]),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(existsSync(file.path)).toBe(false);
      expect(doc.save).not.toHaveBeenCalled();
    });

    it("deletes uploads to someone else's commission and responds 404", async () => {
      const file = await uploaded('sketch.png', 'image/png', PNG_HEADER);

      await expect(
        service.addFiles(commissionId, otherUser, [file]),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(existsSync(file.path)).toBe(false);
    });

    it('enforces the per-commission file limit', async () => {
      doc.referenceFiles = Array.from({ length: 20 }, () => ({}));
      const file = await uploaded('sketch.png', 'image/png', PNG_HEADER);

      await expect(
        service.addFiles(commissionId, owner, [file]),
      ).rejects.toThrow(/at most 20/);
      expect(existsSync(file.path)).toBe(false);
    });

    it('returns 404 for an unknown file id', async () => {
      await expect(
        service.getFile(commissionId, new Types.ObjectId().toString(), owner),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('streams a stored file to an admin', async () => {
      const file = await uploaded('sketch.png', 'image/png', PNG_HEADER);
      const fileId = new Types.ObjectId();
      doc.referenceFiles = [
        {
          _id: fileId,
          originalName: 'sketch.png',
          storedName: file.filename,
          mimeType: 'image/png',
          size: 8,
        },
      ];

      const result = await service.getFile(
        commissionId,
        fileId.toString(),
        admin,
      );

      expect(result.file.originalName).toBe('sketch.png');
      result.stream.destroy();
    });

    it('deletes the files from disk when the commission is removed', async () => {
      const file = await uploaded(
        'model.stl',
        'model/stl',
        Buffer.from('solid ring'),
      );
      model.findByIdAndDelete.mockReturnValue(
        exec({
          ...commission,
          referenceFiles: [{ storedName: file.filename }],
        }),
      );

      await service.remove(commissionId);

      expect(existsSync(file.path)).toBe(false);
    });

    it('rejects an upload without files', async () => {
      await expect(
        service.addFiles(commissionId, owner, []),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects an upload over the per-user quota and deletes the files', async () => {
      env.MAX_UPLOAD_MB_PER_USER = 1;
      const module = await Test.createTestingModule({
        providers: [
          CommissionsService,
          { provide: getModelToken(Commission.name), useValue: model },
          { provide: getModelToken(Counter.name), useValue: counters },
          { provide: getModelToken(User.name), useValue: users },
          {
            provide: ConfigService,
            useValue: { get: (key: string) => env[key] },
          },
          { provide: MailService, useValue: mail },
        ],
      }).compile();
      const limited = module.get(CommissionsService);
      // 1 MB already used, so any new byte goes over the limit.
      model.aggregate.mockReturnValue(exec([{ bytes: 1024 * 1024 }]));
      const file = await uploaded('sketch.png', 'image/png', PNG_HEADER);

      await expect(
        limited.addFiles(commissionId, owner, [file]),
      ).rejects.toThrow(/Upload limit/);
      expect(existsSync(file.path)).toBe(false);
      expect(doc.save).not.toHaveBeenCalled();
    });

    it('sums the sizes of all files of the owner for the quota', async () => {
      const file = await uploaded('sketch.png', 'image/png', PNG_HEADER);

      await service.addFiles(commissionId, owner, [file]);

      const [pipeline] = model.aggregate.mock.calls[0];
      expect(pipeline[0].$match.owner.toString()).toBe(ownerId);
      expect(pipeline[2].$group.bytes).toEqual({
        $sum: '$referenceFiles.size',
      });
    });

    it('does not apply the quota to admins', async () => {
      model.aggregate.mockReturnValue(exec([{ bytes: 10 ** 12 }]));
      const file = await uploaded('sketch.png', 'image/png', PNG_HEADER);

      await expect(
        service.addFiles(commissionId, admin, [file]),
      ).resolves.toBeDefined();
      expect(model.aggregate).not.toHaveBeenCalled();
    });

    it("returns 404 for a file of someone else's commission", async () => {
      const fileId = new Types.ObjectId();
      doc.referenceFiles = [
        { _id: fileId, originalName: 'a.png', storedName: 'x', size: 1 },
      ];

      await expect(
        service.getFile(commissionId, fileId.toString(), otherUser),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('returns 404 when the file is missing on disk', async () => {
      const fileId = new Types.ObjectId();
      doc.referenceFiles = [
        {
          _id: fileId,
          originalName: 'a.png',
          storedName: 'does-not-exist',
          mimeType: 'image/png',
          size: 1,
        },
      ];

      await expect(
        service.getFile(commissionId, fileId.toString(), owner),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('never leaves the upload directory, whatever the stored name', async () => {
      const fileId = new Types.ObjectId();
      doc.referenceFiles = [
        {
          _id: fileId,
          originalName: 'a.png',
          storedName: '../../etc/passwd',
          mimeType: 'image/png',
          size: 1,
        },
      ];

      // basename() turns it into UPLOAD_DIR/passwd, which does not exist.
      await expect(
        service.getFile(commissionId, fileId.toString(), owner),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
