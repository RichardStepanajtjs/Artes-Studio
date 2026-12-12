import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateUserDto } from './create-user.dto.js';
import { LoginDto } from './login.dto.js';
import { RequestPasswordResetDto } from './request-password-reset.dto.js';
import { SetNewPasswordDto } from './set-new-password.dto.js';

// Returns the names of the properties that fail validation.
async function invalid<T extends object>(
  dto: new () => T,
  plain: Record<string, unknown>,
): Promise<string[]> {
  const errors = await validate(plainToInstance(dto, plain));
  return errors.map((error) => error.property);
}

describe('user DTOs', () => {
  describe('CreateUserDto', () => {
    it('accepts a valid sign-up', async () => {
      expect(
        await invalid(CreateUserDto, {
          email: 'a@example.com',
          password: 'long-enough',
        }),
      ).toEqual([]);
    });

    it.each([
      [{ email: 'not-an-email', password: 'long-enough' }, 'email'],
      [{ email: 'a@example.com', password: 'short' }, 'password'],
      [{ email: 'a@example.com', password: 'x'.repeat(73) }, 'password'],
      [{ email: 'a@example.com', password: 12345678 }, 'password'],
    ])('rejects %j', async (plain, property) => {
      expect(await invalid(CreateUserDto, plain)).toContain(property);
    });
  });

  describe('LoginDto', () => {
    it('rejects a password longer than bcrypt can use', async () => {
      expect(
        await invalid(LoginDto, {
          email: 'a@example.com',
          password: 'x'.repeat(73),
        }),
      ).toContain('password');
    });

    it('rejects an empty password', async () => {
      expect(
        await invalid(LoginDto, { email: 'a@example.com', password: '' }),
      ).toContain('password');
    });
  });

  describe('RequestPasswordResetDto', () => {
    it('rejects an address that is too long', async () => {
      const email = 'a'.repeat(250) + '@example.com';
      expect(await invalid(RequestPasswordResetDto, { email })).toContain(
        'email',
      );
    });
  });

  describe('SetNewPasswordDto', () => {
    const token = 'a1'.repeat(32);

    it('accepts a 64-character hex token', async () => {
      expect(
        await invalid(SetNewPasswordDto, { token, password: 'long-enough' }),
      ).toEqual([]);
    });

    it.each([
      'A1'.repeat(32), // upper case
      'a1'.repeat(31), // too short
      'a1'.repeat(32) + 'a',
      '{"$ne":null}',
    ])('rejects the token %s', async (bad) => {
      expect(
        await invalid(SetNewPasswordDto, {
          token: bad,
          password: 'long-enough',
        }),
      ).toContain('token');
    });

    it('rejects a token that is not a string (NoSQL injection)', async () => {
      expect(
        await invalid(SetNewPasswordDto, {
          token: { $ne: null },
          password: 'long-enough',
        }),
      ).toContain('token');
    });
  });
});
