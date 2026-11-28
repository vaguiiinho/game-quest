import { DateRange } from '../../../shared/domain/value-objects/date-range.vo';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { ClanName } from './clan-name.vo';
import { Clan } from './clan.entity';
import { ColorHex } from './color-hex.vo';
import { CrestKey } from './crest-key.vo';
import { CrestUpload, MAX_CREST_BYTES } from './crest-upload.vo';
import { SeasonMember } from './season-member.entity';
import { SeasonName } from './season-name.vo';
import { SeasonRules } from './season-rules.vo';
import { Season } from './season.entity';
import { WeekStart } from './week-start.vo';

const now = new Date('2026-03-01T12:00:00Z');
const later = new Date('2026-06-01T12:00:00Z');

function makeSeason(): Season {
  return Season.create({
    organizerId: UniqueEntityId.create(),
    name: SeasonName.create('Temporada 1'),
    period: DateRange.create(now, later),
    rules: SeasonRules.create(),
    now,
  });
}

describe('simple VOs', () => {
  it('SeasonName / ClanName trim and bound', () => {
    expect(SeasonName.create(' Abc ').value).toBe('Abc');
    expect(() => SeasonName.create('ab')).toThrow(
      expect.objectContaining({ code: 'INVALID_SEASON_NAME' }),
    );
    expect(ClanName.create('Fênix').key).toBe('fênix');
    expect(() => ClanName.create('x')).toThrow(
      expect.objectContaining({ code: 'INVALID_CLAN_NAME' }),
    );
    expect(() => ClanName.create('x'.repeat(41))).toThrow();
  });

  it('ColorHex normalizes to uppercase', () => {
    expect(ColorHex.create('#aabbcc').value).toBe('#AABBCC');
    expect(ColorHex.create('#aabbcc').equals(ColorHex.create('#AABBCC'))).toBe(true);
    for (const bad of ['aabbcc', '#abc', '#GGGGGG', 1 as unknown as string]) {
      expect(() => ColorHex.create(bad)).toThrow(
        expect.objectContaining({ code: 'INVALID_COLOR' }),
      );
    }
  });

  it('CrestKey must belong to the season', () => {
    const seasonId = UniqueEntityId.create().value;
    const key = `seasons/${seasonId}/crests/${UniqueEntityId.create().value}.png`;
    expect(CrestKey.create(key, seasonId).value).toBe(key);
    expect(CrestKey.restore(key).value).toBe(key);
    expect(() => CrestKey.create(key, UniqueEntityId.create().value)).toThrow(
      expect.objectContaining({ code: 'INVALID_CREST_KEY' }),
    );
    expect(() => CrestKey.create('nope', seasonId)).toThrow();
    expect(() => CrestKey.create(`seasons/${seasonId}/crests/x.gif`, seasonId)).toThrow();
  });

  it('WeekStart encapsulates a valid instant', () => {
    const ws = WeekStart.create(new Date('2026-03-02T03:00:00Z'));
    expect(ws.toISOString()).toBe('2026-03-02T03:00:00.000Z');
    expect(ws.value.getTime()).toBe(Date.parse('2026-03-02T03:00:00Z'));
    expect(() => WeekStart.create(new Date('x'))).toThrow(
      expect.objectContaining({ code: 'INVALID_WEEK_START' }),
    );
  });
});

describe('SeasonRules', () => {
  it('applies spec defaults', () => {
    expect(SeasonRules.create().toPrimitives()).toEqual({
      latePenaltyPercent: 20,
      maxBonusPercent: 50,
      maxBonusXp: null,
      clanFullBonusXp: 100,
      recognitionTokenXp: 25,
      timezone: 'America/Sao_Paulo',
    });
  });

  it('merges patches, allows clearing maxBonusXp and exposes getters', () => {
    const rules = SeasonRules.create({ maxBonusXp: 40 }).with({
      latePenaltyPercent: 10,
      timezone: 'UTC',
    });
    expect(rules.latePenaltyPercent.value).toBe(10);
    expect(rules.maxBonusPercent.value).toBe(50);
    expect(rules.maxBonusXp?.value).toBe(40);
    expect(rules.clanFullBonusXp.value).toBe(100);
    expect(rules.recognitionTokenXp.value).toBe(25);
    expect(rules.timezone).toBe('UTC');
    expect(rules.with({ maxBonusXp: null }).maxBonusXp).toBeNull();
    expect(rules.with({}).equals(rules)).toBe(true);
  });

  it.each([
    [{ latePenaltyPercent: 101 }, 'INVALID_PERCENTAGE'],
    [{ maxBonusXp: -1 }, 'INVALID_XP_AMOUNT'],
    [{ timezone: 'Mars/Phobos' }, 'INVALID_TIMEZONE'],
    [{ timezone: '' }, 'INVALID_TIMEZONE'],
  ])('rejects %j', (input, code) => {
    expect(() => SeasonRules.create(input)).toThrow(expect.objectContaining({ code }));
  });
});

