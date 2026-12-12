import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { createReadStream, ReadStream } from 'node:fs';
import { stat, unlink } from 'node:fs/promises';
import path from 'node:path';
import { isValidObjectId, Model, Types } from 'mongoose';
import { AuthUser } from '../auth/auth-user.interface.js';
import { EnvironmentVariables } from '../config/env.validation.js';
import { MailService } from '../mail/mail.service.js';
import { User } from '../users/schemas/users.schema.js';
import {
  newCommissionMail,
  statusChangedMail,
} from '../mail/mail.templates.js';
import { CreateCommissionDto } from './dto/create-commission.dto.js';
import {
  cleanFileName,
  hasValidSignature,
  MAX_FILES_PER_COMMISSION,
  UploadedReferenceFile,
} from './reference-files.js';
import {
  Commission,
  CommissionDocument,
  CommissionStatus,
  ReferenceFile,
} from './schemas/commissions.schema.js';
import { Counter } from './schemas/counter.schema.js';

type StoredReferenceFile = ReferenceFile & { _id: { toString(): string } };

@Injectable()
export class CommissionsService {
  private readonly logger = new Logger(CommissionsService.name);
  private readonly uploadDir: string;
  private readonly appUrl: string;
  private readonly adminNotifyEmail?: string;
  private readonly maxOpenCommissions: number;
  private readonly maxUploadBytes: number;

  constructor(
    @InjectModel(Commission.name) private readonly model: Model<Commission>,
    @InjectModel(Counter.name) private readonly counters: Model<Counter>,
    @InjectModel(User.name) private readonly users: Model<User>,
    config: ConfigService<EnvironmentVariables, true>,
    private readonly mail: MailService,
  ) {
    this.uploadDir = config.get('UPLOAD_DIR', { infer: true });
    this.appUrl = config.get('APP_URL', { infer: true });
    this.adminNotifyEmail = config.get('ADMIN_NOTIFY_EMAIL', { infer: true });
    this.maxOpenCommissions = config.get('MAX_OPEN_COMMISSIONS_PER_USER', {
      infer: true,
    });
    this.maxUploadBytes =
      config.get('MAX_UPLOAD_MB_PER_USER', { infer: true }) * 1024 * 1024;
  }

  async create(
    dto: CreateCommissionDto,
    user: AuthUser,
  ): Promise<CommissionDocument> {
    if (user.role !== 'admin') {
      const open = await this.model
        .countDocuments({ owner: user.id, status: { $ne: 'complete' } })
        .exec();
      if (open >= this.maxOpenCommissions) {
        throw new ForbiddenException(
          `You can have at most ${this.maxOpenCommissions} open commissions`,
        );
      }
    }
    const commission = await this.model.create({
      ...dto,
      owner: user.id,
      orderNumber: await this.nextOrderNumber(),
    });
    if (this.adminNotifyEmail) {
      void this.mail.send({
        to: this.adminNotifyEmail,
        ...newCommissionMail(commission, `${this.appUrl}/admin`),
      });
    }
    return commission;
  }

  // Admins see every commission, other users only their own.
  findAll(
    user: AuthUser,
    status?: CommissionStatus,
  ): Promise<CommissionDocument[]> {
    const filter: Record<string, unknown> = {};
    if (user.role !== 'admin') filter.owner = user.id;
    if (status) filter.status = status;
    return this.model.find(filter).sort({ createdAt: -1 }).exec();
  }

  // Responds 404 (not 403) for someone else's commission, so ids cannot be probed.
  async findOne(id: string, user: AuthUser): Promise<CommissionDocument> {
    const commission = isValidObjectId(id)
      ? await this.model.findById(id).exec()
      : null;
    const allowed =
      commission &&
      (user.role === 'admin' || commission.owner.toString() === user.id);
    if (!allowed) {
      throw new NotFoundException('Commission not found');
    }
    return commission;
  }

  async updateStatus(
    id: string,
    status: CommissionStatus,
  ): Promise<CommissionDocument> {
    const commission = isValidObjectId(id)
      ? await this.model
          .findByIdAndUpdate(
            id,
            { status },
            { returnDocument: 'after', runValidators: true },
          )
          .exec()
      : null;
    if (!commission) {
      throw new NotFoundException('Commission not found');
    }
    // Sent to the account's address, not the free-text contact e-mail of the
    // form, so the site cannot be used to mail arbitrary addresses.
    const owner = await this.users.findById(commission.owner).exec();
    if (owner) {
      void this.mail.send({
        to: owner.email,
        ...statusChangedMail(commission, `${this.appUrl}/portal`),
      });
    } else {
      this.logger.warn(`Owner of commission ${id} no longer exists`);
    }
    return commission;
  }

