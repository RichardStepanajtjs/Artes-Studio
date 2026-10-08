import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import bcrypt from 'bcryptjs';
import { User } from './schemas/users.schema.js';
import { UsersService } from './users.service.js';

const doc = (overrides: Record<string, unknown> = {}) => ({
  id: 'user-1',
  email: 'jeweller@example.com',
  role: 'user',
  passwordHash: bcrypt.hashSync('correct-password', 4),
  ...overrides,
});

// Mimics the chainable Mongoose query: model.findOne(...).select(...).exec()
const query = (result: unknown) => {
  const q = { select: vi.fn(), exec: vi.fn().mockResolvedValue(result) };
  q.select.mockReturnValue(q);
  return q;
};

describe('UsersService', () => {
  let service: UsersService;
  let model: { create: any; findOne: any; findById: any };
  let env: Record<string, string | undefined>;
  const jwtService = { signAsync: vi.fn().mockResolvedValue('signed-token') };

  beforeEach(async () => {
    model = { create: vi.fn(), findOne: vi.fn(), findById: vi.fn() };
    env = {};
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getModelToken(User.name), useValue: model },
        { provide: JwtService, useValue: jwtService },
        {
          provide: ConfigService,
          useValue: { get: (key: string) => env[key] },
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  describe('signup', () => {
    it('stores a bcrypt hash and returns no password data', async () => {
      model.create.mockImplementation(async (data: any) => doc(data));

      const result = await service.signup({
        email: ' Jeweller@Example.com ',
        password: 'a-strong-password',
      });

      const stored = model.create.mock.calls[0][0];
      expect(stored.email).toBe('jeweller@example.com');
      expect(stored.role).toBe('user');
      expect(
        await bcrypt.compare('a-strong-password', stored.passwordHash),
      ).toBe(true);
      expect(result).toEqual({
        id: 'user-1',
        email: 'jeweller@example.com',
        role: 'user',
      });
    });

    it('throws 409 when the e-mail is already registered', async () => {
      model.create.mockRejectedValue({ code: 11000 });

      await expect(
        service.signup({
          email: 'a@example.com',
          password: 'a-strong-password',
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('login', () => {
    it('returns a token and the public user data', async () => {
      model.findOne.mockReturnValue(query(doc()));

      const result = await service.login({
        email: 'jeweller@example.com',
        password: 'correct-password',
      });

      expect(result).toEqual({
        success: true,
        message: 'Logged in',
        token: 'signed-token',
        data: { id: 'user-1', email: 'jeweller@example.com', role: 'user' },
      });
      expect(jwtService.signAsync).toHaveBeenCalledWith({
        sub: 'user-1',
        email: 'jeweller@example.com',
        role: 'user',
      });
    });

    it('rejects a wrong password', async () => {
      model.findOne.mockReturnValue(query(doc()));

      await expect(
        service.login({
          email: 'jeweller@example.com',
          password: 'wrong-password',
        }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects an unknown e-mail with the same error', async () => {
      model.findOne.mockReturnValue(query(null));

      await expect(
        service.login({ email: 'nobody@example.com', password: 'whatever' }),
      ).rejects.toThrow('Invalid credentials');
    });
  });

  describe('admin seed', () => {
    it('creates the admin when configured and missing', async () => {
      env = {
        ADMIN_EMAIL: 'admin@example.com',
        ADMIN_PASSWORD: 'admin-password-123',
      };
      model.findOne.mockReturnValue(query(null));
      model.create.mockImplementation(async (data: any) => doc(data));

      await service.onApplicationBootstrap();

      expect(model.create).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'admin@example.com', role: 'admin' }),
      );
    });

    it('does nothing when the admin already exists', async () => {
      env = {
        ADMIN_EMAIL: 'admin@example.com',
        ADMIN_PASSWORD: 'admin-password-123',
      };
      model.findOne.mockReturnValue(query(doc({ role: 'admin' })));

      await service.onApplicationBootstrap();

      expect(model.create).not.toHaveBeenCalled();
    });

    it('does nothing when no admin is configured', async () => {
      await service.onApplicationBootstrap();

      expect(model.findOne).not.toHaveBeenCalled();
    });
  });
});
