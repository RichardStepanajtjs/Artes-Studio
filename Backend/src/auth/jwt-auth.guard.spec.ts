import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Model } from 'mongoose';
import { User } from '../users/schemas/users.schema.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';

const contextFor = (request: Record<string, any>) =>
  ({
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

const SECRET = 'test-secret-that-is-long-enough!!';

describe('JwtAuthGuard', () => {
  const jwtService = new JwtService({ secret: SECRET });
  let stored: Record<string, unknown> | null;
  const users = {
    findById: vi.fn(() => ({
      select: () => ({ exec: async () => stored }),
    })),
  };
  const guard = new JwtAuthGuard(jwtService, users as unknown as Model<User>);

  const bearer = (token: string) => ({
    headers: { authorization: 'Bearer ' + token },
  });
  const sign = (payload: Record<string, unknown>, service = jwtService) =>
    service.signAsync({ sub: 'user-1', email: 'a@example.com', ...payload });

  beforeEach(() => {
    stored = { email: 'a@example.com', role: 'user', tokenVersion: 0 };
    users.findById.mockClear();
  });

  it('rejects a request without a bearer token', async () => {
    await expect(
      guard.canActivate(contextFor({ headers: {} })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects another authorization scheme', async () => {
    const token = await sign({ role: 'user', ver: 0 });
    const request = { headers: { authorization: 'Basic ' + token } };

    await expect(guard.canActivate(contextFor(request))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects an invalid token', async () => {
    await expect(
      guard.canActivate(contextFor(bearer('not-a-jwt'))),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a token signed with another secret', async () => {
    const other = new JwtService({
      secret: 'another-secret-that-is-long-enough',
    });
    const token = await sign({ role: 'admin', ver: 0 }, other);

    await expect(
      guard.canActivate(contextFor(bearer(token))),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an expired token', async () => {
    const token = await jwtService.signAsync(
      { sub: 'user-1', email: 'a@example.com', role: 'user', ver: 0 },
      { expiresIn: -10 },
    );

    await expect(
      guard.canActivate(contextFor(bearer(token))),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a token of a deleted user', async () => {
    stored = null;
    const token = await sign({ role: 'user', ver: 0 });

    await expect(
      guard.canActivate(contextFor(bearer(token))),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a token issued before the last password reset', async () => {
    stored = { email: 'a@example.com', role: 'user', tokenVersion: 1 };
    const token = await sign({ role: 'user', ver: 0 });

    await expect(
      guard.canActivate(contextFor(bearer(token))),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('accepts an old token without version while the user has version 0', async () => {
    const token = await sign({ role: 'user' });
    const request: Record<string, any> = bearer(token);

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
  });

  it('attaches the user with the role from the database', async () => {
    stored = { email: 'a@example.com', role: 'user', tokenVersion: 0 };
    // Token still claims admin, but the account was demoted since.
    const token = await sign({ role: 'admin', ver: 0 });
    const request: Record<string, any> = bearer(token);

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(users.findById).toHaveBeenCalledWith('user-1');
    expect(request.user).toEqual({
      id: 'user-1',
      email: 'a@example.com',
      role: 'user',
    });
  });
});
