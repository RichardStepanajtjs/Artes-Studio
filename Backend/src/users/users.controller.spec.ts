import { JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';
import { User } from './schemas/users.schema.js';

describe('UsersController', () => {
  let controller: UsersController;
  const usersService = {
    signup: vi.fn(),
    login: vi.fn(),
    findById: vi.fn(),
    requestPasswordReset: vi.fn(),
    setNewPassword: vi.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        { provide: UsersService, useValue: usersService },
        { provide: JwtService, useValue: {} },
        // Used by JwtAuthGuard to check the token version.
        { provide: getModelToken(User.name), useValue: {} },
      ],
    }).compile();

    controller = module.get<UsersController>(UsersController);
  });

  it('returns the current user from the token', async () => {
    const user = {
      id: 'user-1',
      email: 'a@example.com',
      role: 'user' as const,
    };
    usersService.findById.mockResolvedValue(user);

    await expect(controller.me(user)).resolves.toEqual(user);
    expect(usersService.findById).toHaveBeenCalledWith('user-1');
  });

  it('answers a reset request the same way for any address', async () => {
    usersService.requestPasswordReset.mockResolvedValue(undefined);

    await expect(
      controller.resetPassword({ email: 'nobody@example.com' }),
    ).resolves.toEqual({
      success: true,
      message: 'If the address is registered, a reset link has been sent',
    });
  });
});
