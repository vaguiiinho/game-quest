import { DEFAULT_AVATAR, FRAME_BY_RANK, isUnlockedFor, normalizeSlot, parseAvatarJson, sanitizeConfig } from './catalog';

describe('catalog', () => {
  it('unlocks items by rank', () => {
    expect(isUnlockedFor('outfit-explorer', 'NOVICE')).toBe(false);
    expect(isUnlockedFor('outfit-explorer', 'EXPLORER')).toBe(true);
    expect(isUnlockedFor('frame-legend', 'CHAMPION')).toBe(false);
    expect(isUnlockedFor('does-not-exist', 'LEGEND')).toBe(false);
  });

  it('falls back for locked or unknown items without throwing', () => {
    const c = sanitizeConfig({ ...DEFAULT_AVATAR, outfit: 'outfit-legend', frame: 'frame-gold', body: 'zzz', accessories: ['acc-compass', 'acc-bracelet', 'acc-bracelet', 'nope'] }, 'NOVICE');
    expect(c.outfit).toBe('outfit-novice');
    expect(c.frame).toBe(FRAME_BY_RANK.NOVICE);
    expect(c.body).toBe('body-01');
    expect(c.accessories).toEqual(['acc-bracelet']);
  });

  it('keeps unlocked items and caps accessories at 3', () => {
    const c = sanitizeConfig({ ...DEFAULT_AVATAR, outfit: 'outfit-champion', accessories: ['acc-bracelet', 'acc-compass', 'acc-scroll', 'acc-cape-clasp'] }, 'CHAMPION');
    expect(c.outfit).toBe('outfit-champion');
    expect(c.accessories).toHaveLength(3);
  });

  it('handles null config, bad json and slot names', () => {
    expect(sanitizeConfig(null, 'LEGEND').frame).toBe('frame-legend');
    expect(parseAvatarJson('{bad')).toEqual({});
    expect(normalizeSlot('ACCESSORIES')).toBe('accessory');
    expect(normalizeSlot('weird')).toBeNull();
  });

  it('completes missing V1.1 fields with defaults and drops locked/invalid optional items', () => {
    const old = { body: 'body-01', hair: 'hair-01', hairColor: '#4A2C17', outfit: 'outfit-novice', accessories: [], frame: 'frame-iron' };
    expect(sanitizeConfig(old, 'NOVICE')).toMatchObject({ face: 'face-01', marking: null, headwear: null, cape: null });
    const c = sanitizeConfig({ ...old, face: 'face-05', marking: 'mark-rune-glow', headwear: 'hw-hood', cape: 'hair-01' }, 'NOVICE');
    expect(c).toMatchObject({ face: 'face-01', marking: null, headwear: 'hw-hood', cape: null });
  });
});
