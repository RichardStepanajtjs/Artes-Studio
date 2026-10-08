import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard } from './jwt-auth.guard.js';

const contextFor = (request: Record<string, any>) =>
  ({
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

describe('JwtAuthGuard', () => {
  const jwtService = new JwtService({
    secret: 'test-secret-that-is-long-enough!!',
  });
  const guard = new JwtAuthGuard(jwtService);

  it('rejects a request without a bearer token', async () => {
    await expect(
      guard.canActivate(contextFor({ headers: {} })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an invalid token', async () => {
    const request = { headers: { authorization: 'Bearer not-a-jwt' } };
    await expect(guard.canActivate(contextFor(request))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('attaches the user for a valid token', async () => {
    const token = await jwtService.signAsync({
      sub: 'user-1',
      email: 'a@example.com',
      role: 'admin',
    });
    const request: Record<string, any> = {
      headers: { authorization: 'Bearer ' + token },
    };

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(request.user).toEqual({
      id: 'user-1',
      email: 'a@example.com',
      role: 'admin',
    });
  });
});
