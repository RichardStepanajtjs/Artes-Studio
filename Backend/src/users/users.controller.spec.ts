import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

describe('UsersController', () => {
  let controller: UsersController;
  const usersService = { signup: vi.fn(), login: vi.fn(), findById: vi.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        { provide: UsersService, useValue: usersService },
        { provide: JwtService, useValue: {} },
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
});
