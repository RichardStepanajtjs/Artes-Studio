import { NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { AuthUser } from '../auth/auth-user.interface.js';
import { CommissionsService } from './commissions.service.js';
import { Commission } from './schemas/commissions.schema.js';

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

describe('CommissionsService', () => {
  let service: CommissionsService;
  let model: Record<string, any>;

  beforeEach(async () => {
    const findQuery = { sort: vi.fn(), exec: vi.fn().mockResolvedValue([]) };
    findQuery.sort.mockReturnValue(findQuery);
    model = {
      create: vi.fn(async (data: unknown) => data),
      find: vi.fn().mockReturnValue(findQuery),
      findById: vi.fn().mockReturnValue(exec(commission)),
      findByIdAndUpdate: vi.fn(),
      findByIdAndDelete: vi.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommissionsService,
        { provide: getModelToken(Commission.name), useValue: model },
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

  it('throws 404 when deleting a missing commission', async () => {
    model.findByIdAndDelete.mockReturnValue(exec(null));

    await expect(service.remove(commissionId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
