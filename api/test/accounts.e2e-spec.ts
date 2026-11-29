import type { AddressInfo } from 'node:net';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { BootstrapAdminUseCase } from '../src/modules/identity/application/use-cases/bootstrap-admin.use-case';
import { createTestApp, type TestApp } from './support/create-test-app';
import { setupGame, type GameSetup } from './support/game-setup';

describe('accounts and roles (e2e, V1.1)', () => {
  let t: TestApp;
  let g: GameSetup;
  let url: string;
  let adminToken: string;
  let adminId: string;
  const sockets: Socket[] = [];
  const http = () => request(t.app.getHttpServer());
  const admin = () => ['Authorization', `Bearer ${adminToken}`] as [string, string];

  const login = (email: string, password: string) =>
    http().post('/api/auth/login').send({ email, password });
  const register = (name: string, email: string) =>
    http().post('/api/auth/register').send({ name, email, password: 'Senha1234' });

  const connect = (token: string): Promise<Socket> =>
    new Promise((resolve, reject) => {
      const socket = io(url, {
        transports: ['websocket'],
        forceNew: true,
        reconnection: false,
        extraHeaders: { cookie: `gq_token=${token}` },
      });
      sockets.push(socket);
      socket.on('connect', () => resolve(socket));
      socket.on('connect_error', (error) => reject(error));
    });

  beforeAll(async () => {
    t = await createTestApp({ realRealtime: true });
    await t.app.listen(0);
    url = `http://127.0.0.1:${(t.app.getHttpServer().address() as AddressInfo).port}`;
    g = await setupGame(t);
    const res = await login('admin@x.com', 'Admin12345').expect(200);
    adminToken = res.body.accessToken as string;
    adminId = res.body.userId as string;
  });
  afterAll(async () => {
    for (const socket of sockets) socket.disconnect();
    await t.app.close();
  });

  it('CA-A1/A2: register => PENDING; login 403 with the right password, 401 with the wrong one; approve => login 200; approve twice => 409', async () => {
    const created = await register('Nova', 'nova@x.com').expect(201);
    expect(created.body.status).toBe('PENDING_APPROVAL');
    const pending = await login('nova@x.com', 'Senha1234').expect(403);
    expect(pending.body.code).toBe('ACCOUNT_PENDING_APPROVAL');
    expect((await login('nova@x.com', 'Errada123').expect(401)).body.code).toBe(
      'INVALID_CREDENTIALS',
    );

    await http()
      .post(`/api/admin/users/${created.body.userId}/approve`)
      .set(...admin())
      .expect(200, { userId: created.body.userId, status: 'ACTIVE' });
    await login('nova@x.com', 'Senha1234').expect(200);
    const again = await http()
      .post(`/api/admin/users/${created.body.userId}/approve`)
      .set(...admin())
      .expect(409);
    expect(again.body.code).toBe('INVALID_ACCOUNT_STATUS');
  });

  it('CA-A3: deactivating a logged user => 401 ACCOUNT_INACTIVE, socket gets account:deactivated and disconnects, login 403; reactivation restores access', async () => {
    const token = g.tokens.zed;
    const zedId = g.userIds.zed;
    await http().get('/api/me').set('Authorization', `Bearer ${token}`).expect(200);
    const socket = await connect(token);
    const events: string[] = [];
    socket.on('account:deactivated', (e: { userId: string }) => events.push(e.userId));
    const closed = new Promise<void>((resolve) => socket.on('disconnect', () => resolve()));

    const out = await http()
      .post(`/api/admin/users/${zedId}/deactivate`)
      .set(...admin())
      .expect(200);
    expect(out.body).toEqual({ userId: zedId, status: 'DEACTIVATED', leadershipsCleared: 0 });
    await closed;
    expect(events).toEqual([zedId]);

    const denied = await http().get('/api/me').set('Authorization', `Bearer ${token}`).expect(401);
    expect(denied.body.code).toBe('ACCOUNT_INACTIVE');
    expect((await login('zed@x.com', 'Senha1234').expect(403)).body.code).toBe(
      'ACCOUNT_DEACTIVATED',
    );
    await expect(connect(token)).rejects.toThrow('UNAUTHORIZED');

    await http()
      .post(`/api/admin/users/${zedId}/approve`)
      .set(...admin())
      .expect(200);
    await http().get('/api/me').set('Authorization', `Bearer ${token}`).expect(200);
  });

  it('CA-R2: ADMIN uses ORGANIZER routes for its own seasons only; others get 403 on /admin/*', async () => {
    const mine = await http()
      .post('/api/seasons')
      .set(...admin())
      .send({ name: 'Do admin', startsAt: '2026-03-01T00:00:00Z', endsAt: '2026-07-01T00:00:00Z' })
      .expect(201);
    const list = await http()
      .get('/api/seasons')
      .set(...admin())
      .expect(200);
    expect(list.body.items).toEqual([
      expect.objectContaining({ seasonId: mine.body.seasonId, role: 'ORGANIZER' }),
    ]);
    const foreign = await http()
      .post(`/api/seasons/${g.seasonId}/clans`)
      .set(...admin())
      .send({ name: 'Intruso', colorHex: '#123456' })
      .expect(403);
    expect(foreign.body.code).toBe('FORBIDDEN_SEASON_SCOPE');

    for (const who of ['org', 'ana'] as const) {
      const res = await http()
        .get('/api/admin/users')
        .set(...g.auth(who))
        .expect(403);
      expect(res.body.code).toBe('FORBIDDEN_ROLE');
    }
    await http().get('/api/admin/users').expect(401);
    const me = await http()
      .get('/api/me')
      .set(...admin())
      .expect(200);
    expect(me.body).toMatchObject({ role: 'ADMIN', status: 'ACTIVE' });
  });

  it('GET /admin/users lists with counts, filters and cursor pagination', async () => {
    const page = await http()
      .get('/api/admin/users?status=ACTIVE&limit=2')
      .set(...admin())
      .expect(200);
    expect(page.body.items).toHaveLength(2);
    expect(page.body.nextCursor).toEqual(expect.any(String));
    expect(page.body.counts).toEqual(
      expect.objectContaining({ pending: expect.any(Number) as number }),
    );
    const next = await http()
      .get(`/api/admin/users?status=ACTIVE&limit=2&cursor=${page.body.nextCursor as string}`)
      .set(...admin())
      .expect(200);
    expect(next.body.items[0].userId).not.toBe(page.body.items[0].userId);
    await http()
      .get('/api/admin/users?limit=999')
      .set(...admin())
      .expect(400);
    await http()
      .get('/api/admin/users?status=NOPE')
      .set(...admin())
      .expect(400);
    const search = await http()
      .get('/api/admin/users?q=ANA')
      .set(...admin())
      .expect(200);
    expect(search.body.items.map((u: { email: string }) => u.email)).toContain('ana@x.com');
  });

  it('CA-R3: role changes apply on the next request; consistency and self/admin guards', async () => {
    const extra = await register('Livre', 'livre@x.com').expect(201);
    await http()
      .post(`/api/admin/users/${extra.body.userId}/approve`)
      .set(...admin())
      .expect(200);
    const token = (await login('livre@x.com', 'Senha1234').expect(200)).body.accessToken as string;
    const body = {
      name: 'Temporada X',
      startsAt: '2026-03-01T00:00:00Z',
      endsAt: '2026-07-01T00:00:00Z',
    };
    await http()
      .post('/api/seasons')
      .set('Authorization', `Bearer ${token}`)
      .send(body)
      .expect(403);

    await http()
      .patch(`/api/admin/users/${extra.body.userId}/role`)
      .set(...admin())
      .send({ role: 'ORGANIZER' })
      .expect(200, { userId: extra.body.userId, role: 'ORGANIZER' });
    await http()
      .post('/api/seasons')
      .set('Authorization', `Bearer ${token}`)
      .send(body)
      .expect(201);
    // dono de temporada aberta nao pode ser rebaixado nem desativado
    const owns = await http()
      .patch(`/api/admin/users/${extra.body.userId}/role`)
      .set(...admin())
      .send({ role: 'PARTICIPANT' })
      .expect(409);
    expect(owns.body.code).toBe('USER_OWNS_OPEN_SEASONS');
    expect(
      (
        await http()
          .post(`/api/admin/users/${extra.body.userId}/deactivate`)
          .set(...admin())
          .expect(409)
      ).body.code,
    ).toBe('USER_OWNS_OPEN_SEASONS');

    const member = await http()
      .patch(`/api/admin/users/${g.userIds.caio}/role`)
      .set(...admin())
      .send({ role: 'ORGANIZER' })
      .expect(409);
    expect(member.body.code).toBe('USER_HAS_OPEN_MEMBERSHIPS');
    expect(
      (
        await http()
          .patch(`/api/admin/users/${g.userIds.org}/role`)
          .set(...admin())
          .send({ role: 'ORGANIZER' })
          .expect(409)
      ).body.code,
    ).toBe('ROLE_UNCHANGED');
    expect(
      (
        await http()
          .patch(`/api/admin/users/${adminId}/role`)
          .set(...admin())
          .send({ role: 'ORGANIZER' })
          .expect(403)
      ).body.code,
    ).toBe('CANNOT_CHANGE_OWN_ACCOUNT');
    await t.app.get(BootstrapAdminUseCase).execute({
      name: 'Admin 2',
      email: 'admin2@x.com',
      password: 'Admin12345',
    });
    const admin2 = [...t.users.items.values()].find((u) => u.email.value === 'admin2@x.com')!;
    expect(
      (
        await http()
          .patch(`/api/admin/users/${admin2.id.value}/role`)
          .set(...admin())
          .send({ role: 'PARTICIPANT' })
          .expect(403)
      ).body.code,
    ).toBe('CANNOT_MODIFY_ADMIN');
    for (const role of ['ADMIN', 'ROOT']) {
      const invalid = await http()
        .patch(`/api/admin/users/${extra.body.userId}/role`)
        .set(...admin())
        .send({ role })
        .expect(422);
      expect(invalid.body.code).toBe('INVALID_ROLE');
    }
  });

  it('CA-A4: deactivating a weekly leader clears leadership and emits leader:changed', async () => {
    const res = await http()
      .post(`/api/admin/users/${g.userIds.ana}/deactivate`)
      .set(...admin())
      .expect(200);
    expect(res.body.leadershipsCleared).toBe(1);
    expect(t.members.items.get(g.memberIds.ana)!.isWeeklyLeader).toBe(false);
  });

  it('CA-L2/CA-R4: a clan without leader blocks clan submissions (403 CLAN_WITHOUT_LEADER) and the quest reports it', async () => {
    const quest = await g.newQuest({ scope: 'CLAN_COLLECTIVE' });
    // Ana (lider da Fenix) foi desativada no teste anterior: Fenix sem lider, Caio tenta enviar
    const submit = await http()
      .post(`/api/quests/${quest}/submissions`)
      .set(...g.auth('caio'))
      .send({ evidenceKeys: [] })
      .expect(403);
    expect(submit.body.code).toBe('CLAN_WITHOUT_LEADER');
    const detail = await http()
      .get(`/api/quests/${quest}`)
      .set(...g.auth('caio'))
      .expect(200);
    expect(detail.body).toMatchObject({ canSubmit: false, blockReason: 'CLAN_WITHOUT_LEADER' });
    // com lider, o nao-lider volta a ver NOT_WEEKLY_LEADER; Ana inativa nao pode ser designada
    await g.assignLeader(g.fenix, 'ana').expect(422);
    await g.assignLeader(g.fenix, 'caio').expect(200);
    const notLeader = await http()
      .post(`/api/quests/${quest}/submissions`)
      .set(...g.auth('bia'))
      .send({ evidenceKeys: [] })
      .expect(201); // Bia e a lider do Dragao
    expect(notLeader.body.status).toBe('PENDING');
  });

  it('CA-B1: crest uploads are organizer-only presigned PUTs with type/size validation', async () => {
    const url = `/api/seasons/${g.seasonId}/crest-uploads`;
    const ok = await http()
      .post(url)
      .set(...g.auth('org'))
      .send({ contentType: 'image/png', size: 1000 })
      .expect(201);
    expect(ok.body.objectKey).toMatch(new RegExp(`^seasons/${g.seasonId}/crests/.+\\.png$`));
    expect(ok.body.uploadUrl).toEqual(expect.any(String));
    expect(ok.body.expiresAt).toEqual(expect.any(String));
    expect(
      (
        await http()
          .post(url)
          .set(...g.auth('org'))
          .send({ contentType: 'image/gif', size: 10 })
          .expect(422)
      ).body.code,
    ).toBe('INVALID_CREST_TYPE');
    expect(
      (
        await http()
          .post(url)
          .set(...g.auth('org'))
          .send({ contentType: 'image/png', size: 2 * 1024 * 1024 + 1 })
          .expect(422)
      ).body.code,
    ).toBe('CREST_TOO_LARGE');
    await http()
      .post(url)
      .set(...g.auth('bia'))
      .send({ contentType: 'image/png', size: 10 })
      .expect(403);

    // CREST_NOT_UPLOADED ate o objeto existir; depois aparece no get-season e no leaderboard
    const create = (key: string) =>
      http()
        .post(`/api/seasons/${g.seasonId}/clans`)
        .set(...g.auth('org'))
        .send({ name: 'Com brasão', colorHex: '#123456', crestKey: key });
    expect((await create(ok.body.objectKey as string).expect(422)).body.code).toBe(
      'CREST_NOT_UPLOADED',
    );
    t.storage.uploaded.add(ok.body.objectKey as string);
    await create(ok.body.objectKey as string).expect(201);
    const season = await http()
      .get(`/api/seasons/${g.seasonId}`)
      .set(...g.auth('org'))
      .expect(200);
    const clan = season.body.clans.find((c: { name: string }) => c.name === 'Com brasão');
    expect(clan.crestUrl).toContain(ok.body.objectKey as string);
    expect(season.body.clans[0]).toHaveProperty('leaderMemberId');
    const board = await http()
      .get(`/api/seasons/${g.seasonId}/leaderboard`)
      .set(...g.auth('bia'))
      .expect(200);
    expect(board.body.clans[0]).toHaveProperty('memberCount');
    expect(
      board.body.clans.find((c: { name: string }) => c.name === 'Com brasão').crestUrl,
    ).toContain(ok.body.objectKey as string);
  });

  it('CA-V1: a V1 avatar payload (6 fields) is accepted and stored normalized; new slots validate', async () => {
    const v1 = {
      body: 'body-02',
      hair: 'hair-03',
      hairColor: '#112233',
      outfit: 'outfit-novice',
      accessories: [],
      frame: 'frame-iron',
    };
    const put = (body: object) =>
      http()
        .put('/api/me/avatar')
        .set(...g.auth('davi'))
        .send(body);
    const saved = await put(v1).expect(200);
    expect(JSON.parse(saved.body.avatarConfigJson)).toEqual({
      ...v1,
      face: 'face-01',
      marking: null,
      headwear: null,
      cape: null,
      eyeColor: '#5B3A1A',
      clothColor: 'clan',
    });
    await put({ ...v1, face: 'face-02', headwear: 'hw-hood', cape: null }).expect(200);
    expect((await put({ ...v1, cape: 'cape-legend' }).expect(403)).body.code).toBe('ITEM_LOCKED');
    expect((await put({ ...v1, marking: 'nope' }).expect(422)).body.code).toBe('ITEM_NOT_FOUND');
    const me = await http()
      .get('/api/me')
      .set(...g.auth('davi'))
      .expect(200);
    expect(JSON.parse(me.body.avatarConfigJson)).toMatchObject({
      face: 'face-02',
      headwear: 'hw-hood',
    });
  });
});
