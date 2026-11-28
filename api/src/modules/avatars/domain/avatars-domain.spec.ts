import { PlayerRank } from '../../identity/domain/player-rank.vo';
import { AVATAR_CATALOG, findCatalogItem } from './avatar-catalog';
import { AvatarConfig } from './avatar-config.vo';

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
      ]),
    );
    expect(findCatalogItem('outfit-explorer')?.requiredRank).toBe('EXPLORER');
    expect(findCatalogItem('nope')).toBeUndefined();
  });
});

const DEFAULTS = { face: 'face-01', marking: null, headwear: null, cape: null };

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
