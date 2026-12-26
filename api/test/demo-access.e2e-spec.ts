import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { ResetDemoAccountUseCase } from '../src/modules/identity/application/use-cases/reset-demo-account.use-case';
import { FakePasswordHasher } from '../src/modules/identity/infrastructure/in-memory/fake-auth';
import { InMemoryDemoAccountPurger } from '../src/modules/identity/infrastructure/in-memory/in-memory-demo-account-purger';
import { composeDemoSandboxSeeder } from '../src/modules/demo/infrastructure/compose-demo-sandbox-seeder';
import { DEMO_PARTICIPANTS } from '../src/modules/demo/domain/demo-participants';
import { InMemoryXpCounterRepository } from '../src/modules/progression/infrastructure/in-memory/in-memory-progression-repositories';
import { DateFnsWeekCalendar } from '../src/shared/infrastructure/time/date-fns-week-calendar';
import { PassthroughUnitOfWork } from '../src/shared/testing';
import { createTestApp, type TestApp } from './support/create-test-app';
import { setupGame, type GameSetup } from './support/game-setup';
import { listRoutes } from './support/route-inventory';

const DEMO_EMAIL = 'demo@x.com';
const DEMO_PASSWORD = 'Demo12345';

const DEMO_ROUTES = [
  'GET /api/me',
  'GET /api/avatars/catalog',
  'PUT /api/me/avatar',
  'GET /api/seasons',
  'POST /api/seasons',
  'GET /api/seasons/:seasonId',
  'PATCH /api/seasons/:seasonId',
  'POST /api/seasons/:seasonId/activate',
  'POST /api/seasons/:seasonId/close',
  'GET /api/seasons/:seasonId/results',
  'POST /api/seasons/:seasonId/clans',
  'PATCH /api/clans/:clanId',
  'GET /api/seasons/:seasonId/members',
  'POST /api/seasons/:seasonId/members',
  'DELETE /api/members/:memberId',
  'GET /api/seasons/:seasonId/quests',
  'POST /api/seasons/:seasonId/quests',
  'GET /api/quests/:questId',
  'PATCH /api/quests/:questId',
  'POST /api/quests/:questId/publish',
  'GET /api/submissions/:submissionId',
  'GET /api/seasons/:seasonId/submissions/pending',
  'POST /api/submissions/:submissionId/approve',
  'POST /api/submissions/:submissionId/reject',
  'GET /api/seasons/:seasonId/cards',
  'POST /api/seasons/:seasonId/cards',
  'GET /api/seasons/:seasonId/leaderboard',
  'GET /api/seasons/:seasonId/ledger',
  'POST /api/seasons/:seasonId/xp-adjustments',
  'POST /api/seasons/:seasonId/clans/:clanId/leader',
];

