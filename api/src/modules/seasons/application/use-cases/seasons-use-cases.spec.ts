import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import { CrestKey } from '../../domain/crest-key.vo';
import { buildSeasonsFixture, seedDraftSeason } from '../../testing/seasons-fixture';

const newId = (): string => UniqueEntityId.create().value;

describe('CreateSeasonUseCase', () => {
  it('creates a DRAFT season with default rules', async () => {
    const f = buildSeasonsFixture();
    const org = f.addUser('ORGANIZER', 'Org');
    const out = await f.createSeason.execute({
      actorId: org.id,
      name: 'Temp',
      startsAt: '2026-03-01T00:00:00Z',
      endsAt: '2026-06-01T00:00:00Z',
      maxBonusXp: 30,
    });
    expect(out.status).toBe('DRAFT');
    const saved = f.seasons.items.get(out.seasonId)!;
    expect(saved.rules.toPrimitives()).toMatchObject({ latePenaltyPercent: 20, maxBonusXp: 30 });
  });

  it('rejects participants, unknown actors and invalid data', async () => {
    const f = buildSeasonsFixture();
    const ana = f.addUser('PARTICIPANT', 'Ana');
    const base = { name: 'Temp', startsAt: '2026-03-01T00:00:00Z', endsAt: '2026-06-01T00:00:00Z' };
    await expect(f.createSeason.execute({ ...base, actorId: ana.id })).rejects.toMatchObject({
      code: 'FORBIDDEN_ROLE',
    });
    await expect(f.createSeason.execute({ ...base, actorId: newId() })).rejects.toMatchObject({
      code: 'FORBIDDEN_ROLE',
    });
    const org = f.addUser('ORGANIZER', 'Org');
    await expect(
      f.createSeason.execute({ ...base, actorId: org.id, endsAt: '2026-02-01T00:00:00Z' }),
    ).rejects.toMatchObject({ code: 'INVALID_DATE_RANGE' });
    await expect(
      f.createSeason.execute({ ...base, actorId: org.id, startsAt: 'banana' }),
    ).rejects.toMatchObject({ code: 'INVALID_DATE' });
    await expect(
      f.createSeason.execute({ ...base, actorId: org.id, name: 'x' }),
    ).rejects.toMatchObject({ code: 'INVALID_SEASON_NAME' });
    await expect(
      f.createSeason.execute({ ...base, actorId: org.id, latePenaltyPercent: 500 }),
    ).rejects.toMatchObject({ category: 'VALIDATION' });
  });
});

