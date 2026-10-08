import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model } from 'mongoose';
import { AuthUser } from '../auth/auth-user.interface.js';
import { CreateCommissionDto } from './dto/create-commission.dto.js';
import {
  Commission,
  CommissionDocument,
  CommissionStatus,
} from './schemas/commissions.schema.js';

@Injectable()
export class CommissionsService {
  constructor(
    @InjectModel(Commission.name) private readonly model: Model<Commission>,
  ) {}

  create(
    dto: CreateCommissionDto,
    user: AuthUser,
  ): Promise<CommissionDocument> {
    return this.model.create({ ...dto, owner: user.id });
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
    return commission;
  }

  async remove(id: string): Promise<void> {
    const commission = isValidObjectId(id)
      ? await this.model.findByIdAndDelete(id).exec()
      : null;
    if (!commission) {
      throw new NotFoundException('Commission not found');
    }
  }
}
