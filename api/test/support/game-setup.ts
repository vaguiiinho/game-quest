import request from 'supertest';
import { BootstrapAdminUseCase } from '../../src/modules/identity/application/use-cases/bootstrap-admin.use-case';
import { CreateOrganizerUseCase } from '../../src/modules/identity/application/use-cases/create-organizer.use-case';
import type { TestApp } from './create-test-app';

/** O minimo que `setupGame` precisa (permite usar relogio real no teste com infra real). */
export type GameHarness = Pick<TestApp, 'app'> & { clock: { now(): Date } };

export const DAY = 86_400_000;
export const PLAYERS = ['ana', 'caio', 'bia', 'davi'] as const;
export type PlayerName = (typeof PLAYERS)[number];
export type Who = PlayerName | 'org' | 'zed';

/**
 * Cenario HTTP completo: organizador, 4 participantes (Fenix: ana+caio; Dragao: bia+davi),
 * 1 outsider (zed), temporada ACTIVE. O relogio de teste comeca em 2026-03-10T12:00Z.
 */
export async function setupGame(t: GameHarness, opts: { activate?: boolean } = {}) {
  const http = () => request(t.app.getHttpServer());
  const tokens = {} as Record<Who, string>;
  const userIds = {} as Record<Who, string>;
  const auth = (who: Who): [string, string] => ['Authorization', `Bearer ${tokens[who]}`];

  const login = async (who: Who, email: string, password: string): Promise<void> => {
    const { body } = await http().post('/api/auth/login').send({ email, password }).expect(200);
    tokens[who] = body.accessToken as string;
    userIds[who] = body.userId as string;
  };

  await t.app
    .get(CreateOrganizerUseCase)
    .execute({ name: 'Org', email: 'org@x.com', password: 'Organizer123' });
  const registered: string[] = [];
  for (const name of [...PLAYERS, 'zed']) {
    const res = await http()
      .post('/api/auth/register')
      .send({
        name: name[0]!.toUpperCase() + name.slice(1),
        email: `${name}@x.com`,
        password: 'Senha1234',
      })
      .expect(201);
    registered.push(res.body.userId as string);
  }
  // V1.1: cadastros nascem pendentes; um admin do seed os aprova
  await t.app
    .get(BootstrapAdminUseCase)
    .execute({ name: 'Admin', email: 'admin@x.com', password: 'Admin12345' });
  const adminLogin = await http()
    .post('/api/auth/login')
    .send({ email: 'admin@x.com', password: 'Admin12345' })
    .expect(200);
  for (const userId of registered) {
    await http()
      .post(`/api/admin/users/${userId}/approve`)
      .set('Authorization', `Bearer ${adminLogin.body.accessToken as string}`)
      .expect(200);
  }
  await login('org', 'org@x.com', 'Organizer123');
  for (const who of [...PLAYERS, 'zed'] as Who[]) await login(who, `${who}@x.com`, 'Senha1234');

  const season = await http()
    .post('/api/seasons')
    .set(...auth('org'))
    .send({ name: 'Temporada 1', startsAt: '2026-03-01T00:00:00Z', endsAt: '2026-07-01T00:00:00Z' })
    .expect(201);
  const seasonId = season.body.seasonId as string;
  const clan = async (name: string, colorHex: string): Promise<string> =>
    (
      await http()
        .post(`/api/seasons/${seasonId}/clans`)
        .set(...auth('org'))
        .send({ name, colorHex })
        .expect(201)
    ).body.clanId as string;
  const fenix = await clan('Fênix', '#FF0000');
  const dragao = await clan('Dragão', '#00FF00');
  const memberIds = {} as Record<PlayerName, string>;
  for (const [name, clanId] of [
    ['ana', fenix],
    ['caio', fenix],
    ['bia', dragao],
    ['davi', dragao],
  ] as const) {
    const res = await http()
      .post(`/api/seasons/${seasonId}/members`)
      .set(...auth('org'))
      .send({ clanId, participantEmail: `${name}@x.com` })
      .expect(201);
    memberIds[name] = res.body.memberId as string;
  }
  if (opts.activate !== false) {
    // R18': um lider por cla antes de ativar
    for (const [name, clanId] of [
      ['ana', fenix],
      ['bia', dragao],
    ] as const) {
      await http()
        .post(`/api/seasons/${seasonId}/clans/${clanId}/leader`)
        .set(...auth('org'))
        .send({ memberId: memberIds[name] })
        .expect(200);
    }
    await http()
      .post(`/api/seasons/${seasonId}/activate`)
      .set(...auth('org'))
      .expect(200);
  }

  const newQuest = async (
    body: {
      scope?: string;
      baseXp?: number;
      title?: string;
      allowLate?: boolean;
      deadline?: string;
    } = {},
  ): Promise<string> => {
    const created = await http()
      .post(`/api/seasons/${seasonId}/quests`)
      .set(...auth('org'))
      .send({
        scope: 'INDIVIDUAL_GLOBAL',
        title: 'Missão',
        description: 'desc',
        baseXp: 100,
        deadline: new Date(t.clock.now().getTime() + 10 * DAY).toISOString(),
        allowLate: true,
        requiresEvidence: false,
        ...body,
      })
      .expect((res) => {
        if (res.status !== 201)
          throw new Error(`create quest ${res.status} ${JSON.stringify(res.body)}`);
      });
    const questId = created.body.questId as string;
    await http()
      .post(`/api/quests/${questId}/publish`)
      .set(...auth('org'))
      .expect(200);
    return questId;
  };

  const submit = async (who: Who, questId: string): Promise<string> =>
    (
      await http()
        .post(`/api/quests/${questId}/submissions`)
        .set(...auth(who))
        .send({ evidenceKeys: [] })
        .expect(201)
    ).body.submissionId as string;

  const approve = (submissionId: string, body: object = {}, who: Who = 'org') =>
    http()
      .post(`/api/submissions/${submissionId}/approve`)
      .set(...auth(who))
      .send(body);

  const assignLeader = (clanId: string, who: PlayerName) =>
    http()
      .post(`/api/seasons/${seasonId}/clans/${clanId}/leader`)
      .set(...auth('org'))
      .send({ memberId: memberIds[who] });

  return {
    http,
    auth,
    tokens,
    userIds,
    seasonId,
    fenix,
    dragao,
    memberIds,
    newQuest,
    submit,
    approve,
    assignLeader,
    iso: (days: number) => new Date(t.clock.now().getTime() + days * DAY).toISOString(),
  };
}

export type GameSetup = Awaited<ReturnType<typeof setupGame>>;
