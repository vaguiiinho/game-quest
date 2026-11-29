import { PlayerRank } from '../../identity/domain/player-rank.vo';
import { AVATAR_CATALOG, findCatalogItem } from './avatar-catalog';
import { AvatarColor } from './avatar-color.vo';
import { AvatarConfig } from './avatar-config.vo';
import { normalizeAvatarConfig } from '../../identity/domain/user.entity';

const valid = () => ({
  body: 'body-02',
  hair: 'hair-03',
  hairColor: '#aabbcc',
  outfit: 'outfit-novice',
  accessories: ['acc-bracelet'],
  frame: 'frame-iron',
});
const novice = PlayerRank.fromHistoricalXp(0);

describe('avatar catalog', () => {
  it('has unique ids and every slot, matching the unlock table (ui-design 5)', () => {
    const ids = AVATAR_CATALOG.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(AVATAR_CATALOG.map((i) => i.slot))).toEqual(
      new Set([
        'body',
        'hair',
        'face',
        'marking',
        'headwear',
        'cape',
        'outfit',
        'accessory',
        'frame',
        'hairColor',
        'eyeColor',
        'clothColor',
      ]),
    );
    expect(findCatalogItem('outfit-explorer')?.requiredRank).toBe('EXPLORER');
    expect(findCatalogItem('nope')).toBeUndefined();
  });
});

const DEFAULTS = {
  face: 'face-01',
  marking: null,
  headwear: null,
  cape: null,
  eyeColor: '#5B3A1A',
  clothColor: 'clan',
};

describe('AvatarConfig', () => {
  it('fills absent V1.1 slots with defaults and accepts null optionals (R28, CA-V1/V2)', () => {
    const v1 = AvatarConfig.create(valid(), novice).value;
    expect(v1).toMatchObject(DEFAULTS);
    const cleared = AvatarConfig.create(
      { ...valid(), headwear: null, cape: null, marking: null },
      novice,
    );
    expect(cleared.value).toMatchObject(DEFAULTS);
    const dressed = AvatarConfig.create(
      { ...valid(), face: 'face-02', marking: 'mark-freckles', headwear: 'hw-hood' },
      novice,
    );
    expect(dressed.value).toMatchObject({
      face: 'face-02',
      marking: 'mark-freckles',
      headwear: 'hw-hood',
      cape: null,
    });
    expect(dressed.equals(AvatarConfig.create(dressed.value, novice))).toBe(true);
  });

  it('new slots enforce slot, existence and rank (ITEM_NOT_FOUND / ITEM_LOCKED)', () => {
    const champion = PlayerRank.fromHistoricalXp(6500);
    expect(() => AvatarConfig.create({ ...valid(), face: 'face-05' }, novice)).toThrow(
      expect.objectContaining({ code: 'ITEM_LOCKED' }),
    );
    expect(() => AvatarConfig.create({ ...valid(), face: 'face-05' }, champion)).not.toThrow();
    expect(() => AvatarConfig.create({ ...valid(), cape: 'cape-legend' }, champion)).toThrow(
      expect.objectContaining({ code: 'ITEM_LOCKED' }),
    );
    expect(() => AvatarConfig.create({ ...valid(), cape: 'hw-hood' }, novice)).toThrow(
      expect.objectContaining({ code: 'ITEM_NOT_FOUND' }),
    );
    expect(() => AvatarConfig.create({ ...valid(), marking: 'nope' }, novice)).toThrow(
      expect.objectContaining({ code: 'ITEM_NOT_FOUND' }),
    );
  });

  it('accepts a valid config and normalizes the hair color', () => {
    const config = AvatarConfig.create(valid(), novice);
    expect(config.value).toEqual({ ...DEFAULTS, ...valid(), hairColor: '#AABBCC' });
    config.value.accessories.push('x'); // devolve copia
    expect(config.value.accessories).toEqual(['acc-bracelet']);
  });

  it('rejects unknown ids and ids in the wrong slot with ITEM_NOT_FOUND', () => {
    expect(() => AvatarConfig.create({ ...valid(), body: 'body-99' }, novice)).toThrow(
      expect.objectContaining({ code: 'ITEM_NOT_FOUND' }),
    );
    expect(() => AvatarConfig.create({ ...valid(), hair: 'body-01' }, novice)).toThrow(
      expect.objectContaining({ code: 'ITEM_NOT_FOUND' }),
    );
    expect(() => AvatarConfig.create({ ...valid(), accessories: ['frame-iron'] }, novice)).toThrow(
      expect.objectContaining({ code: 'ITEM_NOT_FOUND' }),
    );
  });

  it('rejects items above the rank with ITEM_LOCKED and unlocks them on promotion (CA12)', () => {
    const locked = { ...valid(), outfit: 'outfit-explorer' };
    expect(() => AvatarConfig.create(locked, novice)).toThrow(
      expect.objectContaining({ code: 'ITEM_LOCKED' }),
    );
    expect(() => AvatarConfig.create({ ...valid(), accessories: ['acc-compass'] }, novice)).toThrow(
      expect.objectContaining({ code: 'ITEM_LOCKED' }),
    );
    expect(() => AvatarConfig.create(locked, PlayerRank.fromHistoricalXp(1000))).not.toThrow();
  });

  it('limits accessories to 3 distinct ones and validates the color', () => {
    const many = ['acc-bracelet', 'acc-compass', 'acc-scroll', 'acc-cape-clasp'];
    const top = PlayerRank.fromHistoricalXp(12000);
    expect(() => AvatarConfig.create({ ...valid(), accessories: many }, top)).toThrow(
      expect.objectContaining({ code: 'INVALID_ACCESSORIES' }),
    );
    expect(() =>
      AvatarConfig.create({ ...valid(), accessories: ['acc-bracelet', 'acc-bracelet'] }, top),
    ).toThrow(expect.objectContaining({ code: 'INVALID_ACCESSORIES' }));
    expect(() => AvatarConfig.create({ ...valid(), hairColor: 'red' }, novice)).toThrow(
      expect.objectContaining({ code: 'INVALID_COLOR' }),
    );
  });
});

