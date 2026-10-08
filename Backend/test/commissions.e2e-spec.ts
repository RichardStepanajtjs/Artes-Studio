import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard.js';
import { RolesGuard } from '../src/auth/roles.guard.js';
import { CommissionsController } from '../src/commissions/commissions.controller.js';
import { CommissionsService } from '../src/commissions/commissions.service.js';

// HTTP-level checks for the commission endpoints: authentication, roles and
// validation. CommissionsService is mocked, so no database is needed.
describe('Commission endpoints (e2e)', () => {
  let app: INestApplication;
  let userToken: string;
  let adminToken: string;
  const commissionsService = {
    create: vi.fn(async (dto: object) => ({ _id: 'c1', ...dto })),
    findAll: vi.fn().mockResolvedValue([]),
    findOne: vi.fn(),
    updateStatus: vi.fn(async (_id: string, status: string) => ({ status })),
    remove: vi.fn().mockResolvedValue(undefined),
  };
  const validCommission = {
    name: 'Jane Jeweller',
    email: 'jane@example.com',
    phone: '+32 470 00 00 00',
    pieceType: 'Engagement ring',
    description: 'Solitaire with a cathedral setting.',
  };

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        JwtModule.register({ secret: 'e2e-secret-that-is-at-least-32-chars' }),
      ],
      controllers: [CommissionsController],
      providers: [
        JwtAuthGuard,
        RolesGuard,
        { provide: CommissionsService, useValue: commissionsService },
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

    const jwt = moduleRef.get(JwtService);
    userToken = await jwt.signAsync({
      sub: 'user-1',
      email: 'u@example.com',
      role: 'user',
    });
    adminToken = await jwt.signAsync({
      sub: 'admin-1',
      email: 'a@example.com',
      role: 'admin',
    });
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /commissions requires a token', () => {
    return request(app.getHttpServer()).get('/commissions').expect(401);
  });

  it('POST /commissions creates a commission for the user', () => {
    return request(app.getHttpServer())
      .post('/commissions')
      .set('Authorization', 'Bearer ' + userToken)
      .send(validCommission)
      .expect(201);
  });

  it('POST /commissions rejects client-set owner or status', () => {
    return request(app.getHttpServer())
      .post('/commissions')
      .set('Authorization', 'Bearer ' + userToken)
      .send({ ...validCommission, owner: 'someone-else', status: 'complete' })
      .expect(400);
  });

  it('POST /commissions rejects an unknown piece type', () => {
    return request(app.getHttpServer())
      .post('/commissions')
      .set('Authorization', 'Bearer ' + userToken)
      .send({ ...validCommission, pieceType: 'Crown' })
      .expect(400);
  });

  it('GET /commissions rejects an unknown status filter', () => {
    return request(app.getHttpServer())
      .get('/commissions?status=lost')
      .set('Authorization', 'Bearer ' + adminToken)
      .expect(400);
  });

  it('PATCH /commissions/:id/status is forbidden for a user', () => {
    return request(app.getHttpServer())
      .patch('/commissions/c1/status')
      .set('Authorization', 'Bearer ' + userToken)
      .send({ status: 'complete' })
      .expect(403);
  });

  it('PATCH /commissions/:id/status works for an admin', () => {
    return request(app.getHttpServer())
      .patch('/commissions/c1/status')
      .set('Authorization', 'Bearer ' + adminToken)
      .send({ status: 'complete' })
      .expect(200)
      .expect({ status: 'complete' });
  });

  it('DELETE /commissions/:id is forbidden for a user and 204 for an admin', async () => {
    const server = app.getHttpServer();
    await request(server)
      .delete('/commissions/c1')
      .set('Authorization', 'Bearer ' + userToken)
      .expect(403);
    await request(server)
      .delete('/commissions/c1')
      .set('Authorization', 'Bearer ' + adminToken)
      .expect(204);
  });
});