describe('UpdateSeasonUseCase', () => {
  it('updates name, period and rules; reschedules job only for active timezone change', async () => {
    const f = buildSeasonsFixture();
    const s = await seedDraftSeason(f);
    await f.updateSeason.execute({
      actorId: s.organizer.id,
      seasonId: s.seasonId,
      name: 'Renomeada',
      endsAt: '2026-07-01T00:00:00Z',
      latePenaltyPercent: 10,
      timezone: 'UTC',
    });
    const saved = f.seasons.items.get(s.seasonId)!;
    expect(saved.name.value).toBe('Renomeada');
    expect(saved.period.end.toISOString()).toBe('2026-07-01T00:00:00.000Z');
    expect(saved.rules.latePenaltyPercent.value).toBe(10);
    expect(f.scheduler.scheduled).toHaveLength(0); // DRAFT: nada a reagendar

    await f.activateSeason.execute({ actorId: s.organizer.id, seasonId: s.seasonId });
    f.scheduler.scheduled.length = 0;
    await f.updateSeason.execute({
      actorId: s.organizer.id,
      seasonId: s.seasonId,
      startsAt: '2026-03-02T00:00:00Z',
    });
    expect(f.scheduler.scheduled).toHaveLength(0);
    await f.updateSeason.execute({
      actorId: s.organizer.id,
      seasonId: s.seasonId,
      timezone: 'America/Sao_Paulo',
    });
    expect(f.scheduler.scheduled).toEqual([
      { seasonId: s.seasonId, timezone: 'America/Sao_Paulo' },
    ]);
  });

  it('enforces existence, ownership and not-closed', async () => {
    const f = buildSeasonsFixture();
    const s = await seedDraftSeason(f);
    await expect(
      f.updateSeason.execute({ actorId: s.organizer.id, seasonId: newId() }),
    ).rejects.toMatchObject({ code: 'SEASON_NOT_FOUND' });
    await expect(
      f.updateSeason.execute({ actorId: s.ana.id, seasonId: s.seasonId }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN_SEASON_SCOPE' });
    await f.activateSeason.execute({ actorId: s.organizer.id, seasonId: s.seasonId });
    await f.closeSeason.execute({ actorId: s.organizer.id, seasonId: s.seasonId });
    await expect(
      f.updateSeason.execute({ actorId: s.organizer.id, seasonId: s.seasonId, name: 'Outro' }),
    ).rejects.toMatchObject({ code: 'SEASON_CLOSED' });
  });
});

describe('ActivateSeasonUseCase (R3/R4)', () => {
  it('activates a valid season and schedules the weekly job', async () => {
    const f = buildSeasonsFixture();
    const s = await seedDraftSeason(f);
    const out = await f.activateSeason.execute({ actorId: s.organizer.id, seasonId: s.seasonId });
    expect(out.status).toBe('ACTIVE');
    expect(f.scheduler.scheduled).toEqual([
      { seasonId: s.seasonId, timezone: 'America/Sao_Paulo' },
    ]);
    await expect(
      f.activateSeason.execute({ actorId: s.organizer.id, seasonId: s.seasonId }),
    ).rejects.toMatchObject({ code: 'INVALID_SEASON_STATUS' });
  });

  it("fails with CLAN_WITHOUT_LEADER listing the clans, then activates once led (R18')", async () => {
    const f = buildSeasonsFixture();
    const s = await seedDraftSeason(f, { leaders: false });
    const attempt = { actorId: s.organizer.id, seasonId: s.seasonId };
    await expect(f.activateSeason.execute(attempt)).rejects.toMatchObject({
      code: 'CLAN_WITHOUT_LEADER',
      category: 'CONFLICT',
      details: { clanIds: expect.arrayContaining([s.fenix, s.dragao]) as string[] },
    });
    expect(f.scheduler.scheduled).toHaveLength(0);
    await f.members.setWeeklyLeader(UniqueEntityId.restore(s.anaMemberId), true);
    await expect(f.activateSeason.execute(attempt)).rejects.toMatchObject({
      details: { clanIds: [s.dragao] },
    });
    await f.members.setWeeklyLeader(UniqueEntityId.restore(s.biaMemberId), true);
    await expect(f.activateSeason.execute(attempt)).resolves.toMatchObject({ status: 'ACTIVE' });
  });

  it('fails with fewer than two clans or with an empty clan', async () => {
    const f = buildSeasonsFixture();
    const org = f.addUser('ORGANIZER', 'Org');
    const { seasonId } = await f.createSeason.execute({
      actorId: org.id,
      name: 'Temp',
      startsAt: '2026-03-01T00:00:00Z',
      endsAt: '2026-06-01T00:00:00Z',
    });
    await f.createClan.execute({ actorId: org.id, seasonId, name: 'Fênix', colorHex: '#ff0000' });
    await expect(f.activateSeason.execute({ actorId: org.id, seasonId })).rejects.toMatchObject({
      code: 'SEASON_REQUIRES_TWO_CLANS',
    });
    await f.createClan.execute({ actorId: org.id, seasonId, name: 'Dragão', colorHex: '#00ff00' });
    await expect(f.activateSeason.execute({ actorId: org.id, seasonId })).rejects.toMatchObject({
      code: 'CLAN_WITHOUT_MEMBERS',
    });
    expect(f.scheduler.scheduled).toHaveLength(0);
    expect(f.seasons.items.get(seasonId)!.status).toBe('DRAFT');
  });

  it('is organizer-only', async () => {
    const f = buildSeasonsFixture();
    const s = await seedDraftSeason(f);
    await expect(
      f.activateSeason.execute({ actorId: s.ana.id, seasonId: s.seasonId }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN_SEASON_SCOPE' });
    const other = f.addUser('ORGANIZER', 'Other');
    await expect(
      f.activateSeason.execute({ actorId: other.id, seasonId: s.seasonId }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN_SEASON_SCOPE' });
  });
});

describe('CloseSeasonUseCase + GetSeasonResultsUseCase (R21)', () => {
  it('snapshots podium and highlights, cancels the job, and exposes results', async () => {
    const f = buildSeasonsFixture();
    const s = await seedDraftSeason(f);
    await f.activateSeason.execute({ actorId: s.organizer.id, seasonId: s.seasonId });
    await expect(
      f.getResults.execute({ actorId: s.ana.id, seasonId: s.seasonId }),
    ).rejects.toMatchObject({ code: 'SEASON_NOT_CLOSED' });

    f.clans.items.get(s.dragao)!.applyXp(80);
    f.clans.items.get(s.fenix)!.applyXp(50);
    f.highlights.stats = [
      {
        memberId: s.anaMemberId,
        userId: s.ana.id,
        name: 'Ana',
        rank: 'NOVICE',
        avatarConfigJson: '{}',
        seasonXp: 50,
        earlyApprovals: 1,
        approvals: 1,
        receivedCard: false,
      },
    ];
    const callsBefore = f.uow.calls;
    const out = await f.closeSeason.execute({ actorId: s.organizer.id, seasonId: s.seasonId });
    expect(out.status).toBe('CLOSED');
    expect(f.scheduler.cancelled).toEqual([s.seasonId]);
    expect(f.uow.calls - callsBefore).toBe(1);

    const results = await f.getResults.execute({ actorId: s.ana.id, seasonId: s.seasonId });
    expect(results.podium.map((p) => [p.position, p.name, p.totalXp])).toEqual([
      [1, 'Dragão', 80],
      [2, 'Fênix', 50],
    ]);
    expect(results.podium.map((p) => p.crestUrl)).toEqual([null, null]);
    const crest = `seasons/${s.seasonId}/crests/${newId()}.png`;
    f.clans.items.get(s.dragao)!.changeCrest(CrestKey.create(crest, s.seasonId));
    expect(
      (await f.getResults.execute({ actorId: s.ana.id, seasonId: s.seasonId })).podium[0]!.crestUrl,
    ).toBe(`https://storage.test/get/${crest}?expires=600`);
    expect(results.highlights.map((h) => h.badge)).toEqual(['MVP', 'VELOCISTA', 'INABALAVEL']);
    expect(
      (await f.getResults.execute({ actorId: s.organizer.id, seasonId: s.seasonId })).podium,
    ).toHaveLength(2);
    await expect(
      f.getResults.execute({ actorId: f.addUser('PARTICIPANT', 'Zed').id, seasonId: s.seasonId }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN_SEASON_SCOPE' });
  });

  it('cannot close a DRAFT or already closed season, nor as non-owner', async () => {
    const f = buildSeasonsFixture();
    const s = await seedDraftSeason(f);
    await expect(
      f.closeSeason.execute({ actorId: s.organizer.id, seasonId: s.seasonId }),
    ).rejects.toMatchObject({ code: 'INVALID_SEASON_STATUS' });
    await expect(
      f.closeSeason.execute({ actorId: s.ana.id, seasonId: s.seasonId }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN_SEASON_SCOPE' });
    await f.activateSeason.execute({ actorId: s.organizer.id, seasonId: s.seasonId });
    await f.closeSeason.execute({ actorId: s.organizer.id, seasonId: s.seasonId });
    await expect(
      f.closeSeason.execute({ actorId: s.organizer.id, seasonId: s.seasonId }),
    ).rejects.toMatchObject({ code: 'INVALID_SEASON_STATUS' });
    expect(f.results.items.size).toBe(1);
  });
});

describe('ListSeasonsUseCase', () => {
  it('lists own seasons for organizers and enrolled seasons for participants', async () => {
    const f = buildSeasonsFixture();
    const s = await seedDraftSeason(f);
    const other = f.addUser('ORGANIZER', 'Other');
    await f.createSeason.execute({
      actorId: other.id,
      name: 'Alheia',
      startsAt: '2026-03-01T00:00:00Z',
      endsAt: '2026-06-01T00:00:00Z',
    });
    const org = await f.listSeasons.execute({ actorId: s.organizer.id });
    expect(org.items).toEqual([
      expect.objectContaining({
        seasonId: s.seasonId,
        role: 'ORGANIZER',
        status: 'DRAFT',
        startsAt: '2026-03-01T00:00:00.000Z',
      }),
    ]);
    expect(org.items[0]!.clansWithoutLeader).toBe(0);
    const ana = await f.listSeasons.execute({ actorId: s.ana.id });
    expect(ana.items).toEqual([
      expect.objectContaining({
        seasonId: s.seasonId,
        role: 'PARTICIPANT',
        clansWithoutLeader: 0,
      }),
    ]);
    expect(
      (await f.listSeasons.execute({ actorId: f.addUser('PARTICIPANT', 'Zed').id })).items,
    ).toEqual([]);
  });
});

describe('ListSeasonsUseCase (admin and clansWithoutLeader)', () => {
  it('counts clans without leader for DRAFT/ACTIVE only, for the owner only', async () => {
    const f = buildSeasonsFixture();
    const s = await seedDraftSeason(f, { leaders: false });
    const owner = { actorId: s.organizer.id };
    expect((await f.listSeasons.execute(owner)).items[0]!.clansWithoutLeader).toBe(2);
    await f.members.setWeeklyLeader(UniqueEntityId.restore(s.anaMemberId), true);
    expect((await f.listSeasons.execute(owner)).items[0]!.clansWithoutLeader).toBe(1);
    expect((await f.listSeasons.execute({ actorId: s.ana.id })).items[0]!.clansWithoutLeader).toBe(
      0,
    );
    await f.members.setWeeklyLeader(UniqueEntityId.restore(s.biaMemberId), true);
    await f.activateSeason.execute({ ...owner, seasonId: s.seasonId });
    await f.closeSeason.execute({ ...owner, seasonId: s.seasonId });
    await f.members.setWeeklyLeader(UniqueEntityId.restore(s.biaMemberId), false);
    expect((await f.listSeasons.execute(owner)).items[0]!.clansWithoutLeader).toBe(0);
  });

  it('an ADMIN lists the seasons it owns with role ORGANIZER and can create seasons (D5)', async () => {
    const f = buildSeasonsFixture();
    const admin = f.addUser('ADMIN', 'Root');
    const { seasonId } = await f.createSeason.execute({
      actorId: admin.id,
      name: 'Do Admin',
      startsAt: '2026-03-01T00:00:00Z',
      endsAt: '2026-06-01T00:00:00Z',
    });
    const list = await f.listSeasons.execute({ actorId: admin.id });
    expect(list.items).toEqual([
      expect.objectContaining({ seasonId, role: 'ORGANIZER', clansWithoutLeader: 0 }),
    ]);
  });
});

describe('GetSeasonUseCase', () => {
  it('returns rules, clans with crest url, leader and my clan', async () => {
    const f = buildSeasonsFixture();
    const s = await seedDraftSeason(f);
    const crest = `seasons/${s.seasonId}/crests/${newId()}.png`;
    f.storage.uploaded.add(crest);
    await f.updateClan.execute({ actorId: s.organizer.id, clanId: s.fenix, crestKey: crest });
    f.storage.uploaded.add(crest);

    const asAna = await f.getSeason.execute({ actorId: s.ana.id, seasonId: s.seasonId });
    expect(asAna).toMatchObject({
      role: 'PARTICIPANT',
      myClanId: s.fenix,
      status: 'DRAFT',
      rules: { latePenaltyPercent: 20, maxBonusXp: null },
    });
    const fenix = asAna.clans.find((c) => c.clanId === s.fenix)!;
    expect(fenix).toMatchObject({
      name: 'Fênix',
      colorHex: '#FF0000',
      memberCount: 1,
      leaderUserId: s.ana.id,
      leaderMemberId: s.anaMemberId,
      leaderName: 'Ana',
      totalXp: 0,
    });
    expect(fenix.crestUrl).toContain(crest);
    expect(asAna.clans.find((c) => c.clanId === s.dragao)).toMatchObject({
      crestUrl: null,
      leaderUserId: s.bia.id,
      leaderName: 'Bia',
    });
    await f.members.setWeeklyLeader(UniqueEntityId.restore(s.biaMemberId), false);
    expect(
      (await f.getSeason.execute({ actorId: s.ana.id, seasonId: s.seasonId })).clans.find(
        (c) => c.clanId === s.dragao,
      ),
    ).toMatchObject({ leaderUserId: null, leaderMemberId: null, leaderName: null });

    const asOrg = await f.getSeason.execute({ actorId: s.organizer.id, seasonId: s.seasonId });
    expect(asOrg).toMatchObject({ role: 'ORGANIZER', myClanId: null });
  });

  it('404 for unknown and 403 for outsiders', async () => {
    const f = buildSeasonsFixture();
    const s = await seedDraftSeason(f);
    await expect(
      f.getSeason.execute({ actorId: s.ana.id, seasonId: newId() }),
    ).rejects.toMatchObject({ code: 'SEASON_NOT_FOUND' });
    await expect(
      f.getSeason.execute({ actorId: f.addUser('PARTICIPANT', 'Zed').id, seasonId: s.seasonId }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN_SEASON_SCOPE' });
  });
});

describe('Clans', () => {
  it('rejects duplicated names (case-insensitive) and closed seasons, and validates fields', async () => {
    const f = buildSeasonsFixture();
    const s = await seedDraftSeason(f);
    const base = { actorId: s.organizer.id, seasonId: s.seasonId };
    await expect(
      f.createClan.execute({ ...base, name: 'fênix', colorHex: '#000000' }),
    ).rejects.toMatchObject({ code: 'CLAN_NAME_TAKEN' });
    await expect(
      f.createClan.execute({ ...base, name: 'Novo', colorHex: 'red' }),
    ).rejects.toMatchObject({ code: 'INVALID_COLOR' });
    await expect(
      f.createClan.execute({ ...base, name: 'Novo', colorHex: '#000000', crestKey: 'bad' }),
    ).rejects.toMatchObject({ code: 'INVALID_CREST_KEY' });
    await expect(
      f.createClan.execute({ ...base, actorId: s.ana.id, name: 'Novo', colorHex: '#000000' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN_SEASON_SCOPE' });
    const crest = `seasons/${s.seasonId}/crests/${newId()}.webp`;
    await expect(
      f.createClan.execute({ ...base, name: 'Com Brasão', colorHex: '#000000', crestKey: crest }),
    ).rejects.toMatchObject({ code: 'CREST_NOT_UPLOADED', category: 'VALIDATION' });
    f.storage.uploaded.add(crest);
    const withCrest = await f.createClan.execute({
      ...base,
      name: 'Com Brasão',
      colorHex: '#000000',
      crestKey: crest,
    });
    expect(f.clans.items.get(withCrest.clanId)!.crestKey).not.toBeNull();
    await f.activateSeason.execute({ ...base }).catch(() => undefined); // clan without members: stays DRAFT
    f.seasons.items.get(s.seasonId)!.activate(
      [
        { clanId: 'a', memberCount: 1, hasLeader: true },
        { clanId: 'b', memberCount: 1, hasLeader: true },
      ],
      new Date(),
    );
    f.seasons.items.get(s.seasonId)!.close(new Date());
    await expect(
      f.createClan.execute({ ...base, name: 'Tarde', colorHex: '#000000' }),
    ).rejects.toMatchObject({ code: 'SEASON_CLOSED' });
  });

  it('updates name, color and crest; blocks duplicates, unknown and foreign access', async () => {
    const f = buildSeasonsFixture();
    const s = await seedDraftSeason(f);
    const org = s.organizer.id;
    await f.updateClan.execute({
      actorId: org,
      clanId: s.fenix,
      name: 'Fênix Renascida',
      colorHex: '#0000ff',
    });
    expect(f.clans.items.get(s.fenix)!.name.value).toBe('Fênix Renascida');
    await f.updateClan.execute({ actorId: org, clanId: s.fenix, name: 'Fênix Renascida' }); // same clan, same name
    const crest = `seasons/${s.seasonId}/crests/${newId()}.jpg`;
    await expect(
      f.updateClan.execute({ actorId: org, clanId: s.fenix, crestKey: crest }),
    ).rejects.toMatchObject({ code: 'CREST_NOT_UPLOADED' });
    f.storage.uploaded.add(crest);
    await f.updateClan.execute({ actorId: org, clanId: s.fenix, crestKey: crest });
    expect(f.clans.items.get(s.fenix)!.crestKey?.value).toBe(crest);
    await f.updateClan.execute({ actorId: org, clanId: s.fenix, crestKey: null });
    expect(f.clans.items.get(s.fenix)!.crestKey).toBeNull();
    await expect(
      f.updateClan.execute({ actorId: org, clanId: s.fenix, name: 'dragão' }),
    ).rejects.toMatchObject({ code: 'CLAN_NAME_TAKEN' });
    await expect(f.updateClan.execute({ actorId: org, clanId: newId() })).rejects.toMatchObject({
      code: 'CLAN_NOT_FOUND',
    });
    await expect(
      f.updateClan.execute({ actorId: s.ana.id, clanId: s.fenix }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN_SEASON_SCOPE' });
  });
});

describe('Members', () => {
  it('enrolls, lists with filters and removes in DRAFT only', async () => {
    const f = buildSeasonsFixture();
    const s = await seedDraftSeason(f);
    const list = await f.listMembers.execute({ actorId: s.organizer.id, seasonId: s.seasonId });
    expect(list.items).toHaveLength(2);
    expect(list.items.find((m) => m.userId === s.ana.id)).toMatchObject({
      name: 'Ana',
      clanId: s.fenix,
      redCardUntil: null,
      rank: 'NOVICE',
      seasonXp: 0,
    });
    const filtered = await f.listMembers.execute({
      actorId: s.bia.id,
      seasonId: s.seasonId,
      clanId: s.dragao,
    });
    expect(filtered.items.map((m) => m.name)).toEqual(['Bia']);
    f.members.items.get(s.anaMemberId)!.applyRedCard(new Date('2026-04-01T00:00:00Z'));
    expect(
      (await f.listMembers.execute({ actorId: s.bia.id, seasonId: s.seasonId })).items.find(
        (m) => m.name === 'Ana',
      )!.redCardUntil,
    ).toBe('2026-04-01T00:00:00.000Z');
    await expect(
      f.listMembers.execute({ actorId: f.addUser('PARTICIPANT', 'Zed').id, seasonId: s.seasonId }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN_SEASON_SCOPE' });

    await f.removeMember.execute({ actorId: s.organizer.id, memberId: s.anaMemberId });
    expect(f.members.items.has(s.anaMemberId)).toBe(false);
    await expect(
      f.removeMember.execute({ actorId: s.organizer.id, memberId: s.anaMemberId }),
    ).rejects.toMatchObject({ code: 'MEMBER_NOT_FOUND' });
    await expect(
      f.removeMember.execute({ actorId: s.ana.id, memberId: s.biaMemberId }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN_SEASON_SCOPE' });
    f.seasons.items.get(s.seasonId)!.activate(
      [
        { clanId: 'a', memberCount: 1, hasLeader: true },
        { clanId: 'b', memberCount: 1, hasLeader: true },
      ],
      new Date(),
    );
    await expect(
      f.removeMember.execute({ actorId: s.organizer.id, memberId: s.biaMemberId }),
    ).rejects.toMatchObject({ code: 'INVALID_SEASON_STATUS' });
  });

  it('validates enrollment rules (R1/R3)', async () => {
    const f = buildSeasonsFixture();
    const s = await seedDraftSeason(f);
    const base = { actorId: s.organizer.id, seasonId: s.seasonId, clanId: s.fenix };
    await expect(
      f.enrollMember.execute({ ...base, participantEmail: 'ANA@x.com' }),
    ).rejects.toMatchObject({ code: 'ALREADY_ENROLLED' });
    await expect(
      f.enrollMember.execute({ ...base, participantEmail: 'nobody@x.com' }),
    ).rejects.toMatchObject({ code: 'USER_NOT_FOUND' });
    await expect(
      f.enrollMember.execute({ ...base, participantEmail: s.organizer.email }),
    ).rejects.toMatchObject({ code: 'USER_IS_ORGANIZER' });
    await expect(
      f.enrollMember.execute({ ...base, participantEmail: f.addUser('ADMIN', 'Root').email }),
    ).rejects.toMatchObject({ code: 'USER_IS_ORGANIZER' });
    // R30: USER_IS_DEMO (antes de USER_NOT_ACTIVE)
    await expect(
      f.enrollMember.execute({
        ...base,
        participantEmail: f.addUser('DEMO', 'Demo', 'DEACTIVATED').email,
      }),
    ).rejects.toMatchObject({ code: 'USER_IS_DEMO', category: 'VALIDATION' });
    for (const status of ['PENDING_APPROVAL', 'DEACTIVATED'] as const) {
      await expect(
        f.enrollMember.execute({
          ...base,
          participantEmail: f.addUser('PARTICIPANT', `Inativo${status.length}`, status).email,
        }),
      ).rejects.toMatchObject({ code: 'USER_NOT_ACTIVE', category: 'VALIDATION' });
    }
    // ordem: USER_IS_ORGANIZER antes de USER_NOT_ACTIVE
    await expect(
      f.enrollMember.execute({
        ...base,
        participantEmail: f.addUser('ORGANIZER', 'OrgInativo', 'DEACTIVATED').email,
      }),
    ).rejects.toMatchObject({ code: 'USER_IS_ORGANIZER' });
    await expect(
      f.enrollMember.execute({
        ...base,
        clanId: newId(),
        participantEmail: f.addUser('PARTICIPANT', 'Cris').email,
      }),
    ).rejects.toMatchObject({ code: 'CLAN_NOT_FOUND' });
    await expect(
      f.enrollMember.execute({ ...base, actorId: s.ana.id, participantEmail: 'x@x.com' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN_SEASON_SCOPE' });

    // cla de outra temporada
    const other = await f.createSeason.execute({
      actorId: s.organizer.id,
      name: 'Outra',
      startsAt: '2026-03-01T00:00:00Z',
      endsAt: '2026-06-01T00:00:00Z',
    });
    const foreign = await f.createClan.execute({
      actorId: s.organizer.id,
      seasonId: other.seasonId,
      name: 'Alheio',
      colorHex: '#123456',
    });
    await expect(
      f.enrollMember.execute({
        ...base,
        clanId: foreign.clanId,
        participantEmail: f.addUser('PARTICIPANT', 'Dani').email,
      }),
    ).rejects.toMatchObject({ code: 'CLAN_NOT_FOUND' });

    const cris = f.addUser('PARTICIPANT', 'Edu');
    expect(
      (await f.enrollMember.execute({ ...base, participantEmail: ` ${cris.email.toUpperCase()} ` }))
        .userId,
    ).toBe(cris.id);
  });
});

describe('demo sandbox rules (V1.5)', () => {
  const season = {
    name: 'Temp',
    startsAt: '2026-03-01T00:00:00Z',
    endsAt: '2026-06-01T00:00:00Z',
  };

  it('R37: the demo account holds at most 5 seasons; other roles are not limited', async () => {
    const f = buildSeasonsFixture();
    const demo = f.addUser('DEMO', 'Demo');
    const org = f.addUser('ORGANIZER', 'Org');
    for (let i = 0; i < 5; i++) {
      await f.createSeason.execute({ ...season, actorId: demo.id });
    }
    await expect(f.createSeason.execute({ ...season, actorId: demo.id })).rejects.toMatchObject({
      code: 'DEMO_SEASON_LIMIT',
      category: 'CONFLICT',
    });
    for (let i = 0; i < 6; i++) await f.createSeason.execute({ ...season, actorId: org.id });
    expect(f.seasons.items.size).toBe(11);
  });

  it('R36: the demo enrolls only fictitious participants and leaks no accounts', async () => {
    const f = buildSeasonsFixture();
    const demo = f.addUser('DEMO', 'Demo');
    const { seasonId } = await f.createSeason.execute({ ...season, actorId: demo.id });
    const { clanId } = await f.createClan.execute({
      actorId: demo.id,
      seasonId,
      name: 'Fênix',
      colorHex: '#ff0000',
    });
    const enroll = (participantEmail: string) =>
      f.enrollMember.execute({ actorId: demo.id, seasonId, clanId, participantEmail });
    const fictitious = (name: string, role: 'DEMO' | 'PARTICIPANT' = 'DEMO') => {
      const user = f.addUser(role, name);
      f.users.users.get(user.id)!.email = `${name}@demo.gamequest.invalid`;
      return { id: user.id, email: `${name}@demo.gamequest.invalid` };
    };

    const hidden = [
      'nobody@x.com',
      'nobody@demo.gamequest.invalid',
      f.addUser('PARTICIPANT', 'Real').email,
      f.addUser('PARTICIPANT', 'Off', 'DEACTIVATED').email,
      f.addUser('ORGANIZER', 'Org').email,
      f.addUser('ADMIN', 'Root').email,
      f.addUser('DEMO', 'OtherDemo').email, // DEMO fora do dominio reservado
      fictitious('impostor', 'PARTICIPANT').email, // dominio reservado sem papel DEMO
    ];
    for (const email of hidden) {
      await expect(enroll(email)).rejects.toMatchObject({
        code: 'USER_NOT_FOUND',
        message: 'No user registered with this e-mail',
      });
    }
    await expect(enroll(demo.email)).rejects.toMatchObject({ code: 'USER_IS_DEMO' });

    const lia = fictitious('lia');
    expect((await enroll(` ${lia.email.toUpperCase()} `)).userId).toBe(lia.id);
    await expect(enroll(lia.email)).rejects.toMatchObject({ code: 'ALREADY_ENROLLED' });
  });

  it('a real organizer cannot enroll a fictitious participant', async () => {
    const f = buildSeasonsFixture();
    const s = await seedDraftSeason(f);
    await expect(
      f.enrollMember.execute({
        actorId: s.organizer.id,
        seasonId: s.seasonId,
        clanId: s.fenix,
        participantEmail: f.addUser('DEMO', 'Lia').email,
      }),
    ).rejects.toMatchObject({ code: 'USER_IS_DEMO' });
  });
});

describe('SeasonAccessService', () => {
  it('resolves ORGANIZER, PARTICIPANT, outsider and missing season', async () => {
    const f = buildSeasonsFixture();
    const s = await seedDraftSeason(f);
    expect(await f.access.resolve(s.organizer.id, s.seasonId)).toEqual({
      exists: true,
      role: 'ORGANIZER',
    });
    expect(await f.access.resolve(s.ana.id, s.seasonId)).toEqual({
      exists: true,
      role: 'PARTICIPANT',
    });
    expect(await f.access.resolve(newId(), s.seasonId)).toEqual({ exists: true, role: null });
    expect(await f.access.resolve(s.ana.id, newId())).toEqual({ exists: false, role: null });
  });
});

describe('RequestCrestUploadUseCase (R27)', () => {
  it('returns a 5-minute presigned PUT with fixed type/size and a crest key the clan accepts', async () => {
    const f = buildSeasonsFixture();
    const s = await seedDraftSeason(f);
    const out = await f.requestCrestUpload.execute({
      actorId: s.organizer.id,
      seasonId: s.seasonId,
      contentType: 'image/jpeg',
      size: 2 * 1024 * 1024,
    });
    expect(out.objectKey).toMatch(new RegExp(`^seasons/${s.seasonId}/crests/[0-9a-f-]{36}\\.jpg$`));
    expect(out.uploadUrl).toContain(out.objectKey);
    expect(out.expiresAt).toBe('2026-03-01T12:05:00.000Z');
    expect(f.storage.presigned[0]).toMatchObject({
      key: out.objectKey,
      contentType: 'image/jpeg',
      size: 2 * 1024 * 1024,
      expiresInSeconds: 300,
    });
    f.storage.uploaded.add(out.objectKey);
    await expect(
      f.updateClan.execute({ actorId: s.organizer.id, clanId: s.fenix, crestKey: out.objectKey }),
    ).resolves.toEqual({ clanId: s.fenix });
  });

  it('rejects invalid type/size, strangers, unknown and closed seasons', async () => {
    const f = buildSeasonsFixture();
    const s = await seedDraftSeason(f);
    const base = {
      actorId: s.organizer.id,
      seasonId: s.seasonId,
      contentType: 'image/png',
      size: 100,
    };
    await expect(
      f.requestCrestUpload.execute({ ...base, contentType: 'image/gif' }),
    ).rejects.toMatchObject({ code: 'INVALID_CREST_TYPE' });
    await expect(
      f.requestCrestUpload.execute({ ...base, size: 2 * 1024 * 1024 + 1 }),
    ).rejects.toMatchObject({ code: 'CREST_TOO_LARGE' });
    await expect(f.requestCrestUpload.execute({ ...base, size: 0 })).rejects.toMatchObject({
      code: 'CREST_TOO_LARGE',
    });
    await expect(
      f.requestCrestUpload.execute({ ...base, actorId: s.ana.id }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN_SEASON_SCOPE' });
    await expect(
      f.requestCrestUpload.execute({ ...base, seasonId: newId() }),
    ).rejects.toMatchObject({ code: 'SEASON_NOT_FOUND' });
    await f.activateSeason.execute({ actorId: s.organizer.id, seasonId: s.seasonId });
    await f.closeSeason.execute({ actorId: s.organizer.id, seasonId: s.seasonId });
    await expect(f.requestCrestUpload.execute(base)).rejects.toMatchObject({
      code: 'SEASON_CLOSED',
    });
  });
});