  async remove(id: string): Promise<void> {
    const commission = isValidObjectId(id)
      ? await this.model.findByIdAndDelete(id).exec()
      : null;
    if (!commission) {
      throw new NotFoundException('Commission not found');
    }
    await this.deleteFromDisk(
      commission.referenceFiles.map((file) => this.diskPath(file.storedName)),
    );
  }

  // Multer has already written the files to disk; they are removed again when
  // anything below fails, so rejected uploads never stay behind.
  async addFiles(
    id: string,
    user: AuthUser,
    files: UploadedReferenceFile[],
  ): Promise<CommissionDocument> {
    try {
      if (!files?.length) {
        throw new BadRequestException('No files uploaded');
      }
      const commission = await this.findOne(id, user);
      if (
        commission.referenceFiles.length + files.length >
        MAX_FILES_PER_COMMISSION
      ) {
        throw new BadRequestException(
          `A commission can have at most ${MAX_FILES_PER_COMMISSION} files`,
        );
      }
      if (user.role !== 'admin') {
        await this.assertUploadQuota(commission.owner.toString(), files);
      }
      for (const file of files) {
        if (!(await hasValidSignature(file.path, file.originalname))) {
          throw new BadRequestException(
            `${cleanFileName(file.originalname)} does not match its file type`,
          );
        }
      }

      commission.referenceFiles.push(
        ...files.map((file) => ({
          originalName: cleanFileName(file.originalname),
          storedName: file.filename,
          mimeType: file.mimetype,
          size: file.size,
        })),
      );
      return await commission.save();
    } catch (error) {
      await this.deleteFromDisk((files ?? []).map((file) => file.path));
      throw error;
    }
  }

  async getFile(
    id: string,
    fileId: string,
    user: AuthUser,
  ): Promise<{ file: ReferenceFile; stream: ReadStream }> {
    const commission = await this.findOne(id, user);
    const file = (commission.referenceFiles as StoredReferenceFile[]).find(
      (f) => f._id.toString() === fileId,
    );
    if (!file) {
      throw new NotFoundException('File not found');
    }

    const filePath = this.diskPath(file.storedName);
    try {
      await stat(filePath);
    } catch {
      this.logger.error(`Reference file missing on disk: ${filePath}`);
      throw new NotFoundException('File not found');
    }
    return { file, stream: createReadStream(filePath) };
  }

  // Total size of all reference files of one owner, including this upload.
  private async assertUploadQuota(
    ownerId: string,
    files: UploadedReferenceFile[],
  ): Promise<void> {
    const [usage] = await this.model
      .aggregate<{ bytes: number }>([
        { $match: { owner: new Types.ObjectId(ownerId) } },
        { $unwind: '$referenceFiles' },
        { $group: { _id: null, bytes: { $sum: '$referenceFiles.size' } } },
      ])
      .exec();
    const incoming = files.reduce((sum, file) => sum + file.size, 0);
    if ((usage?.bytes ?? 0) + incoming > this.maxUploadBytes) {
      throw new BadRequestException(
        `Upload limit of ${this.maxUploadBytes / 1024 / 1024} MB reached`,
      );
    }
  }

  // Sequential per year (AS-2026-0001); the counter update is atomic, so
  // simultaneous submissions never get the same number.
  private async nextOrderNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const counter = await this.counters
      .findOneAndUpdate(
        { _id: `commission-${year}` },
        { $inc: { seq: 1 } },
        { upsert: true, returnDocument: 'after' },
      )
      .exec();
    return `AS-${year}-${String(counter.seq).padStart(4, '0')}`;
  }

  // basename() guards against path traversal, even though storedName is ours.
  private diskPath(storedName: string): string {
    return path.join(this.uploadDir, path.basename(storedName));
  }

  private async deleteFromDisk(paths: string[]): Promise<void> {
    for (const filePath of paths) {
      try {
        await unlink(filePath);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
          this.logger.warn(`Could not delete ${filePath}: ${String(error)}`);
        }
      }
    }
  }
}