describe('Season', () => {
  const two = [
    { clanId: 'a', memberCount: 1, hasLeader: true },
    { clanId: 'b', memberCount: 3, hasLeader: true },
  ];

  it('starts as DRAFT and exposes its data', () => {
    const season = makeSeason();
    expect(season.status).toBe('DRAFT');
    expect(season.name.value).toBe('Temporada 1');
    expect(season.period.start.getTime()).toBe(now.getTime());
    expect(season.createdAt).toBe(now);
    expect(season.activatedAt).toBeNull();
    expect(season.closedAt).toBeNull();
    expect(season.isOrganizedBy(season.organizerId)).toBe(true);
    expect(season.isOrganizedBy(UniqueEntityId.create())).toBe(false);
  });

  it('activates with >= 2 clans, each with members (R3)', () => {
    const season = makeSeason();
    expect(() => season.activate([two[0]!], now)).toThrow(
      expect.objectContaining({ code: 'SEASON_REQUIRES_TWO_CLANS' }),
    );
    expect(() => season.activate([], now)).toThrow(
      expect.objectContaining({ code: 'SEASON_REQUIRES_TWO_CLANS' }),
    );
    expect(() =>
      season.activate([two[0]!, { clanId: 'c', memberCount: 0, hasLeader: false }], now),
    ).toThrow(
      expect.objectContaining({ code: 'CLAN_WITHOUT_MEMBERS', details: { clanIds: ['c'] } }),
    );
    season.activate(two, now);
    expect(season.status).toBe('ACTIVE');
    expect(season.activatedAt).toBe(now);
    expect(() => season.activate(two, now)).toThrow(
      expect.objectContaining({ code: 'INVALID_SEASON_STATUS' }),
    );
    expect(() => season.assertActive()).not.toThrow();
  });

  it("requires a leader in every clan (R18'), after CLAN_WITHOUT_MEMBERS", () => {
    const season = makeSeason();
    const noLeader = [
      { clanId: 'a', memberCount: 1, hasLeader: true },
      { clanId: 'b', memberCount: 2, hasLeader: false },
      { clanId: 'c', memberCount: 1, hasLeader: false },
    ];
    expect(() => season.activate(noLeader, now)).toThrow(
      expect.objectContaining({
        code: 'CLAN_WITHOUT_LEADER',
        category: 'CONFLICT',
        details: { clanIds: ['b', 'c'] },
      }),
    );
    expect(season.status).toBe('DRAFT');
    // sem membros tem precedencia sobre sem lider
    expect(() =>
      season.activate([...two, { clanId: 'd', memberCount: 0, hasLeader: false }], now),
    ).toThrow(expect.objectContaining({ code: 'CLAN_WITHOUT_MEMBERS' }));
  });

  it('closes only from ACTIVE and then is terminal (R4)', () => {
    const season = makeSeason();
    expect(() => season.close(now)).toThrow(
      expect.objectContaining({ code: 'INVALID_SEASON_STATUS' }),
    );
    expect(() => season.assertActive()).toThrow(
      expect.objectContaining({ code: 'SEASON_NOT_ACTIVE' }),
    );
    season.activate(two, now);
    season.close(later);
    expect(season.status).toBe('CLOSED');
    expect(season.closedAt).toBe(later);
    expect(() => season.close(later)).toThrow(
      expect.objectContaining({ code: 'INVALID_SEASON_STATUS' }),
    );
    expect(() => season.rename(SeasonName.create('Outro nome'))).toThrow(
      expect.objectContaining({ code: 'SEASON_CLOSED' }),
    );
    expect(() => season.reschedule(DateRange.create(now, later))).toThrow(
      expect.objectContaining({ code: 'SEASON_CLOSED' }),
    );
    expect(() => season.updateRules(SeasonRules.create())).toThrow(
      expect.objectContaining({ code: 'SEASON_CLOSED' }),
    );
  });

  it('allows edits before closing', () => {
    const season = makeSeason();
    season.rename(SeasonName.create('Nova'));
    season.reschedule(DateRange.create(now, new Date('2026-12-01T00:00:00Z')));
    season.updateRules(SeasonRules.create({ latePenaltyPercent: 5 }));
    expect(season.name.value).toBe('Nova');
    expect(season.rules.latePenaltyPercent.value).toBe(5);
    expect(season.period.end.toISOString()).toBe('2026-12-01T00:00:00.000Z');
  });

  it('restores with given id', () => {
    const s = makeSeason();
    const id = UniqueEntityId.create();
    expect(
      Season.restore(id, {
        organizerId: s.organizerId,
        name: s.name,
        period: s.period,
        rules: s.rules,
        status: 'ACTIVE',
        activatedAt: now,
        closedAt: null,
        createdAt: now,
      }).id.equals(id),
    ).toBe(true);
  });
});

