import { render, screen } from '@testing-library/react';
import { DEFAULT_AVATAR } from './catalog';
import { RpgAvatar } from './RpgAvatar';

const layers = (c: HTMLElement) => Array.from(c.querySelectorAll('[data-layer]')).map((n) => n.getAttribute('data-layer'));

describe('RpgAvatar', () => {
  it('renders layers back to front with accessible label', () => {
    const { container } = render(<RpgAvatar config={{ ...DEFAULT_AVATAR, accessories: ['acc-bracelet'] }} rank="NOVICE" />);
    expect(screen.getByRole('img', { name: 'Avatar de Novato' })).toBeInTheDocument();
    expect(layers(container)).toEqual(['aura', 'body', 'outfit', 'hair', 'accessory', 'frame']);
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
});
