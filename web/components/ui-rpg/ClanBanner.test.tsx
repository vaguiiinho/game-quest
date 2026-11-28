import { render, screen } from '@testing-library/react';
import { axeViolations } from '@/test/axe';
import { ClanBanner } from './ClanBanner';
import { EMBLEM_NAMES, emblemIndex, initialsOf } from './clan-emblems';

describe('ClanBanner', () => {
  it('renders the crest image when crestUrl exists', () => {
    const { container } = render(<ClanBanner variant="shield" size="md" name="Fênix" colorHex="#FF0000" crestUrl="https://x/y.png" />);
    expect(container.querySelector('image')).toHaveAttribute('href', 'https://x/y.png');
    expect(container.querySelector('[data-part="fallback"]')).toBeNull();
  });

  it('falls back to a color gradient + deterministic emblem, with the name always as text', () => {
    const a = render(<ClanBanner variant="shield" size="lg" name="Fênix" colorHex="#FF0000" />);
    const emblem = a.container.querySelector('[data-emblem]')?.getAttribute('data-emblem');
    expect(EMBLEM_NAMES).toContain(emblem);
    expect(a.container.querySelector('stop')).toHaveAttribute('stop-color', '#FF0000');
    expect(screen.getByText('Fênix')).toBeInTheDocument();
    a.unmount();
    const b = render(<ClanBanner variant="shield" size="sm" name="Fênix" colorHex="#00FF00" />);
    expect(b.container.querySelector('[data-emblem]')?.getAttribute('data-emblem')).toBe(emblem);
    expect(screen.getByText('Fênix')).toHaveClass('sr-only');
  });

  it('hashes names into one of the 6 emblems and builds initials', () => {
    expect(emblemIndex('Fênix')).toBe(emblemIndex('  fênix '));
    for (const n of ['Lobo', 'Dragão', 'Grifo', 'Leão', 'Torre', 'Estrela']) expect(emblemIndex(n)).toBeLessThan(6);
    expect(initialsOf('Lobos do Norte')).toBe('LD');
    expect(initialsOf('Fênix')).toBe('FÊ');
  });

  it('renders the chip variant with visible name and extra, and highlighted shield', () => {
    const { container } = render(
      <>
        <ClanBanner name="Lobo" colorHex="#123456" extra="70 XP" />
        <ClanBanner variant="shield" name="Fênix" colorHex="#FF0000" highlighted />
      </>,
    );
    expect(screen.getByText('70 XP')).toBeInTheDocument();
    expect(container.querySelector('[data-highlighted="true"]')).not.toBeNull();
  });

  it('has no axe violations', async () => {
    const { container } = render(<ClanBanner variant="shield" size="md" name="Fênix" colorHex="#FF0000" />);
    expect(await axeViolations(container)).toEqual([]);
  });
});
