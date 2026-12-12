import {
  INestApplication,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { MulterModule } from '@nestjs/platform-express';
import { Readable } from 'node:stream';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard.js';
import { RolesGuard } from '../src/auth/roles.guard.js';
import { CommissionsController } from '../src/commissions/commissions.controller.js';
import { CommissionsService } from '../src/commissions/commissions.service.js';
import { multerOptions } from '../src/commissions/reference-files.js';
import { User } from '../src/users/schemas/users.schema.js';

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
    addFiles: vi.fn(async (id: string, _user: unknown, files: unknown[]) => ({
      _id: id,
      files: files.length,
    })),
    getFile: vi.fn(),
  };
  // Roles as stored in the database; JwtAuthGuard reads them per request.
  const roles: Record<string, string> = { 'user-1': 'user', 'admin-1': 'admin' };
  const usersModel = {
    findById: (id: string) => ({
      select: () => ({
        exec: async () =>
          roles[id] ? { email: `${id}@example.com`, role: roles[id] } : null,
      }),
    }),
  };
  let uploadDir: string;

  beforeAll(async () => {
    uploadDir = await mkdtemp(path.join(tmpdir(), 'artes-e2e-'));
  });

  afterAll(async () => {
    await rm(uploadDir, { recursive: true, force: true });
  });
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
        // The real upload rules from reference-files.ts.
        MulterModule.register(multerOptions(uploadDir)),
      ],
      controllers: [CommissionsController],
      providers: [
        JwtAuthGuard,
        RolesGuard,
        { provide: CommissionsService, useValue: commissionsService },
        { provide: getModelToken(User.name), useValue: usersModel },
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

  it('PATCH /commissions/:id/status is forbidden for a demoted admin token', async () => {
    const jwt = app.get(JwtService);
    // The token still says admin, but the database says user.
    const staleAdmin = await jwt.signAsync({
      sub: 'user-1',
      email: 'u@example.com',
      role: 'admin',
    });
    return request(app.getHttpServer())
      .patch('/commissions/c1/status')
      .set('Authorization', 'Bearer ' + staleAdmin)
      .send({ status: 'complete' })
      .expect(403);
  });

  it("GET /commissions/:id answers 404 for someone else's commission", () => {
    commissionsService.findOne.mockRejectedValue(
      new NotFoundException('Commission not found'),
    );
    return request(app.getHttpServer())
      .get('/commissions/c2')
      .set('Authorization', 'Bearer ' + userToken)
      .expect(404);
  });

  describe('file uploads', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    it('accepts an allowed file', () => {
      return request(app.getHttpServer())
        .post('/commissions/c1/files')
        .set('Authorization', 'Bearer ' + userToken)
        .attach('files', png, { filename: 'sketch.png', contentType: 'image/png' })
        .expect(201)
        .expect({ _id: 'c1', files: 1 });
    });

    it('requires a token', () => {
      return request(app.getHttpServer())
        .post('/commissions/c1/files')
        .attach('files', png, { filename: 'sketch.png', contentType: 'image/png' })
        .expect(401);
    });

    it.each([
      ['page.html', 'text/html'],
      ['image.svg', 'image/svg+xml'],
      ['run.exe', 'application/octet-stream'],
      ['photo.png', 'text/html'],
    ])('rejects %s (%s) with 400', async (filename, contentType) => {
      await request(app.getHttpServer())
        .post('/commissions/c1/files')
        .set('Authorization', 'Bearer ' + userToken)
        .attach('files', Buffer.from('x'), { filename, contentType })
        .expect(400);
    });

    it('rejects more than 10 files in one request', () => {
      let req = request(app.getHttpServer())
        .post('/commissions/c1/files')
        .set('Authorization', 'Bearer ' + userToken);
      for (let i = 0; i < 11; i++) {
        req = req.attach('files', png, {
          filename: `s${i}.png`,
          contentType: 'image/png',
        });
      }
      return req.expect(400);
    });

    it('rejects a file over 20 MB with 413', () => {
      const big = Buffer.alloc(20 * 1024 * 1024 + 1);
      return request(app.getHttpServer())
        .post('/commissions/c1/files')
        .set('Authorization', 'Bearer ' + userToken)
        .attach('files', big, { filename: 'model.stl', contentType: 'model/stl' })
        .expect(413);
    });

    it('serves a download as an attachment, never inline', async () => {
      commissionsService.getFile.mockResolvedValue({
        file: {
          originalName: 'ring <v2>.pdf',
          mimeType: 'application/pdf',
          size: 4,
        },
        stream: Readable.from([Buffer.from('%PDF')]),
      });

      const res = await request(app.getHttpServer())
        .get('/commissions/c1/files/f1')
        .set('Authorization', 'Bearer ' + userToken)
        .expect(200);

      expect(res.headers['content-disposition']).toMatch(/^attachment;/);
      expect(res.headers['content-type']).toContain('application/pdf');
    });
  });
});
