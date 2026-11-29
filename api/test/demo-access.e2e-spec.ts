import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { ResetDemoAccountUseCase } from '../src/modules/identity/application/use-cases/reset-demo-account.use-case';
import { FakePasswordHasher } from '../src/modules/identity/infrastructure/in-memory/fake-auth';
import { InMemoryDemoAccountPurger } from '../src/modules/identity/infrastructure/in-memory/in-memory-demo-account-purger';
import { PassthroughUnitOfWork } from '../src/shared/testing';
import { createTestApp, type TestApp } from './support/create-test-app';
import { setupGame, type GameSetup } from './support/game-setup';
import { listRoutes } from './support/route-inventory';

const DEMO_EMAIL = 'demo@x.com';
const DEMO_PASSWORD = 'Demo12345';

describe('demo account isolation (e2e, V1.4, ADR 0009)', () => {
  let t: TestApp;
  let g: GameSetup;
  let url: string;
  let demoToken: string;
  let demoId: string;
  let adminToken: string;
  const sockets: Socket[] = [];
  const http = () => request(t.app.getHttpServer());
  type Verb = 'get' | 'post' | 'put' | 'patch' | 'delete';
  const call = (verb: Verb, path: string) => http()[verb](path);
  const auth = (token: string) => ['Authorization', `Bearer ${token}`] as [string, string];
  const resetUseCase = () =>
    new ResetDemoAccountUseCase(
      t.users,
      new InMemoryDemoAccountPurger(t.users),
      new FakePasswordHasher(),
      new PassthroughUnitOfWork(),
      t.clock,
    );

  beforeAll(async () => {
    t = await createTestApp({ realRealtime: true });
    await t.app.listen(0);
    url = `http://127.0.0.1:${(t.app.getHttpServer().address() as AddressInfo).port}`;
    g = await setupGame(t);
    await resetUseCase().execute({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
    const demo = await http()
      .post('/api/auth/login')
      .send({ email: DEMO_EMAIL, password: DEMO_PASSWORD })
      .expect(200);
    demoToken = demo.body.accessToken as string;
    demoId = demo.body.userId as string;
    const admin = await http()
      .post('/api/auth/login')
      .send({ email: 'admin@x.com', password: 'Admin12345' })
      .expect(200);
    adminToken = admin.body.accessToken as string;
  });
  afterAll(async () => {
    for (const socket of sockets) socket.disconnect();
    await t.app.close();
  });

  describe('Q1: route inventory', () => {
    it('the @AllowDemo set is exactly the 3-route allowlist', () => {
      const allowed = listRoutes(t.app)
        .filter((r) => r.allowDemo)
        .map((r) => `${r.method} ${r.path}`)
        .sort();
      expect(allowed).toEqual(
        ['GET /api/me', 'GET /api/avatars/catalog', 'PUT /api/me/avatar'].sort(),
      );
    });

    it('public routes are only health, register and login', () => {
      const pub = listRoutes(t.app)
        .filter((r) => r.isPublic)
        .map((r) => `${r.method} ${r.path}`)
        .sort();
      expect(pub).toEqual(
        ['GET /api/health', 'POST /api/auth/login', 'POST /api/auth/register'].sort(),
      );
    });

    it('every other authenticated route answers 403 DEMO_ACCOUNT_RESTRICTED to DEMO', async () => {
      const denied = listRoutes(t.app).filter((r) => !r.isPublic && !r.allowDemo);
      expect(denied.length).toBeGreaterThanOrEqual(36);
      for (const route of denied) {
        const path = route.path.replace(/:\w+/g, () => randomUUID());
        const verb = route.method.toLowerCase() as Verb;
        const res = await call(verb, path)
          .set(...auth(demoToken))
          .send({});
        expect({
          route: `${route.method} ${route.path}`,
          status: res.status,
          code: res.body.code,
        }).toEqual({
          route: `${route.method} ${route.path}`,
          status: 403,
          code: 'DEMO_ACCOUNT_RESTRICTED',
        });
      }
    });
  });

  describe('Q2: positive and negative flows', () => {
    it('GET /me is DEMO/LEGEND and the avatar can be saved', async () => {
      const me = await http()
        .get('/api/me')
        .set(...auth(demoToken))
        .expect(200);
      expect(me.body).toMatchObject({ role: 'DEMO', rank: 'LEGEND' });
      const catalog = await http()
        .get('/api/avatars/catalog')
        .set(...auth(demoToken))
        .expect(200);
      const items = catalog.body.items as { unlocked: boolean }[];
      expect(items.length).toBeGreaterThan(0);
      expect(items.every((i) => i.unlocked)).toBe(true);
      const config = JSON.parse(me.body.avatarConfigJson as string) as Record<string, unknown>;
      await http()
        .put('/api/me/avatar')
        .set(...auth(demoToken))
        .send({ ...config, outfit: 'outfit-legend', frame: 'frame-legend' })
        .expect(200);
    });

    it('socket handshake with a DEMO cookie is refused', async () => {
      const error = await new Promise<Error>((resolve, reject) => {
        const socket = io(url, {
          transports: ['websocket'],
          forceNew: true,
          reconnection: false,
          extraHeaders: { cookie: `gq_token=${demoToken}` },
        });
        sockets.push(socket);
        socket.on('connect', () => reject(new Error('should not connect')));
        socket.on('connect_error', resolve);
      });
      expect(error.message).toBe('DEMO_ACCOUNT_RESTRICTED');
    });

    it('admin: DEMO is hidden, immutable and cannot be enrolled', async () => {
      const list = await http()
        .get('/api/admin/users')
        .set(...auth(adminToken))
        .expect(200);
      expect(JSON.stringify(list.body)).not.toContain(DEMO_EMAIL);
      expect(list.body.items.every((i: { role: string }) => i.role !== 'DEMO')).toBe(true);
      await http()
        .get('/api/admin/users?role=DEMO')
        .set(...auth(adminToken))
        .expect(400); // DTO `@IsIn` recusa DEMO no filtro (D5)
      for (const [method, path, body] of [
        ['post', `/api/admin/users/${demoId}/approve`, {}],
        ['post', `/api/admin/users/${demoId}/deactivate`, {}],
        ['patch', `/api/admin/users/${demoId}/role`, { role: 'ORGANIZER' }],
      ] as const) {
        const res = await call(method, path)
          .set(...auth(adminToken))
          .send(body)
          .expect(403);
        expect(res.body.code).toBe('CANNOT_MODIFY_DEMO');
      }
      const res = await http()
        .post(`/api/seasons/${g.seasonId}/members`)
        .set(...g.auth('org'))
        .send({ clanId: g.fenix, participantEmail: DEMO_EMAIL });
      expect(res.status).toBe(422);
      expect(res.body.code).toBe('USER_IS_DEMO');
    });

    it('after a reset the old JWT is 401 ACCOUNT_INACTIVE', async () => {
      const out = await resetUseCase().execute({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
      expect(out.action).toBe('RESET');
      const res = await http()
        .get('/api/me')
        .set(...auth(demoToken))
        .expect(401);
      expect(res.body.code).toBe('ACCOUNT_INACTIVE');
    });
  });
});