const RANKS = ['NOVICE', 'EXPLORER', 'STRATEGIST', 'CHAMPION', 'LEGEND'] as const;
const rankOf = (name: (typeof RANKS)[number]) => PlayerRank.create(name);
const below = (name: (typeof RANKS)[number]) => rankOf(RANKS[RANKS.indexOf(name) - 1]!);
const code = (c: string): Error => expect.objectContaining({ code: c }) as Error;

describe('AvatarColor (R29)', () => {
  it('normalizes hex, accepts clan only for cloth (AC-2)', () => {
    expect(AvatarColor.create('#aabbcc', 'eyeColor', novice).value).toBe('#AABBCC');
    expect(AvatarColor.create('clan', 'clothColor', novice).value).toBe('clan');
    expect(AvatarColor.create('clan', 'clothColor', novice).isRare()).toBe(false);
    expect(() => AvatarColor.create('clan', 'eyeColor', novice)).toThrow(code('INVALID_COLOR'));
    expect(() => AvatarColor.create('clan', 'hairColor', novice)).toThrow(code('INVALID_COLOR'));
    for (const bad of ['#12345', '#GGGGGG', '#']) {
      expect(() => AvatarColor.create(bad, 'hairColor', novice)).toThrow(code('INVALID_COLOR'));
    }
  });

  it('rejects unknown ids, non-strings and wrong-slot ids with ITEM_NOT_FOUND (AC-3)', () => {
    const top = rankOf('LEGEND');
    for (const bad of ['xx-foo', 'body-01', 'hc-nope']) {
      expect(() => AvatarColor.create(bad, 'hairColor', top)).toThrow(code('ITEM_NOT_FOUND'));
    }
    for (const bad of ['red', 42, null, undefined, '']) {
      expect(() => AvatarColor.create(bad, 'hairColor', top)).toThrow(code('INVALID_COLOR'));
    }
    expect(() => AvatarColor.create('hc-gold', 'eyeColor', top)).toThrow(code('ITEM_NOT_FOUND'));
  });

  it.each(AVATAR_CATALOG.filter((i) => ['hairColor', 'eyeColor', 'clothColor'].includes(i.slot)))(
    'rare color $id: locked below $requiredRank, accepted at the exact rank',
    ({ id, slot, requiredRank }) => {
      const target = slot as 'hairColor' | 'eyeColor' | 'clothColor';
      const exact = AvatarColor.create(id, target, rankOf(requiredRank));
      expect(exact.value).toBe(id);
      expect(exact.isRare()).toBe(true);
      expect(() => AvatarColor.create(id, target, below(requiredRank))).toThrow(
        code('ITEM_LOCKED'),
      );
    },
  );
});

