import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { PlayerRank } from '@/lib/rank';
import { DEFAULT_AVATAR, sanitizeConfig } from './catalog';
import { RpgAvatar } from './RpgAvatar';

const V1 = { body: 'body-02', hair: 'hair-03', hairColor: '#aabbcc', outfit: 'outfit-novice', accessories: ['acc-bracelet'] };
const V11 = { ...V1, frame: 'frame-iron', face: 'face-02', marking: null, headwear: 'hw-hood', cape: null };

describe('legacy V1/V1.1 configs (AC regression)', () => {
  it('sanitizes V1 into 12 normalized fields with V1.3 defaults', () => {
    const c = sanitizeConfig(V1, 'NOVICE');
    expect(Object.keys(c)).toHaveLength(12);
    expect(c).toMatchObject({ hairColor: '#AABBCC', eyeColor: '#5B3A1A', clothColor: 'clan', face: 'face-01', frame: 'frame-iron' });
  });

  it('sanitizes V1.1 keeping existing items', () => {
    const c = sanitizeConfig(V11, 'NOVICE');
    expect(c).toMatchObject({ face: 'face-02', headwear: 'hw-hood', eyeColor: DEFAULT_AVATAR.eyeColor, clothColor: 'clan' });
  });

  it('falls back on garbage colors and null/empty configs without throwing', () => {
    expect(sanitizeConfig({ ...V1, hairColor: 'nope', eyeColor: 'clan', clothColor: 'hc-gold' }, 'LEGEND')).toMatchObject({ hairColor: DEFAULT_AVATAR.hairColor, eyeColor: '#5B3A1A', clothColor: 'clan' });
    expect(sanitizeConfig({ eyeColor: '#12345', hairColor: 'hc-gold' }, 'NOVICE')).toMatchObject({ eyeColor: '#5B3A1A', hairColor: DEFAULT_AVATAR.hairColor });
    expect(Object.keys(sanitizeConfig(null, 'NOVICE'))).toHaveLength(12);
    expect(Object.keys(sanitizeConfig(undefined, 'NOVICE'))).toHaveLength(12);
  });

  it.each([['card', 160], ['square', 56], ['square', 32]] as const)('renders V1 and V1.1 configs (%s %i) in every rank', (variant, size) => {
    for (const rank of ['NOVICE', 'EXPLORER', 'STRATEGIST', 'CHAMPION', 'LEGEND'] as PlayerRank[]) {
      for (const cfg of [V1, V11, {}]) {
        const html = renderToStaticMarkup(<RpgAvatar config={cfg} rank={rank} size={size} variant={variant} />);
        expect(html).toContain('<svg');
        expect(html).not.toMatch(/undefined|NaN/);
      }
    }
  });
});
