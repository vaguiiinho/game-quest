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
      new Set(['body', 'hair', 'outfit', 'accessory', 'frame']),
    );
    expect(findCatalogItem('outfit-explorer')?.requiredRank).toBe('EXPLORER');
    expect(findCatalogItem('nope')).toBeUndefined();
  });
});

describe('AvatarConfig', () => {
  it('accepts a valid config and normalizes the hair color', () => {
    const config = AvatarConfig.create(valid(), novice);
    expect(config.value).toEqual({ ...valid(), hairColor: '#AABBCC' });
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
