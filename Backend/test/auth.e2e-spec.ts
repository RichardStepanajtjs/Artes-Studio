import {
  INestApplication,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard.js';
import { UsersController } from '../src/users/users.controller.js';
import { UsersService } from '../src/users/users.service.js';

// HTTP-level checks for the auth endpoints: validation, guards and rate limiting.
// UsersService is mocked, so no database is needed.
describe('Auth endpoints (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  const user = { id: 'user-1', email: 'a@example.com', role: 'user' };
  const usersService = {
    signup: vi.fn().mockResolvedValue(user),
    login: vi.fn(),
    findById: vi.fn().mockResolvedValue(user),
  };

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        JwtModule.register({ secret: 'e2e-secret-that-is-at-least-32-chars' }),
        ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
      ],
      controllers: [UsersController],
      providers: [
        JwtAuthGuard,
        { provide: UsersService, useValue: usersService },
        { provide: APP_GUARD, useClass: ThrottlerGuard },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    jwtService = moduleRef.get(JwtService);
  });

  afterEach(async () => {
    await app.close();
  });

  it('POST /users/signup rejects a short password with 400', () => {
    return request(app.getHttpServer())
      .post('/users/signup')
      .send({ email: 'a@example.com', password: 'short' })
      .expect(400);
  });

  it('POST /users/signup rejects unknown fields such as role', () => {
    return request(app.getHttpServer())
      .post('/users/signup')
      .send({ email: 'a@example.com', password: 'long-enough', role: 'admin' })
      .expect(400);
  });

  it('POST /users/signup returns 201 with the public user', () => {
    return request(app.getHttpServer())
      .post('/users/signup')
      .send({ email: 'a@example.com', password: 'long-enough' })
      .expect(201)
      .expect(user);
  });

  it('POST /users/login returns 401 for invalid credentials', () => {
    usersService.login.mockRejectedValue(
      new UnauthorizedException('Invalid credentials'),
    );
    return request(app.getHttpServer())
      .post('/users/login')
      .send({ email: 'a@example.com', password: 'wrong-password' })
      .expect(401);
  });

  it('POST /users/login is rate limited after 5 attempts per minute', async () => {
    usersService.login.mockRejectedValue(new UnauthorizedException());
    const server = app.getHttpServer();
    for (let i = 0; i < 5; i++) {
      await request(server)
        .post('/users/login')
        .send({ email: 'a@example.com', password: 'x' })
        .expect(401);
    }
    await request(server)
      .post('/users/login')
      .send({ email: 'a@example.com', password: 'x' })
      .expect(429);
  });

  it('GET /users/me requires a token', () => {
    return request(app.getHttpServer()).get('/users/me').expect(401);
  });

  it('GET /users/me returns the user for a valid token', async () => {
    const token = await jwtService.signAsync({
      sub: 'user-1',
      email: 'a@example.com',
      role: 'user',
    });
    return request(app.getHttpServer())
      .get('/users/me')
      .set('Authorization', 'Bearer ' + token)
      .expect(200)
      .expect(user);
  });
});
