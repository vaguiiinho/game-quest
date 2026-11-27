import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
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
    const out = await f.closeSeason.execute({ actorId: s.organizer.id, seasonId: s.seasonId });
    expect(out.status).toBe('CLOSED');
    expect(f.scheduler.cancelled).toEqual([s.seasonId]);
    expect(f.uow.calls).toBe(1);

    const results = await f.getResults.execute({ actorId: s.ana.id, seasonId: s.seasonId });
    expect(results.podium.map((p) => [p.position, p.name, p.totalXp])).toEqual([
      [1, 'Dragão', 80],
      [2, 'Fênix', 50],
    ]);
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
    const ana = await f.listSeasons.execute({ actorId: s.ana.id });
    expect(ana.items).toEqual([
      expect.objectContaining({ seasonId: s.seasonId, role: 'PARTICIPANT' }),
    ]);
    expect(
      (await f.listSeasons.execute({ actorId: f.addUser('PARTICIPANT', 'Zed').id })).items,
    ).toEqual([]);
  });
});

describe('GetSeasonUseCase', () => {
  it('returns rules, clans with crest url, leader and my clan', async () => {
    const f = buildSeasonsFixture();
    const s = await seedDraftSeason(f);
    const crest = `seasons/${s.seasonId}/crests/${newId()}.png`;
    await f.updateClan.execute({ actorId: s.organizer.id, clanId: s.fenix, crestKey: crest });
    f.members.items.get(s.anaMemberId)!.setLeader(true);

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
      totalXp: 0,
    });
    expect(fenix.crestUrl).toContain(crest);
    expect(asAna.clans.find((c) => c.clanId === s.dragao)).toMatchObject({
      crestUrl: null,
      leaderUserId: null,
    });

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
    const withCrest = await f.createClan.execute({
      ...base,
      name: 'Com Brasão',
      colorHex: '#000000',
      crestKey: `seasons/${s.seasonId}/crests/${newId()}.webp`,
    });
    expect(f.clans.items.get(withCrest.clanId)!.crestKey).not.toBeNull();
    await f.activateSeason.execute({ ...base }).catch(() => undefined); // clan without members: stays DRAFT
    f.seasons.items.get(s.seasonId)!.activate(
      [
        { clanId: 'a', memberCount: 1 },
        { clanId: 'b', memberCount: 1 },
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
    await f.updateClan.execute({
      actorId: org,
      clanId: s.fenix,
      crestKey: `seasons/${s.seasonId}/crests/${newId()}.jpg`,
    });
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
        { clanId: 'a', memberCount: 1 },
        { clanId: 'b', memberCount: 1 },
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
