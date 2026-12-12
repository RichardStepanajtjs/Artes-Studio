import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import bcrypt from 'bcryptjs';
import { createHash } from 'node:crypto';
import { MailService } from '../mail/mail.service.js';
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
  let model: Record<string, any>;
  let env: Record<string, string | undefined>;
  const jwtService = { signAsync: vi.fn().mockResolvedValue('signed-token') };
  const mail = { send: vi.fn() };

  beforeEach(async () => {
    model = {
      create: vi.fn(),
      findOne: vi.fn(),
      findById: vi.fn(),
      updateOne: vi.fn().mockReturnValue(query({ modifiedCount: 1 })),
      findOneAndUpdate: vi.fn(),
    };
    env = {};
    mail.send.mockReset();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getModelToken(User.name), useValue: model },
        { provide: JwtService, useValue: jwtService },
        {
          provide: ConfigService,
          useValue: { get: (key: string) => env[key] },
        },
        { provide: MailService, useValue: mail },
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
        ver: 0,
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

  describe('password reset', () => {
    const sha256 = (value: string) =>
      createHash('sha256').update(value).digest('hex');

    it('stores only a hash of the token and mails the link', async () => {
      env = { APP_URL: 'https://example.com' };
      model.findOne.mockReturnValue(query(doc({ _id: 'user-1' })));

      await service.requestPasswordReset('Jeweller@Example.com');

      const link: string = mail.send.mock.calls[0][0].text.match(
        /https:\/\/example\.com\/auth\/login#reset=([0-9a-f]{64})/,
      )[0];
      const token = link.split('reset=')[1];
      const [filter, update] = model.updateOne.mock.calls[0];
      expect(filter).toEqual({ _id: 'user-1' });
      expect(update.resetTokenHash).toBe(sha256(token));
      expect(update.resetTokenExpires.getTime()).toBeGreaterThan(Date.now());
      expect(mail.send.mock.calls[0][0].to).toBe('jeweller@example.com');
    });

    it('does nothing for an unknown e-mail', async () => {
      model.findOne.mockReturnValue(query(null));

      await expect(
        service.requestPasswordReset('nobody@example.com'),
      ).resolves.toBeUndefined();
      expect(model.updateOne).not.toHaveBeenCalled();
      expect(mail.send).not.toHaveBeenCalled();
    });

    it('sets the new password and clears an unexpired token', async () => {
      const token = 'a'.repeat(64);
      model.findOneAndUpdate.mockReturnValue(query(doc()));

      await service.setNewPassword({ token, password: 'new-password' });

      const [filter, update] = model.findOneAndUpdate.mock.calls[0];
      expect(filter.resetTokenHash).toBe(sha256(token));
      expect(filter.resetTokenExpires.$gt).toBeInstanceOf(Date);
      expect(await bcrypt.compare('new-password', update.passwordHash)).toBe(
        true,
      );
      expect(update.$unset).toEqual({
        resetTokenHash: 1,
        resetTokenExpires: 1,
      });
    });

    it('rejects an unknown or expired token', async () => {
      model.findOneAndUpdate.mockReturnValue(query(null));

      await expect(
        service.setNewPassword({ token: 'b'.repeat(64), password: 'whatever' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('invalidates existing sessions when the password is reset', async () => {
      model.findOneAndUpdate.mockReturnValue(query(doc()));

      await service.setNewPassword({ token: 'a'.repeat(64), password: 'pw' });

      expect(model.findOneAndUpdate.mock.calls[0][1].$inc).toEqual({
        tokenVersion: 1,
      });
    });

    it('lets a reset link expire after exactly one hour', async () => {
      env = { APP_URL: 'https://example.com' };
      model.findOne.mockReturnValue(query(doc({ _id: 'user-1' })));
      const before = Date.now();

      await service.requestPasswordReset('jeweller@example.com');

      const expires = model.updateOne.mock.calls[0][1].resetTokenExpires;
      const ttl = expires.getTime() - before;
      expect(ttl).toBeGreaterThanOrEqual(60 * 60 * 1000);
      expect(ttl).toBeLessThan(60 * 60 * 1000 + 5000);
    });

    it('puts the token in the URL fragment, never in the query string', async () => {
      env = { APP_URL: 'https://example.com' };
      model.findOne.mockReturnValue(query(doc({ _id: 'user-1' })));

      await service.requestPasswordReset('jeweller@example.com');

      const { text, html } = mail.send.mock.calls[0][0];
      expect(text).not.toContain('?reset=');
      expect(html).not.toContain('?reset=');
      expect(text).toContain('/auth/login#reset=');
    });
  });

  describe('other paths', () => {
    it('looks up the normalised e-mail with the password hash selected', async () => {
      const q = query(doc());
      model.findOne.mockReturnValue(q);

      await service.login({
        email: ' Jeweller@Example.COM ',
        password: 'correct-password',
      });

      expect(model.findOne).toHaveBeenCalledWith({
        email: 'jeweller@example.com',
      });
      expect(q.select).toHaveBeenCalledWith('+passwordHash');
    });

    it('still runs a bcrypt compare for an unknown e-mail (timing)', async () => {
      model.findOne.mockReturnValue(query(null));
      const compare = vi.spyOn(bcrypt, 'compare');

      await expect(
        service.login({ email: 'nobody@example.com', password: 'whatever' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(compare).toHaveBeenCalledTimes(1);
      compare.mockRestore();
    });

    it('signs the current token version into the JWT', async () => {
      model.findOne.mockReturnValue(query(doc({ tokenVersion: 3 })));

      await service.login({
        email: 'jeweller@example.com',
        password: 'correct-password',
      });

      expect(jwtService.signAsync).toHaveBeenLastCalledWith(
        expect.objectContaining({ ver: 3 }),
      );
    });

    it('rejects an unknown user id with 401', async () => {
      model.findById.mockReturnValue(query(null));

      await expect(service.findById('missing')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('rethrows database errors other than a duplicate e-mail', async () => {
      model.create.mockRejectedValue(new Error('connection lost'));

      await expect(
        service.signup({ email: 'a@example.com', password: 'long-password' }),
      ).rejects.toThrow('connection lost');
    });
  });
});