describe('Clan', () => {
  it('edits attributes and clamps xp at zero (R7)', () => {
    const seasonId = UniqueEntityId.create();
    const clan = Clan.create({
      seasonId,
      name: ClanName.create('Fênix'),
      colorHex: ColorHex.create('#ff0000'),
    });
    expect(clan.totalXp).toBe(0);
    expect(clan.crestKey).toBeNull();
    expect(clan.seasonId.equals(seasonId)).toBe(true);
    clan.rename(ClanName.create('Dragão'));
    clan.recolor(ColorHex.create('#00ff00'));
    clan.changeCrest(CrestKey.restore('seasons/x/crests/y.png'));
    expect(clan.name.value).toBe('Dragão');
    expect(clan.colorHex.value).toBe('#00FF00');
    expect(clan.crestKey?.value).toBe('seasons/x/crests/y.png');
    clan.changeCrest(null);
    expect(clan.crestKey).toBeNull();
    expect(clan.applyXp(30)).toBe(30);
    expect(clan.applyXp(-50)).toBe(-30);
    expect(clan.totalXp).toBe(0);
  });
});

describe('SeasonMember', () => {
  const make = (): SeasonMember =>
    SeasonMember.create({
      seasonId: UniqueEntityId.create(),
      userId: UniqueEntityId.create(),
      clanId: UniqueEntityId.create(),
      now,
    });

  it('starts clean', () => {
    const m = make();
    expect(m).toMatchObject({
      seasonXp: 0,
      weeklyXp: 0,
      isWeeklyLeader: false,
      yellowCardPending: false,
      redCardUntil: null,
    });
    expect(m.joinedAt).toBe(now);
    expect(m.canSubmit(now)).toBe(true);
    m.resetWeekly();
    expect(m.weeklyXp).toBe(0);
  });

  it('suspension is lazy and keeps the longest red card (R11)', () => {
    const m = make();
    const t1 = new Date(now.getTime() + 3600_000);
    const t2 = new Date(now.getTime() + 7200_000);
    m.setLeader(true);
    expect(m.isEffectiveLeader(now)).toBe(true);
    m.applyRedCard(t2);
    expect(m.isWeeklyLeader).toBe(false);
    m.applyRedCard(t1);
    expect(m.redCardUntil).toBe(t2);
    expect(m.isSuspended(now)).toBe(true);
    expect(m.canSubmit(now)).toBe(false);
    expect(m.isSuspended(t2)).toBe(false);
    m.setLeader(true);
    expect(m.isEffectiveLeader(now)).toBe(false);
    expect(m.isEffectiveLeader(t2)).toBe(true);
  });

  it('toggles yellow card flag', () => {
    const m = make();
    m.receiveYellowCard();
    expect(m.yellowCardPending).toBe(true);
    m.consumeYellowCard();
    expect(m.yellowCardPending).toBe(false);
  });
});

describe('CrestUpload (R27)', () => {
  it.each([
    ['image/png', 'png'],
    ['image/jpeg', 'jpg'],
    ['image/webp', 'webp'],
  ])('accepts %s (.%s) up to 2 MB', (type, ext) => {
    const upload = CrestUpload.create(type, MAX_CREST_BYTES);
    expect(upload.extension).toBe(ext);
    expect(upload.contentType).toBe(type);
    expect(upload.size).toBe(MAX_CREST_BYTES);
    expect(upload.equals(CrestUpload.create(type, MAX_CREST_BYTES))).toBe(true);
  });

  it.each(['image/gif', 'application/pdf', '', 'toString', undefined as unknown as string])(
    'rejects type %s',
    (type) => {
      expect(() => CrestUpload.create(type, 10)).toThrow(
        expect.objectContaining({ code: 'INVALID_CREST_TYPE' }),
      );
    },
  );

  it.each([0, -1, 1.5, MAX_CREST_BYTES + 1, Number.NaN])('rejects size %s', (size) => {
    expect(() => CrestUpload.create('image/png', size)).toThrow(
      expect.objectContaining({ code: 'CREST_TOO_LARGE' }),
    );
  });
});
