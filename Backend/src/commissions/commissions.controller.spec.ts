import { JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { CommissionsController } from './commissions.controller.js';
import { CommissionsService } from './commissions.service.js';
import { User } from '../users/schemas/users.schema.js';

describe('CommissionsController', () => {
  let controller: CommissionsController;
  const commissionsService = { findAll: vi.fn().mockResolvedValue([]) };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CommissionsController],
      providers: [
        { provide: CommissionsService, useValue: commissionsService },
        { provide: JwtService, useValue: {} },
        // Used by JwtAuthGuard to check the token version.
        { provide: getModelToken(User.name), useValue: {} },
      ],
    }).compile();

    controller = module.get<CommissionsController>(CommissionsController);
  });

  it('passes the status filter and current user to the service', async () => {
    const user = {
      id: 'user-1',
      email: 'a@example.com',
      role: 'user' as const,
    };

    await controller.findAll({ status: 'complete' }, user);

    expect(commissionsService.findAll).toHaveBeenCalledWith(user, 'complete');
  });
});
