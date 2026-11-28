import { render, screen } from '@testing-library/react';
import { DEFAULT_AVATAR } from './catalog';
import { RpgAvatar } from './RpgAvatar';

const layers = (c: HTMLElement) => Array.from(c.querySelectorAll('[data-layer]')).map((n) => n.getAttribute('data-layer'));

describe('RpgAvatar', () => {
  it('renders layers back to front with accessible label', () => {
    const { container } = render(<RpgAvatar config={{ ...DEFAULT_AVATAR, accessories: ['acc-bracelet'] }} rank="NOVICE" />);
    expect(screen.getByRole('img', { name: 'Avatar de Novato' })).toBeInTheDocument();
    expect(layers(container)).toEqual(['aura', 'body', 'face', 'outfit', 'hair', 'accessory', 'frame']);
  });

  it('draws the crown above hair/accessories and below the frame only for leaders', () => {
    const { container, rerender } = render(<RpgAvatar config={DEFAULT_AVATAR} rank="NOVICE" isLeader />);
    const l = layers(container);
    expect(l.indexOf('crown')).toBeGreaterThan(l.indexOf('hair'));
    expect(l.indexOf('crown')).toBeLessThan(l.indexOf('frame'));
    expect(screen.getByRole('img')).toHaveAccessibleName('Avatar de Novato, líder da semana');
    rerender(<RpgAvatar config={DEFAULT_AVATAR} rank="NOVICE" />);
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
    const { container } = render(<RpgAvatar config={cfg} rank="CHAMPION" size={128} />);
    expect(layers(container)).toEqual(['aura', 'cape', 'body', 'face', 'marking', 'outfit', 'hair', 'headwear', 'frame']);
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
    const { container } = render(<RpgAvatar config={{ ...DEFAULT_AVATAR, headwear: 'hw-helm' }} rank="CHAMPION" isLeader />);
    expect(container.querySelector('[data-layer="crown"]')).toHaveAttribute('transform', 'translate(0 -8)');
    expect(container.querySelector('[data-layer="hair"]')?.getAttribute('clip-path')).toMatch(/hairmask/);
  });
});