const DENIED_ROUTES = [
  'POST /api/seasons/:seasonId/crest-uploads',
  'POST /api/quests/:questId/evidence-uploads',
  'POST /api/quests/:questId/submissions',
  'GET /api/seasons/:seasonId/me/progress',
  'POST /api/seasons/:seasonId/recognition-tokens',
  'GET /api/admin/users',
  'POST /api/admin/users/:userId/approve',
  'POST /api/admin/users/:userId/deactivate',
  'PATCH /api/admin/users/:userId/role',
];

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
      composeDemoSandboxSeeder({
        ...t,
        leaderLogs: t.logs,
        counters: new InMemoryXpCounterRepository(t.members, t.clans, t.users),
        calendar: new DateFnsWeekCalendar(),
        uow: new PassthroughUnitOfWork(),
      }),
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
    it('the @AllowDemo set is exactly the 30-route allowlist (CA1)', () => {
      const allowed = listRoutes(t.app)
        .filter((r) => r.allowDemo)
        .map((r) => `${r.method} ${r.path}`)
        .sort();
      expect(allowed).toEqual([...DEMO_ROUTES].sort());
      expect(allowed).toHaveLength(30);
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
      expect(denied.map((r) => `${r.method} ${r.path}`).sort()).toEqual([...DENIED_ROUTES].sort());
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

    it('registration refuses the reserved participant domain (R38)', async () => {
      const res = await http()
        .post('/api/auth/register')
        .send({ name: 'Intruso', email: 'x@demo.gamequest.invalid', password: 'Senha1234' });
      expect({ status: res.status, code: res.body.code }).toEqual({
        status: 422,
        code: 'EMAIL_DOMAIN_RESERVED',
      });
    });
  });

  describe('organizer sandbox (V1.5, ADR 0010)', () => {
    type Body = Record<string, unknown>;
    const as = async (verb: Verb, path: string, status: number, body?: Body) => {
      const res = await call(verb, `/api${path}`)
        .set(...auth(demoToken))
        .send(body);
      expect({ path, status: res.status, code: res.body.code }).toMatchObject({ path, status });
      return res.body as Body & { [key: string]: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
    };
    const email = (i: number): string => DEMO_PARTICIPANTS[i]!.email;
    const inDays = (days: number): string =>
      new Date(t.clock.now().getTime() + days * 86_400_000).toISOString();

    it('CA2: the sample season can be arbitrated', async () => {
      const list = await as('get', '/seasons', 200);
      expect(list.items).toEqual([
        expect.objectContaining({ name: 'Gincana de Exemplo', status: 'ACTIVE' }),
      ]);
      const sample = list.items[0].seasonId as string;
      await as('get', `/seasons/${sample}`, 200);
      await as('get', `/seasons/${sample}/members`, 200);
      await as('get', `/seasons/${sample}/quests`, 200);
      const { items } = await as('get', `/seasons/${sample}/submissions/pending`, 200);
      expect(items).toHaveLength(4);
      const [first, second] = items as { submissionId: string; questId?: string }[];
      await as('get', `/submissions/${first!.submissionId}`, 200);
      await as('post', `/submissions/${first!.submissionId}/approve`, 200);
      await as('post', `/submissions/${second!.submissionId}/reject`, 200, {
        feedback: 'Envie com mais detalhes.',
      });
      await as('get', `/seasons/${sample}/leaderboard`, 200);
      await as('get', `/seasons/${sample}/ledger`, 200);
    });

    it('CA2: a whole season, from creation to results', async () => {
      const { seasonId } = await as('post', '/seasons', 201, {
        name: 'Minha gincana',
        startsAt: inDays(-1),
        endsAt: inDays(20),
      });
      await as('patch', `/seasons/${seasonId}`, 200, { name: 'Gincana renomeada' });
      const clan = async (name: string): Promise<string> =>
        (await as('post', `/seasons/${seasonId}/clans`, 201, { name, colorHex: '#123456' }))
          .clanId as string;
      const red = await clan('Vermelho');
      const blue = await clan('Azul');
      await as('patch', `/clans/${blue}`, 200, { name: 'Anil' });
      const enroll = async (clanId: string, participantEmail: string): Promise<string> =>
        (await as('post', `/seasons/${seasonId}/members`, 201, { clanId, participantEmail }))
          .memberId as string;
      const lia = await enroll(red, email(0));
      const theo = await enroll(blue, email(3));
      const spare = await enroll(blue, email(6));
      await as('delete', `/members/${spare}`, 200);
      await as('post', `/seasons/${seasonId}/clans/${red}/leader`, 200, { memberId: lia });
      await as('post', `/seasons/${seasonId}/clans/${blue}/leader`, 200, { memberId: theo });
      await as('post', `/seasons/${seasonId}/activate`, 200);
      const { questId } = await as('post', `/seasons/${seasonId}/quests`, 201, {
        scope: 'INDIVIDUAL_GLOBAL',
        title: 'Nova',
        description: 'desc',
        baseXp: 50,
        deadline: inDays(5),
        allowLate: false,
        requiresEvidence: false,
      });
      await as('patch', `/quests/${questId}`, 200, { title: 'Nova missão' });
      await as('get', `/quests/${questId}`, 200);
      await as('post', `/quests/${questId}/publish`, 200);
      await as('post', `/seasons/${seasonId}/cards`, 201, {
        type: 'YELLOW',
        memberId: lia,
        reason: 'Atraso repetido',
      });
      await as('post', `/seasons/${seasonId}/cards`, 201, {
        type: 'RED',
        memberId: theo,
        reason: 'Desrespeito',
        suspendedUntil: inDays(2),
      });
      await as('get', `/seasons/${seasonId}/cards?memberId=${lia}`, 200);
      await as('post', `/seasons/${seasonId}/xp-adjustments`, 201, {
        target: 'MEMBER',
        targetId: lia,
        delta: 30,
        reason: 'Participação',
      });
      await as('post', `/seasons/${seasonId}/close`, 200);
      await as('get', `/seasons/${seasonId}/results`, 200);
    });

    it('CA3: every season-scoped route is refused on another organizer data', async () => {
      const questId = await g.newQuest();
      const submissionId = await g.submit('ana', questId);
      const season = `/seasons/${g.seasonId}`;
      const memberId = g.memberIds.ana;
      const attempts: [Verb, string, Body?][] = [
        ['get', season],
        ['patch', season, { name: 'Invadida' }],
        ['post', `${season}/activate`],
        ['post', `${season}/close`],
        ['get', `${season}/results`],
        ['post', `${season}/clans`, { name: 'Novo', colorHex: '#123456' }],
        ['patch', `/clans/${g.fenix}`, { name: 'Invadido' }],
        ['get', `${season}/members`],
        ['post', `${season}/members`, { clanId: g.fenix, participantEmail: email(0) }],
        ['delete', `/members/${memberId}`],
        ['get', `${season}/quests`],
        [
          'post',
          `${season}/quests`,
          {
            scope: 'INDIVIDUAL_GLOBAL',
            title: 'Alheia',
            description: 'desc',
            baseXp: 10,
            deadline: inDays(5),
            allowLate: false,
            requiresEvidence: false,
          },
        ],
        ['get', `/quests/${questId}`],
        ['patch', `/quests/${questId}`, { title: 'Invadida' }],
        ['post', `/quests/${questId}/publish`],
        ['get', `/submissions/${submissionId}`],
        ['get', `${season}/submissions/pending`],
        ['post', `/submissions/${submissionId}/approve`, {}],
        ['post', `/submissions/${submissionId}/reject`, { feedback: 'Não se aplica aqui.' }],
        ['get', `${season}/cards?memberId=${memberId}`],
        ['post', `${season}/cards`, { type: 'YELLOW', memberId, reason: 'Invasão' }],
        ['get', `${season}/leaderboard`],
        ['get', `${season}/ledger`],
        [
          'post',
          `${season}/xp-adjustments`,
          { target: 'MEMBER', targetId: memberId, delta: 5, reason: 'Invasão' },
        ],
        ['post', `${season}/clans/${g.fenix}/leader`, { memberId }],
      ];
      for (const [verb, path, body] of attempts) {
        const res = await as(verb, path, 403, body);
        expect({ path, code: res.code }).toEqual({ path, code: 'FORBIDDEN_SEASON_SCOPE' });
      }
    });

    it('CA4: real, organizer and unknown e-mails get identical answers', async () => {
      const { seasonId } = await as('post', '/seasons', 201, {
        name: 'Sondagem',
        startsAt: inDays(0),
        endsAt: inDays(10),
      });
      const { clanId } = await as('post', `/seasons/${seasonId}/clans`, 201, {
        name: 'Sonda',
        colorHex: '#123456',
      });
      const answers: unknown[] = [];
      for (const participantEmail of [
        'nobody@x.com',
        'zed@x.com',
        'org@x.com',
        'admin@x.com',
        'nobody@demo.gamequest.invalid',
      ]) {
        const res = await http()
          .post(`/api/seasons/${seasonId}/members`)
          .set(...auth(demoToken))
          .send({ clanId, participantEmail });
        answers.push({ status: res.status, body: res.body as Body });
      }
      expect(answers[0]).toMatchObject({ status: 404, body: { code: 'USER_NOT_FOUND' } });
      for (const answer of answers) expect(answer).toEqual(answers[0]);
    });

    it('R37: the sixth season is refused with 409 DEMO_SEASON_LIMIT', async () => {
      const body = { name: 'Extra', startsAt: inDays(0), endsAt: inDays(10) };
      await as('post', '/seasons', 201, body);
      await as('post', '/seasons', 201, body);
      const res = await as('post', '/seasons', 409, body);
      expect(res.code).toBe('DEMO_SEASON_LIMIT');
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
