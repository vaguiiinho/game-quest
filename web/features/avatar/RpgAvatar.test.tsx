import { render, screen } from '@testing-library/react';
import { CATALOG, DEFAULT_AVATAR } from './catalog';
import { RpgAvatar } from './RpgAvatar';

const layers = (c: HTMLElement) => Array.from(c.querySelectorAll('[data-layer]')).map((n) => n.getAttribute('data-layer'));

describe('RpgAvatar', () => {
  it('renders layers back to front with accessible label', () => {
    const { container } = render(<RpgAvatar config={{ ...DEFAULT_AVATAR, accessories: ['acc-bracelet'] }} rank="NOVICE" variant="square" />);
    expect(screen.getByRole('img', { name: 'Avatar de Novato' })).toBeInTheDocument();
    expect(layers(container)).toEqual(['aura', 'body', 'face', 'outfit', 'hair', 'accessory', 'frame']);
  });

  it('draws the crown above hair/accessories and below the frame only for leaders', () => {
    const { container, rerender } = render(<RpgAvatar config={DEFAULT_AVATAR} rank="NOVICE" isLeader variant="square" />);
    const l = layers(container);
    expect(l.indexOf('crown')).toBeGreaterThan(l.indexOf('hair'));
    expect(l.indexOf('crown')).toBeLessThan(l.indexOf('frame'));
    expect(screen.getByRole('img')).toHaveAccessibleName('Avatar de Novato, líder da semana');
    rerender(<RpgAvatar config={DEFAULT_AVATAR} rank="NOVICE" variant="square" />);
    expect(layers(container)).not.toContain('crown');
  });

  it('tints the outfit with the clan color and falls back to neutral', () => {
    const { container, rerender } = render(<RpgAvatar config={DEFAULT_AVATAR} rank="NOVICE" clanColor="#FF0000" />);
    expect(container.querySelector('[data-clan-tint]')).toHaveAttribute('fill', '#FF0000');
    rerender(<RpgAvatar config={DEFAULT_AVATAR} rank="NOVICE" />);
    expect(container.querySelector('[data-clan-tint]')).toHaveAttribute('fill', '#64748B');
  });

  it('replaces items locked above the rank with fallbacks instead of throwing', () => {
    const { container } = render(
      <RpgAvatar config={{ ...DEFAULT_AVATAR, outfit: 'outfit-legend', frame: 'frame-legend', accessories: ['acc-legend-wings-sigil'] }} rank="NOVICE" />,
    );
    expect(container.querySelector('[data-layer="outfit"]')).toHaveAttribute('data-item', 'outfit-novice');
    expect(container.querySelector('[data-layer="frame"]')).toHaveAttribute('data-item', 'frame-iron');
    expect(container.querySelector('[data-layer="accessory"]')).toBeNull();
  });

  it('allows the legend frame and special aura for LEGEND', () => {
    const { container } = render(<RpgAvatar config={{ ...DEFAULT_AVATAR, frame: 'frame-legend' }} rank="LEGEND" />);
    expect(container.querySelector('[data-layer="frame"]')).toHaveAttribute('data-item', 'frame-legend');
    expect(container.querySelectorAll('[data-layer="aura"] circle').length).toBeGreaterThan(8);
  });

  it('omits accessories on small sizes and prefixes ids', () => {
    const { container } = render(<RpgAvatar config={{ ...DEFAULT_AVATAR, accessories: ['acc-bracelet'] }} rank="NOVICE" size={32} idPrefix="x" />);
    expect(layers(container)).not.toContain('accessory');
    expect(container.querySelector('#x-aura')).not.toBeNull();
  });

  it('draws optional layers in order: cape behind body, marking after face, headwear after hair', () => {
    const cfg = { ...DEFAULT_AVATAR, face: 'face-02', marking: 'mark-scar', headwear: 'hw-ranger-hat', cape: 'cape-traveler' };
    const { container } = render(<RpgAvatar config={cfg} rank="CHAMPION" size={128} variant="square" />);
    expect(layers(container)).toEqual(['aura', 'cape', 'body', 'face', 'marking', 'outfit', 'cape-front', 'hair', 'headwear', 'frame']);
    expect(screen.getByRole('img')).toHaveAccessibleName('Avatar de Campeão, com chapéu de patrulheiro e capa de viagem');
  });

  it('renders old 6-field configs with defaults and low detail drops marking/cape/animation', () => {
    const old = { body: 'body-01', hair: 'hair-01', hairColor: '#4A2C17', outfit: 'outfit-novice', accessories: [], frame: 'frame-iron' };
    const { container, rerender } = render(<RpgAvatar config={old} rank="NOVICE" />);
    expect(container.querySelector('[data-layer="face"]')).toHaveAttribute('data-item', 'face-01');
    rerender(<RpgAvatar config={{ ...old, marking: 'mark-freckles', cape: 'cape-traveler' }} rank="LEGEND" size={32} />);
    expect(layers(container)).not.toContain('marking');
    expect(layers(container)).not.toContain('cape');
    expect(container.querySelector('[data-idle]')).toBeNull();
  });

  it('only animates (motion-safe classes) at size >= 96 and keeps hair-11 streak fixed', () => {
    const { container, rerender } = render(<RpgAvatar config={{ ...DEFAULT_AVATAR, hair: 'hair-11', hairColor: '#112233' }} rank="LEGEND" size={128} />);
    expect(container.querySelector('[data-idle="true"]')?.getAttribute('class')).toContain('motion-safe:animate-breathe');
    expect(container.querySelector('[data-fixed-color]')).toHaveAttribute('fill', '#E2E8F0');
    rerender(<RpgAvatar config={DEFAULT_AVATAR} rank="NOVICE" size={64} />);
    expect(container.querySelector('[data-idle]')).toBeNull();
  });

  it('lifts the crown when there is headwear and masks hair under hood/helm', () => {
    const { container } = render(<RpgAvatar config={{ ...DEFAULT_AVATAR, headwear: 'hw-helm' }} rank="CHAMPION" isLeader variant="square" />);
    expect(container.querySelector('[data-layer="crown"]')).toHaveAttribute('transform', 'translate(0 -8)');
    expect(container.querySelector('[data-layer="hair"]')?.getAttribute('clip-path')).toMatch(/hairmask/);
  });

  describe('variants (D1, AC-8)', () => {
    it('defaults to the 4:5 card from size 96 and to square below', () => {
      const { container, rerender } = render(<RpgAvatar config={DEFAULT_AVATAR} rank="NOVICE" size={96} />);
      const svg = () => container.querySelector('svg')!;
      expect(svg()).toHaveAttribute('viewBox', '0 0 200 250');
      expect(svg()).toHaveAttribute('height', '120');
      expect(svg()).toHaveAttribute('data-variant', 'card');
      rerender(<RpgAvatar config={DEFAULT_AVATAR} rank="NOVICE" size={95} />);
      expect(svg()).toHaveAttribute('viewBox', '0 0 200 200');
      expect(svg()).toHaveAttribute('height', '95');
    });

    it('lets `variant` override the default', () => {
      const { container, rerender } = render(<RpgAvatar config={DEFAULT_AVATAR} rank="NOVICE" size={200} variant="square" />);
      expect(container.querySelector('svg')).toHaveAttribute('viewBox', '0 0 200 200');
      rerender(<RpgAvatar config={DEFAULT_AVATAR} rank="NOVICE" size={56} variant="card" />);
      expect(container.querySelector('svg')).toHaveAttribute('viewBox', '0 0 200 250');
    });

    it('draws the rank seal with index+1 stars and the crown only for the leader', () => {
      const { container, rerender } = render(<RpgAvatar config={DEFAULT_AVATAR} rank="NOVICE" size={128} />);
      expect(container.querySelectorAll('[data-layer="seal"] [data-star]')).toHaveLength(1);
      expect(container.querySelector('[data-layer="crown"]')).toBeNull();
      rerender(<RpgAvatar config={DEFAULT_AVATAR} rank="LEGEND" size={128} isLeader />);
      expect(container.querySelectorAll('[data-layer="seal"] [data-star]')).toHaveLength(5);
      expect(container.querySelector('[data-layer="crown"]')).not.toBeNull();
      expect(layers(container).slice(-3)).toEqual(['frame', 'seal', 'crown']);
    });

    it('takes the frame metal from the equipped frame item, not from the rank', () => {
      const { container } = render(<RpgAvatar config={{ ...DEFAULT_AVATAR, frame: 'frame-bronze' }} rank="LEGEND" size={128} />);
      expect(container.querySelector('[data-layer="frame"]')).toHaveAttribute('data-item', 'frame-bronze');
      expect(container.querySelector('linearGradient[id$="-metal"] stop:nth-child(2)')).toHaveAttribute('stop-color', '#CD7F32');
    });

    it('clips the figure with the card interior', () => {
      const { container } = render(<RpgAvatar config={DEFAULT_AVATAR} rank="NOVICE" size={128} idPrefix="c" />);
      expect(container.querySelector('#c-card')).not.toBeNull();
      expect(container.querySelector('g[clip-path="url(#c-card)"] g[transform="translate(-20 16) scale(1.2)"]')).not.toBeNull();
    });
  });

  describe('art v2 (AC-6, AC-7)', () => {
    const cfg = { ...DEFAULT_AVATAR, marking: 'mark-freckles', cape: 'cape-short' };

    it('renders sclera, iris in eyeColor, shine, ears, nose and blush at size >= 48', () => {
      const { container } = render(<RpgAvatar config={{ ...cfg, eyeColor: '#1D4ED8' }} rank="NOVICE" size={64} />);
      expect(container.querySelectorAll('[data-sclera]')).toHaveLength(2);
      expect(container.querySelector('[data-iris]')).toHaveAttribute('fill', '#1D4ED8');
      expect(container.querySelectorAll('[data-shine]')).toHaveLength(2);
      expect(container.querySelectorAll('[data-ear]')).toHaveLength(2);
      expect(container.querySelector('[data-nose]')).not.toBeNull();
      expect(container.querySelector('[data-blush]')).not.toBeNull();
      expect(container.querySelector('[data-shading]')).not.toBeNull();
    });

    it('tints the torso with clothColor (clan => clan color; hex; rare gradient)', () => {
      const tint = (c: HTMLElement) => c.querySelector('[data-clan-tint]')?.getAttribute('fill');
      const { container, rerender } = render(<RpgAvatar config={cfg} rank="NOVICE" clanColor="#2563EB" size={64} />);
      expect(tint(container)).toBe('#2563EB');
      rerender(<RpgAvatar config={{ ...cfg, clothColor: '#7f1d1d' }} rank="NOVICE" clanColor="#2563EB" size={64} idPrefix="t" />);
      expect(tint(container)).toBe('#7F1D1D');
      rerender(<RpgAvatar config={{ ...cfg, clothColor: 'cc-gold' }} rank="CHAMPION" size={64} idPrefix="t" />);
      expect(tint(container)).toBe('url(#t-gold)');
    });

    it('drops sclera/shine, nose, blush, shading, marking, cape and idle below 48 without throwing with rare colors', () => {
      const rare = { ...cfg, hairColor: 'hc-arcane', eyeColor: 'ec-ruby', clothColor: 'cc-arcane' };
      const { container } = render(<RpgAvatar config={rare} rank="LEGEND" size={32} />);
      expect(container).not.toBeNull();
      expect(container.querySelector('[data-sclera]')).toBeNull();
      expect(container.querySelector('[data-shine]')).toBeNull();
      expect(container.querySelector('[data-nose]')).toBeNull();
      expect(container.querySelector('[data-blush]')).toBeNull();
      expect(container.querySelector('[data-shading]')).toBeNull();
      expect(container.querySelector('[data-eye="simple"]')).not.toBeNull();
      expect(layers(container)).not.toContain('marking');
      expect(layers(container)).not.toContain('cape');
      expect(container.querySelector('[data-idle]')).toBeNull();
    });

    it('falls back to the default eye/cloth color for locked or invalid values', () => {
      const { container } = render(<RpgAvatar config={{ ...DEFAULT_AVATAR, eyeColor: 'ec-arcane', clothColor: 'cc-gold' }} rank="NOVICE" clanColor="#FF0000" size={64} />);
      expect(container.querySelector('[data-iris]')).toHaveAttribute('fill', '#5B3A1A');
      expect(container.querySelector('[data-clan-tint]')).toHaveAttribute('fill', '#FF0000');
    });

    it('previews locked items via unlockRank without changing seal or frame', () => {
      const { container } = render(<RpgAvatar config={{ ...DEFAULT_AVATAR, headwear: 'hw-winged-helm' }} rank="NOVICE" unlockRank="LEGEND" size={128} />);
      expect(container.querySelector('[data-layer="headwear"]')).toHaveAttribute('data-item', 'hw-winged-helm');
      expect(container.querySelectorAll('[data-layer="seal"] [data-star]')).toHaveLength(1);
    });
  });

  describe('new items (AC-10)', () => {
    const newItems = CATALOG.filter((e) => /^(hair-1[2-9]|hw-(leather|wanderer|iron|rune|nasal|ember|winged)|outfit-(leather|padded|chainmail|rune|dark|ember)|cape-(short|wanderer|fur|rune|ember)|mark-(ash|cheek|brow|rune-t|ember|star))/.test(e.id));

    it('covers the 33 new items', () => expect(newItems).toHaveLength(33));

    it.each(newItems.map((e) => [e.id, e] as const))('%s renders in card and square', (_id, e) => {
      const slotKey = ({ hair: 'hair', headwear: 'headwear', outfit: 'outfit', cape: 'cape', marking: 'marking' } as Record<string, string>)[e.slot]!;
      const base = { ...DEFAULT_AVATAR, [slotKey]: e.id };
      for (const variant of ['card', 'square'] as const) {
        const { container, unmount } = render(<RpgAvatar config={base} rank="LEGEND" size={variant === 'card' ? 128 : 56} variant={variant} />);
        const layer = container.querySelector(`[data-layer="${e.slot}"][data-item="${e.id}"]`);
        expect(layer).not.toBeNull();
        unmount();
      }
    });

    it('applies hairMask only to M headwear', () => {
      const hair = (hw: string) => {
        const { container, unmount } = render(<RpgAvatar config={{ ...DEFAULT_AVATAR, headwear: hw }} rank="LEGEND" size={64} />);
        const v = container.querySelector('[data-layer="hair"]')?.getAttribute('clip-path') ?? '';
        unmount();
        return v;
      };
      for (const m of ['hw-leather-cap', 'hw-wanderer-hood', 'hw-iron-cap', 'hw-rune-hood', 'hw-nasal-helm', 'hw-winged-helm']) expect(hair(m)).toMatch(/hairmask/);
      for (const n of ['hw-leather-band', 'hw-ember-circlet']) expect(hair(n)).toBe('');
    });

    it('hides mark-star-sigil under forehead-covering headwear only', () => {
      const has = (hw: string | null) => {
        const { container, unmount } = render(<RpgAvatar config={{ ...DEFAULT_AVATAR, marking: 'mark-star-sigil', headwear: hw }} rank="LEGEND" size={64} />);
        const r = container.querySelector('[data-layer="marking"]') !== null;
        unmount();
        return r;
      };
      expect(has(null)).toBe(true);
      expect(has('hw-leather-band')).toBe(true);
      for (const h of ['hw-hood', 'hw-helm', 'hw-wanderer-hood', 'hw-rune-hood', 'hw-iron-cap', 'hw-nasal-helm', 'hw-winged-helm', 'hw-leather-cap']) expect(has(h)).toBe(false);
    });

    it('tints T items with clothColor and leaves metal/ember items alone', () => {
      const fillsWith = (over: object) => {
        const { container, unmount } = render(<RpgAvatar config={{ ...DEFAULT_AVATAR, ...over, clothColor: '#14532D' }} rank="LEGEND" size={64} idPrefix="z" />);
        const html = container.innerHTML;
        unmount();
        return html.includes('fill="#14532D"');
      };
      for (const t of [{ outfit: 'outfit-leather' }, { outfit: 'outfit-padded' }, { cape: 'cape-short' }, { cape: 'cape-wanderer' }, { headwear: 'hw-wanderer-hood' }, { headwear: 'hw-rune-hood' }]) expect(fillsWith(t)).toBe(true);
      const embers = render(<RpgAvatar config={{ ...DEFAULT_AVATAR, outfit: 'outfit-ember-plate', clothColor: '#14532D' }} rank="LEGEND" size={64} />);
      expect(embers.container.querySelector('[data-clan-tint]')).toBeNull();
    });
  });
});
