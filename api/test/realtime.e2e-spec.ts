import type { AddressInfo } from 'node:net';
import { io, type Socket } from 'socket.io-client';
import { ExpireRedCardUseCase } from '../src/modules/arbitration/application/use-cases/expire-red-card.use-case';
import { createTestApp, type TestApp } from './support/create-test-app';
import { DAY, setupGame, type GameSetup } from './support/game-setup';

type Received = { name: string; payload: Record<string, unknown> };

describe('realtime gateway (e2e, Socket.IO with cookie auth)', () => {
  let t: TestApp;
  let g: GameSetup;
  let url: string;
  const sockets: Socket[] = [];
  const logs = new Map<Socket, Received[]>();

  const connect = (token: string | null): Promise<Socket> =>
    new Promise((resolve, reject) => {
      const socket = io(url, {
        transports: ['websocket'],
        forceNew: true,
        reconnection: false,
        extraHeaders: token === null ? {} : { cookie: `gq_token=${token}; other=1` },
      });
      sockets.push(socket);
      const received: Received[] = [];
      logs.set(socket, received);
      socket.onAny((name: string, payload: Record<string, unknown>) =>
        received.push({ name, payload }),
      );
      socket.on('connect', () => resolve(socket));
      socket.on('connect_error', (error) => reject(error));
    });

  const join = (
    socket: Socket,
    seasonId: unknown,
  ): Promise<{ ok: boolean; code?: string; role?: string }> =>
    socket.timeout(2000).emitWithAck('season:join', seasonId);

  const waitFor = async (socket: Socket, name: string, count = 1): Promise<Received[]> => {
    const deadline = Date.now() + 2000;
    while (Date.now() < deadline) {
      const found = (logs.get(socket) ?? []).filter((r) => r.name === name);
      if (found.length >= count) return found;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error(`timeout waiting for ${name}`);
  };
  const names = (socket: Socket): string[] => (logs.get(socket) ?? []).map((r) => r.name);
  const settle = () => new Promise((r) => setTimeout(r, 150));

  let ana: Socket;
  let bia: Socket;
  let org: Socket;
  let zed: Socket;

  beforeAll(async () => {
    t = await createTestApp({ realRealtime: true });
    await t.app.listen(0);
    url = `http://127.0.0.1:${(t.app.getHttpServer().address() as AddressInfo).port}`;
    g = await setupGame(t);
    ana = await connect(g.tokens.ana);
    bia = await connect(g.tokens.bia);
    org = await connect(g.tokens.org);
    zed = await connect(g.tokens.zed);
  });

  afterAll(async () => {
    for (const socket of sockets) socket.disconnect();
    await t.app.close();
  });

  it('rejects connections without a valid gq_token cookie', async () => {
    await expect(connect(null)).rejects.toThrow('UNAUTHORIZED');
    await expect(connect('not-a-jwt')).rejects.toThrow('UNAUTHORIZED');
  });

  it('season:join validates the payload and the season scope (R2)', async () => {
    expect(await join(ana, { seasonId: g.seasonId })).toEqual({ ok: true, role: 'PARTICIPANT' });
    expect(await join(bia, g.seasonId.toUpperCase())).toEqual({ ok: true, role: 'PARTICIPANT' });
    expect(await join(org, { seasonId: g.seasonId })).toEqual({ ok: true, role: 'ORGANIZER' });
    expect(await join(zed, { seasonId: g.seasonId })).toEqual({
      ok: false,
      code: 'FORBIDDEN_SEASON_SCOPE',
    });
    expect(await join(ana, { seasonId: 'nope' })).toEqual({ ok: false, code: 'VALIDATION_ERROR' });
    expect(await join(ana, null)).toEqual({ ok: false, code: 'VALIDATION_ERROR' });
    expect(await join(ana, { seasonId: '6f1c2d3e-4b5a-4c7d-8e9f-0a1b2c3d4e5f' })).toEqual({
      ok: false,
      code: 'FORBIDDEN_SEASON_SCOPE',
    });
  });

  it('CA3: approving broadcasts xp:awarded, leaderboard:updated and rank:promoted to the season room only', async () => {
    const quest = await g.newQuest({ baseXp: 1000, title: 'Missão grande' });
    const submissionId = await g.submit('ana', quest);
    await g.approve(submissionId).expect(200);

    for (const member of [ana, bia, org]) {
      const [xp] = await waitFor(member, 'xp:awarded');
      expect(xp!.payload).toMatchObject({
        seasonId: g.seasonId,
        type: 'SUBMISSION_APPROVED',
        amount: 1000,
        memberId: g.memberIds.ana,
        userId: g.userIds.ana,
        clanId: g.fenix,
        referenceId: submissionId,
      });
      const [board] = await waitFor(member, 'leaderboard:updated');
      expect(board!.payload).toEqual({
        seasonId: g.seasonId,
        clans: [{ clanId: g.fenix, totalXp: 1000 }],
        members: [{ memberId: g.memberIds.ana, seasonXp: 1000 }],
      });
      const [promoted] = await waitFor(member, 'rank:promoted');
      expect(promoted!.payload).toEqual({
        seasonId: g.seasonId,
        userId: g.userIds.ana,
        from: 'NOVICE',
        to: 'EXPLORER',
        historicalXp: 1000,
      });
    }
    await settle();
    expect(names(zed)).toEqual([]); // sem escopo na temporada: nada recebido
  });

  it('card:issued carries the reason only to the carded user; card:expired reaches the user and the season', async () => {
    const reason = 'Comportamento inadequado';
    const until = new Date(t.clock.now().getTime() + 2 * DAY).toISOString();
    const red = await g
      .http()
      .post(`/api/seasons/${g.seasonId}/cards`)
      .set(...g.auth('org'))
      .send({ memberId: g.memberIds.bia, type: 'RED', reason, suspendedUntil: until })
      .expect(201);

    const [own] = await waitFor(bia, 'card:issued');
    expect(own!.payload).toMatchObject({
      userId: g.userIds.bia,
      type: 'RED',
      suspendedUntil: until,
      reason,
    });
    const [others] = await waitFor(ana, 'card:issued');
    expect(others!.payload).toMatchObject({
      userId: g.userIds.bia,
      type: 'RED',
      suspendedUntil: until,
    });
    expect(others!.payload).not.toHaveProperty('reason');
    await settle();
    expect(names(bia).filter((n) => n === 'card:issued')).toHaveLength(1); // sem duplicata

    t.clock.advance(3 * DAY);
    await t.app.get(ExpireRedCardUseCase).execute({ cardId: red.body.cardId as string });
    for (const member of [bia, ana, org]) {
      const [expired] = await waitFor(member, 'card:expired');
      expect(expired!.payload).toEqual({
        seasonId: g.seasonId,
        cardId: red.body.cardId,
        memberId: g.memberIds.bia,
        userId: g.userIds.bia,
      });
    }
  });

  it('leader:changed is broadcast to the season when the organizer designates a leader', async () => {
    // a lideranca da Bia ja foi removida pelo cartao vermelho (leader:changed com userId null)
    const before = names(ana).filter((n) => n === 'leader:changed').length;
    await g.assignLeader(g.dragao, 'davi').expect(200);
    const changed = (await waitFor(ana, 'leader:changed', before + 1)).at(-1);
    expect(changed!.payload).toMatchObject({
      seasonId: g.seasonId,
      clanId: g.dragao,
      userId: g.userIds.davi,
    });
    expect(changed!.payload.weekStart).toEqual(expect.any(String));
    await settle();
    expect(names(zed)).toEqual([]);
  });
});
