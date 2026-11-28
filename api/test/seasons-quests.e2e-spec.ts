import request from 'supertest';
import { CreateOrganizerUseCase } from '../src/modules/identity/application/use-cases/create-organizer.use-case';
import { UniqueEntityId } from '../src/shared/domain/value-objects/unique-entity-id.vo';
import { activateAllUsers, createTestApp, type TestApp } from './support/create-test-app';

describe('seasons + quests (e2e)', () => {
  let t: TestApp;
  const http = () => request(t.app.getHttpServer());
  const tokens: Record<string, string> = {};
  const auth = (who: string): [string, string] => ['Authorization', `Bearer ${tokens[who]}`];
  const newId = (): string => UniqueEntityId.create().value;

  let seasonId: string;
  let fenix: string;
  let dragao: string;
  const memberIds: Record<string, string> = {};

  async function login(who: string, email: string, password: string): Promise<void> {
    const { body } = await http().post('/api/auth/login').send({ email, password }).expect(200);
    tokens[who] = body.accessToken as string;
  }

  beforeAll(async () => {
    t = await createTestApp();
    const create = t.app.get(CreateOrganizerUseCase);
    await create.execute({ name: 'Org', email: 'org@x.com', password: 'Organizer123' });
    await create.execute({ name: 'Outro Org', email: 'org2@x.com', password: 'Organizer123' });
    for (const [name, email] of [
      ['Ana', 'ana@x.com'],
      ['Bia', 'bia@x.com'],
      ['Caio', 'caio@x.com'],
      ['Zed', 'zed@x.com'],
    ]) {
      await http()
        .post('/api/auth/register')
        .send({ name, email, password: 'Senha1234' })
        .expect(201);
    }
    activateAllUsers(t);
    await login('org', 'org@x.com', 'Organizer123');
    await login('org2', 'org2@x.com', 'Organizer123');
    for (const who of ['ana', 'bia', 'caio', 'zed']) await login(who, `${who}@x.com`, 'Senha1234');
  });
  afterAll(async () => {
    await t.app.close();
  });

  describe('seasons', () => {
    it('POST /api/seasons -> 201 organizer; 403 participant; 401 anonymous; 400 bad body; 422 bad range', async () => {
      const body = {
        name: 'Temporada 1',
        startsAt: '2026-03-01T00:00:00Z',
        endsAt: '2026-07-01T00:00:00Z',
        maxBonusXp: 40,
      };
      await http().post('/api/seasons').send(body).expect(401);
      const forbidden = await http()
        .post('/api/seasons')
        .set(...auth('ana'))
        .send(body)
        .expect(403);
      expect(forbidden.body.code).toBe('FORBIDDEN_ROLE');
      await http()
        .post('/api/seasons')
        .set(...auth('org'))
        .send({ name: 'x' })
        .expect(400);
      await http()
        .post('/api/seasons')
        .set(...auth('org'))
        .send({ ...body, startsAt: 'banana' })
        .expect(400);
      const range = await http()
        .post('/api/seasons')
        .set(...auth('org'))
        .send({ ...body, endsAt: '2026-02-01T00:00:00Z' })
        .expect(422);
      expect(range.body.code).toBe('INVALID_DATE_RANGE');
      const ok = await http()
        .post('/api/seasons')
        .set(...auth('org'))
        .send(body)
        .expect(201);
      expect(ok.body.status).toBe('DRAFT');
      seasonId = ok.body.seasonId as string;
    });

    it('clans: POST 201, duplicate 409, bad color 400/422, PATCH 200/404, participant 403', async () => {
      const post = (who: string, body: object) =>
        http()
          .post(`/api/seasons/${seasonId}/clans`)
          .set(...auth(who))
          .send(body);
      fenix = (await post('org', { name: 'Fênix', colorHex: '#ff0000' }).expect(201)).body
        .clanId as string;
      dragao = (await post('org', { name: 'Dragão', colorHex: '#00FF00' }).expect(201)).body
        .clanId as string;
      expect(
        (await post('org', { name: 'fênix', colorHex: '#000000' }).expect(409)).body.code,
      ).toBe('CLAN_NAME_TAKEN');
      await post('org', { name: 'Novo', colorHex: 'nope' }).expect(400);
      await post('org', { name: 'Novo', colorHex: '#abc' }).expect(422);
      await post('ana', { name: 'Novo', colorHex: '#000000' }).expect(403);
      await post('org2', { name: 'Novo', colorHex: '#000000' }).expect(403);
      await http()
        .patch(`/api/clans/${fenix}`)
        .set(...auth('org'))
        .send({ colorHex: '#0000ff' })
        .expect(200, { clanId: fenix });
      await http()
        .patch(`/api/clans/${newId()}`)
        .set(...auth('org'))
        .send({})
        .expect(404);
      await http()
        .patch(`/api/clans/${fenix}`)
        .set(...auth('org2'))
        .send({})
        .expect(403);
      await http()
        .patch('/api/clans/not-a-uuid')
        .set(...auth('org'))
        .send({})
        .expect(400);
    });

    it('activation requires clans with members (R3): 409 until enrolled', async () => {
      const activate = (who = 'org') =>
        http()
          .post(`/api/seasons/${seasonId}/activate`)
          .set(...auth(who));
      expect((await activate().expect(409)).body.code).toBe('CLAN_WITHOUT_MEMBERS');
    });

    it('members: enroll 201, 404 unknown user, 409 duplicate, 422 organizer, 400 bad body; list with filter', async () => {
      const enroll = (who: string, body: object) =>
        http()
          .post(`/api/seasons/${seasonId}/members`)
          .set(...auth(who))
          .send(body);
      for (const [name, clanId] of [
        ['ana', fenix],
        ['caio', fenix],
        ['bia', dragao],
      ] as const) {
        const res = await enroll('org', { clanId, participantEmail: `${name}@x.com` }).expect(201);
        memberIds[name] = res.body.memberId as string;
      }
      expect(
        (await enroll('org', { clanId: fenix, participantEmail: 'ana@x.com' }).expect(409)).body
          .code,
      ).toBe('ALREADY_ENROLLED');
      expect(
        (await enroll('org', { clanId: fenix, participantEmail: 'ghost@x.com' }).expect(404)).body
          .code,
      ).toBe('USER_NOT_FOUND');
      expect(
        (await enroll('org', { clanId: fenix, participantEmail: 'org2@x.com' }).expect(422)).body
          .code,
      ).toBe('USER_IS_ORGANIZER');
      expect(
        (await enroll('org', { clanId: newId(), participantEmail: 'zed@x.com' }).expect(404)).body
          .code,
      ).toBe('CLAN_NOT_FOUND');
      await enroll('org', { clanId: 'x', participantEmail: 'zed@x.com' }).expect(400);
      await enroll('ana', { clanId: fenix, participantEmail: 'zed@x.com' }).expect(403);

      const list = await http()
        .get(`/api/seasons/${seasonId}/members`)
        .set(...auth('bia'))
        .expect(200);
      expect(list.body.items).toHaveLength(3);
      const filtered = await http()
        .get(`/api/seasons/${seasonId}/members?clanId=${dragao}`)
        .set(...auth('ana'))
        .expect(200);
      expect(filtered.body.items.map((m: { name: string }) => m.name)).toEqual(['Bia']);
      await http()
        .get(`/api/seasons/${seasonId}/members`)
        .set(...auth('zed'))
        .expect(403);
      await http()
        .get(`/api/seasons/${seasonId}/members?clanId=bad`)
        .set(...auth('ana'))
        .expect(400);
    });

    it('GET /api/seasons lists by role; GET /api/seasons/:id enforces scope (200/403/404/400)', async () => {
      const org = await http()
        .get('/api/seasons')
        .set(...auth('org'))
        .expect(200);
      expect(org.body.items).toEqual([
        expect.objectContaining({ seasonId, role: 'ORGANIZER', status: 'DRAFT' }),
      ]);
      expect(
        (
          await http()
            .get('/api/seasons')
            .set(...auth('org2'))
            .expect(200)
        ).body.items,
      ).toEqual([]);
      expect(
        (
          await http()
            .get('/api/seasons')
            .set(...auth('ana'))
            .expect(200)
        ).body.items[0],
      ).toMatchObject({ seasonId, role: 'PARTICIPANT' });
      expect(
        (
          await http()
            .get('/api/seasons')
            .set(...auth('zed'))
            .expect(200)
        ).body.items,
      ).toEqual([]);

      const season = await http()
        .get(`/api/seasons/${seasonId}`)
        .set(...auth('ana'))
        .expect(200);
      expect(season.body).toMatchObject({
        role: 'PARTICIPANT',
        myClanId: fenix,
        rules: { maxBonusXp: 40, latePenaltyPercent: 20 },
      });
      expect(season.body.clans).toHaveLength(2);
      expect(
        (
          await http()
            .get(`/api/seasons/${seasonId}`)
            .set(...auth('org'))
            .expect(200)
        ).body,
      ).toMatchObject({ role: 'ORGANIZER', myClanId: null });
      await http()
        .get(`/api/seasons/${seasonId}`)
        .set(...auth('zed'))
        .expect(403);
      await http()
        .get(`/api/seasons/${seasonId}`)
        .set(...auth('org2'))
        .expect(403);
      await http()
        .get(`/api/seasons/${newId()}`)
        .set(...auth('ana'))
        .expect(404);
      await http()
        .get('/api/seasons/not-a-uuid')
        .set(...auth('ana'))
        .expect(400);
      await http().get(`/api/seasons/${seasonId}`).expect(401);
    });

    it('PATCH /api/seasons/:id -> 200 owner, 403 participant/other organizer, 400 bad body', async () => {
      await http()
        .patch(`/api/seasons/${seasonId}`)
        .set(...auth('org'))
        .send({ name: 'Temporada Alfa', latePenaltyPercent: 10 })
        .expect(200, { seasonId });
      await http()
        .patch(`/api/seasons/${seasonId}`)
        .set(...auth('ana'))
        .send({ name: 'Hack' })
        .expect(403);
      await http()
        .patch(`/api/seasons/${seasonId}`)
        .set(...auth('org2'))
        .send({ name: 'Hack' })
        .expect(403);
      await http()
        .patch(`/api/seasons/${seasonId}`)
        .set(...auth('org'))
        .send({ latePenaltyPercent: 'x' })
        .expect(400);
      await http()
        .patch(`/api/seasons/${seasonId}`)
        .set(...auth('org'))
        .send({ timezone: 'Mars/Base' })
        .expect(422);
    });

    it('DELETE /api/members/:id works only in DRAFT and for the owner', async () => {
      await http()
        .delete(`/api/members/${memberIds.bia}`)
        .set(...auth('ana'))
        .expect(403);
      await http()
        .delete(`/api/members/${memberIds.bia}`)
        .set(...auth('org2'))
        .expect(403);
      await http()
        .delete(`/api/members/${memberIds.bia}`)
        .set(...auth('org'))
        .expect(200, { memberId: memberIds.bia });
      await http()
        .delete(`/api/members/${memberIds.bia}`)
        .set(...auth('org'))
        .expect(404);
      const res = await http()
        .post(`/api/seasons/${seasonId}/members`)
        .set(...auth('org'))
        .send({ clanId: dragao, participantEmail: 'bia@x.com' })
        .expect(201);
      memberIds.bia = res.body.memberId as string;
    });

    it('results are 409 before closing', async () => {
      expect(
        (
          await http()
            .get(`/api/seasons/${seasonId}/results`)
            .set(...auth('ana'))
            .expect(409)
        ).body.code,
      ).toBe('SEASON_NOT_CLOSED');
    });

    it('POST activate -> 403 non-owner, 200 owner, 409 again', async () => {
      await http()
        .post(`/api/seasons/${seasonId}/activate`)
        .set(...auth('ana'))
        .expect(403);
      await http()
        .post(`/api/seasons/${seasonId}/activate`)
        .set(...auth('org2'))
        .expect(403);
      // CA-L1: sem lider => 409 CLAN_WITHOUT_LEADER com os clanIds; define o lider em DRAFT e ativa
      const blocked = await http()
        .post(`/api/seasons/${seasonId}/activate`)
        .set(...auth('org'))
        .expect(409);
      expect(blocked.body).toMatchObject({ code: 'CLAN_WITHOUT_LEADER' });
      expect((blocked.body.details.clanIds as string[]).sort()).toEqual([fenix, dragao].sort());
      for (const [clanId, who] of [
        [fenix, 'ana'],
        [dragao, 'bia'],
      ] as const) {
        await http()
          .post(`/api/seasons/${seasonId}/clans/${clanId}/leader`)
          .set(...auth('org'))
          .send({ memberId: memberIds[who] })
          .expect(200);
      }
      await http()
        .post(`/api/seasons/${seasonId}/activate`)
        .set(...auth('org'))
        .expect(200, { seasonId, status: 'ACTIVE' });
      expect(
        (
          await http()
            .post(`/api/seasons/${seasonId}/activate`)
            .set(...auth('org'))
            .expect(409)
        ).body.code,
      ).toBe('INVALID_SEASON_STATUS');
      await http()
        .delete(`/api/members/${memberIds.zed ?? memberIds.caio}`)
        .set(...auth('org'))
        .expect(409);
    });

    it('activation fails with fewer than two clans (409)', async () => {
      const s = (
        await http()
          .post('/api/seasons')
          .set(...auth('org2'))
          .send({ name: 'Solo', startsAt: '2026-03-01T00:00:00Z', endsAt: '2026-04-01T00:00:00Z' })
          .expect(201)
      ).body.seasonId as string;
      await http()
        .post(`/api/seasons/${s}/clans`)
        .set(...auth('org2'))
        .send({ name: 'Unico', colorHex: '#123456' })
        .expect(201);
      expect(
        (
          await http()
            .post(`/api/seasons/${s}/activate`)
            .set(...auth('org2'))
            .expect(409)
        ).body.code,
      ).toBe('SEASON_REQUIRES_TWO_CLANS');
    });
  });

  describe('quests and submissions', () => {
    let individualQuest: string;
    let clanQuest: string;
    const future = (days: number): string =>
      new Date(t.clock.now().getTime() + days * 86_400_000).toISOString();
    const quest = (over: object = {}) => ({
      scope: 'INDIVIDUAL_GLOBAL',
      title: 'Missão 1',
      description: 'faça',
      baseXp: 100,
      deadline: future(7),
      allowLate: false,
      requiresEvidence: false,
      ...over,
    });

    it('POST /seasons/:id/quests -> 201 organizer; 400/422/403/404', async () => {
      const post = (who: string, body: object, id = seasonId) =>
        http()
          .post(`/api/seasons/${id}/quests`)
          .set(...auth(who))
          .send(body);
      individualQuest = (await post('org', quest()).expect(201)).body.questId as string;
      clanQuest = (
        await post(
          'org',
          quest({ scope: 'CLAN_COLLECTIVE', title: 'Missão do clã', requiresEvidence: true }),
        ).expect(201)
      ).body.questId as string;
      await post('org', quest({ baseXp: 0 })).expect(400);
      await post('org', quest({ scope: 'OTHER' })).expect(400);
      await post('org', { title: 'x' }).expect(400);
      expect(
        (await post('org', quest({ deadline: '2020-01-01T00:00:00Z' })).expect(422)).body.code,
      ).toBe('DEADLINE_IN_PAST');
      await post('ana', quest()).expect(403);
      await post('org2', quest()).expect(403);
      await post('org', quest(), newId()).expect(404);
    });

    it('participants cannot see drafts; publish -> 200, 409 twice, 403 participant', async () => {
      await http()
        .get(`/api/quests/${individualQuest}`)
        .set(...auth('ana'))
        .expect(404);
      expect(
        (
          await http()
            .get(`/api/seasons/${seasonId}/quests`)
            .set(...auth('ana'))
            .expect(200)
        ).body.items,
      ).toEqual([]);
      expect(
        (
          await http()
            .get(`/api/seasons/${seasonId}/quests`)
            .set(...auth('org'))
            .expect(200)
        ).body.items,
      ).toHaveLength(2);

      await http()
        .patch(`/api/quests/${individualQuest}`)
        .set(...auth('org'))
        .send({ title: 'Missão Alfa', maxBonusPercent: 30 })
        .expect(200, { questId: individualQuest });
      await http()
        .patch(`/api/quests/${individualQuest}`)
        .set(...auth('ana'))
        .send({ title: 'Hack' })
        .expect(403);
      await http()
        .post(`/api/quests/${individualQuest}/publish`)
        .set(...auth('ana'))
        .expect(403);
      const published = await http()
        .post(`/api/quests/${individualQuest}/publish`)
        .set(...auth('org'))
        .expect(200);
      expect(published.body.publishedAt).toBe('2026-03-10T12:00:00.000Z');
      await http()
        .post(`/api/quests/${clanQuest}/publish`)
        .set(...auth('org'))
        .expect(200);
      expect(
        (
          await http()
            .post(`/api/quests/${individualQuest}/publish`)
            .set(...auth('org'))
            .expect(409)
        ).body.code,
      ).toBe('QUEST_NOT_DRAFT');
      expect(
        (
          await http()
            .patch(`/api/quests/${individualQuest}`)
            .set(...auth('org'))
            .send({ title: 'Outra vez' })
            .expect(409)
        ).body.code,
      ).toBe('QUEST_NOT_DRAFT');
      await http()
        .post(`/api/quests/${newId()}/publish`)
        .set(...auth('org'))
        .expect(404);
    });

    it('GET /quests/:id and list reflect canSubmit/blockReason', async () => {
      const asAna = await http()
        .get(`/api/quests/${individualQuest}`)
        .set(...auth('ana'))
        .expect(200);
      expect(asAna.body).toMatchObject({
        title: 'Missão Alfa',
        canSubmit: true,
        blockReason: null,
        maxBonusPercent: 30,
      });
      expect(
        (
          await http()
            .get(`/api/quests/${clanQuest}`)
            .set(...auth('caio'))
            .expect(200)
        ).body,
      ).toMatchObject({ canSubmit: false, blockReason: 'NOT_WEEKLY_LEADER' });
      await http()
        .get(`/api/quests/${individualQuest}`)
        .set(...auth('zed'))
        .expect(403);
      await http()
        .get(`/api/quests/${newId()}`)
        .set(...auth('ana'))
        .expect(404);
      await http()
        .get('/api/quests/xyz')
        .set(...auth('ana'))
        .expect(400);
      await http().get(`/api/quests/${individualQuest}`).expect(401);
      const list = await http()
        .get(`/api/seasons/${seasonId}/quests?scope=CLAN_COLLECTIVE`)
        .set(...auth('ana'))
        .expect(200);
      expect(list.body.items).toHaveLength(1);
      await http()
        .get(`/api/seasons/${seasonId}/quests?scope=BAD`)
        .set(...auth('ana'))
        .expect(400);
      await http()
        .get(`/api/seasons/${seasonId}/quests`)
        .set(...auth('zed'))
        .expect(403);
    });

    it('evidence upload: 201 participant; 422 bad type/size; 403 organizer/outsider; 400 bad body', async () => {
      const post = (who: string, body: object) =>
        http()
          .post(`/api/quests/${individualQuest}/evidence-uploads`)
          .set(...auth(who))
          .send(body);
      const ok = await post('ana', { contentType: 'image/png', size: 1000 }).expect(201);
      expect(ok.body.objectKey).toMatch(/^seasons\/.+\/submissions\/.+\/.+\.png$/);
      expect(ok.body.uploadUrl).toContain(ok.body.objectKey);
      expect(
        (await post('ana', { contentType: 'text/html', size: 10 }).expect(422)).body.code,
      ).toBe('INVALID_EVIDENCE_TYPE');
      expect(
        (await post('ana', { contentType: 'image/png', size: 99_999_999 }).expect(422)).body.code,
      ).toBe('EVIDENCE_TOO_LARGE');
      await post('ana', { contentType: 'image/png' }).expect(400);
      await post('org', { contentType: 'image/png', size: 10 }).expect(403);
      await post('zed', { contentType: 'image/png', size: 10 }).expect(403);
    });

    it('individual submission: 201, duplicate 409, organizer 403, outsider 403, bad body 400', async () => {
      const submit = (who: string, body: object, questId = individualQuest) =>
        http()
          .post(`/api/quests/${questId}/submissions`)
          .set(...auth(who))
          .send(body);
      await submit('ana', {}).expect(400);
      await submit('ana', { evidenceKeys: [], extra: 1 }).expect(400);
      await submit('org', { evidenceKeys: [] }).expect(403);
      await submit('zed', { evidenceKeys: [] }).expect(403);
      const ok = await submit('ana', { text: 'pronto', evidenceKeys: [] }).expect(201);
      expect(ok.body).toMatchObject({ status: 'PENDING', isLate: false });
      expect((await submit('ana', { evidenceKeys: [] }).expect(409)).body.code).toBe(
        'ALREADY_SUBMITTED',
      );

      const detail = await http()
        .get(`/api/submissions/${ok.body.submissionId}`)
        .set(...auth('ana'))
        .expect(200);
      expect(detail.body).toMatchObject({
        questTitle: 'Missão Alfa',
        authorName: 'Ana',
        clanName: 'Fênix',
        text: 'pronto',
      });
      await http()
        .get(`/api/submissions/${ok.body.submissionId}`)
        .set(...auth('org'))
        .expect(200);
      await http()
        .get(`/api/submissions/${ok.body.submissionId}`)
        .set(...auth('caio'))
        .expect(403);
      await http()
        .get(`/api/submissions/${ok.body.submissionId}`)
        .set(...auth('zed'))
        .expect(403);
      await http()
        .get(`/api/submissions/${newId()}`)
        .set(...auth('ana'))
        .expect(404);
      await http()
        .get(`/api/submissions/nope`)
        .set(...auth('ana'))
        .expect(400);
      expect(
        (
          await http()
            .get(`/api/quests/${individualQuest}`)
            .set(...auth('ana'))
            .expect(200)
        ).body.blockReason,
      ).toBe('ALREADY_SUBMITTED');
      expect(
        (
          await http()
            .get(`/api/seasons/${seasonId}/quests`)
            .set(...auth('ana'))
        ).body.items.find((i: { questId: string }) => i.questId === individualQuest),
      ).toMatchObject({ mySubmissionStatus: 'PENDING', mySubmissionId: ok.body.submissionId });
    });

    it('clan quest: non-leader 403 NOT_WEEKLY_LEADER, leader 201 with evidence, second 409', async () => {
      const submit = (who: string, body: object) =>
        http()
          .post(`/api/quests/${clanQuest}/submissions`)
          .set(...auth(who))
          .send(body);
      expect((await submit('caio', { evidenceKeys: [] }).expect(403)).body.code).toBe(
        'NOT_WEEKLY_LEADER',
      );

      // lider da 1a semana: designacao manual e da parte B; aqui marcamos direto no repositorio em memoria
      const ana = [...t.members.items.values()].find((m) => m.id.value === memberIds.ana)!;
      ana.setLeader(true);
      expect((await submit('ana', { evidenceKeys: [] }).expect(422)).body.code).toBe(
        'EVIDENCE_REQUIRED',
      );
      const upload = await http()
        .post(`/api/quests/${clanQuest}/evidence-uploads`)
        .set(...auth('ana'))
        .send({ contentType: 'application/pdf', size: 500 })
        .expect(201);
      expect(
        (await submit('ana', { evidenceKeys: [upload.body.objectKey] }).expect(422)).body.code,
      ).toBe('EVIDENCE_NOT_UPLOADED');
      t.storage.uploaded.add(upload.body.objectKey as string);
      const ok = await submit('ana', {
        text: 'entrega do clã',
        evidenceKeys: [upload.body.objectKey],
      }).expect(201);
      expect(ok.body.status).toBe('PENDING');
      expect(
        (await submit('ana', { evidenceKeys: [upload.body.objectKey] }).expect(409)).body.code,
      ).toBe('ALREADY_SUBMITTED');

      const detail = await http()
        .get(`/api/submissions/${ok.body.submissionId}`)
        .set(...auth('caio'))
        .expect(200);
      expect(detail.body.evidenceUrls).toHaveLength(1);
      await http()
        .get(`/api/submissions/${ok.body.submissionId}`)
        .set(...auth('bia'))
        .expect(403);
    });

    it('red card blocks submission (403 MEMBER_SUSPENDED) until it expires; late and deadline rules', async () => {
      const q = (
        await http()
          .post(`/api/seasons/${seasonId}/quests`)
          .set(...auth('org'))
          .send(quest({ title: 'Terceira', deadline: future(2) }))
          .expect(201)
      ).body.questId as string;
      await http()
        .post(`/api/quests/${q}/publish`)
        .set(...auth('org'))
        .expect(200);
      const submit = (who: string) =>
        http()
          .post(`/api/quests/${q}/submissions`)
          .set(...auth(who))
          .send({ evidenceKeys: [] });

      const bia = [...t.members.items.values()].find((m) => m.id.value === memberIds.bia)!;
      bia.applyRedCard(new Date(t.clock.now().getTime() + 3_600_000));
      expect((await submit('bia').expect(403)).body.code).toBe('MEMBER_SUSPENDED');
      t.clock.advance(3_600_001);
      await submit('bia').expect(201);

      t.clock.advance(3 * 86_400_000); // depois do prazo
      expect((await submit('caio').expect(409)).body.code).toBe('SUBMISSION_DEADLINE_PASSED');
    });

    it('closing the season: 200 owner, results 200 with podium, 409 on repeated close, season-closed rules', async () => {
      await http()
        .post(`/api/seasons/${seasonId}/close`)
        .set(...auth('ana'))
        .expect(403);
      await http()
        .post(`/api/seasons/${seasonId}/close`)
        .set(...auth('org'))
        .expect(200, { seasonId, status: 'CLOSED' });
      expect(
        (
          await http()
            .post(`/api/seasons/${seasonId}/close`)
            .set(...auth('org'))
            .expect(409)
        ).body.code,
      ).toBe('INVALID_SEASON_STATUS');
      const results = await http()
        .get(`/api/seasons/${seasonId}/results`)
        .set(...auth('ana'))
        .expect(200);
      expect(results.body.podium).toHaveLength(2);
      await http()
        .get(`/api/seasons/${seasonId}/results`)
        .set(...auth('zed'))
        .expect(403);
      expect(
        (
          await http()
            .post(`/api/seasons/${seasonId}/quests`)
            .set(...auth('org'))
            .send(quest())
            .expect(409)
        ).body.code,
      ).toBe('SEASON_CLOSED');
      expect(
        (
          await http()
            .patch(`/api/seasons/${seasonId}`)
            .set(...auth('org'))
            .send({ name: 'Tarde demais' })
            .expect(409)
        ).body.code,
      ).toBe('SEASON_CLOSED');
    });
  });
});