describe('AvatarConfig colors and new catalog (V1.3)', () => {
  it('has 95 catalog items', () => {
    expect(AVATAR_CATALOG).toHaveLength(95);
  });

  it('accepts rare colors in their slots and normalizes custom hex (AC-2/AC-3)', () => {
    const champion = rankOf('CHAMPION');
    const cfg = AvatarConfig.create(
      { ...valid(), hairColor: 'hc-gold', eyeColor: '#1d4ed8', clothColor: 'cc-gold' },
      champion,
    ).value;
    expect(cfg).toMatchObject({ hairColor: 'hc-gold', eyeColor: '#1D4ED8', clothColor: 'cc-gold' });
    expect(() =>
      AvatarConfig.create({ ...valid(), hairColor: 'hc-gold' }, rankOf('STRATEGIST')),
    ).toThrow(code('ITEM_LOCKED'));
    expect(() => AvatarConfig.create({ ...valid(), eyeColor: 'clan' }, champion)).toThrow(
      code('INVALID_COLOR'),
    );
    expect(() => AvatarConfig.create({ ...valid(), clothColor: 'hc-gold' }, champion)).toThrow(
      code('ITEM_NOT_FOUND'),
    );
  });

  const NEW_ITEM_SLOTS = ['hair', 'headwear', 'outfit', 'cape', 'marking'] as const;
  it.each(
    AVATAR_CATALOG.filter(
      (i) =>
        (NEW_ITEM_SLOTS as readonly string[]).includes(i.slot) &&
        i.requiredRank !== 'NOVICE' &&
        /^(hair-1[2-9]|hw-(leather|wanderer|iron|rune|nasal|ember|winged)|outfit-(leather|padded|chainmail|rune|dark|ember)|cape-(short|wanderer|fur|rune|ember)|mark-(ash|cheek|brow|rune-t|ember|star))/.test(
          i.id,
        ),
    ),
  )(
    'new item $id is locked below $requiredRank and accepted at it (AC-4)',
    ({ id, slot, requiredRank }) => {
      const input = (r: ReturnType<typeof rankOf>) =>
        AvatarConfig.create({ ...valid(), [slot]: id }, r);
      expect((input(rankOf(requiredRank)).value as Record<string, unknown>)[slot]).toBe(id);
      expect(() => input(below(requiredRank))).toThrow(code('ITEM_LOCKED'));
    },
  );
});

describe('normalizeAvatarConfig (V1.3)', () => {
  it('fills V1 (6) and V1.1 (10 fields) configs up to 12 fields (AC-1)', () => {
    const v1 = normalizeAvatarConfig(valid());
    expect(v1).toMatchObject({ eyeColor: '#5B3A1A', clothColor: 'clan', face: 'face-01' });
    expect(Object.keys(v1)).toHaveLength(12);
    const v11 = normalizeAvatarConfig({
      ...valid(),
      face: 'face-02',
      marking: null,
      headwear: null,
      cape: null,
    });
    expect(Object.keys(v11)).toHaveLength(12);
    expect(
      normalizeAvatarConfig({ ...valid(), eyeColor: '#112233', clothColor: 'cc-gold' }),
    ).toMatchObject({
      eyeColor: '#112233',
      clothColor: 'cc-gold',
    });
  });
});
