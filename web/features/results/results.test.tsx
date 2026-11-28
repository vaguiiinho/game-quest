import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';

vi.mock('framer-motion', async (orig) => ({ ...(await orig<typeof import('framer-motion')>()), useReducedMotion: () => true }));

import { Podium } from '@/components/hud/Podium';
import type { Highlight, PodiumEntry } from '@/lib/api/types';
import { HighlightCard } from './HighlightCard';

const entries: PodiumEntry[] = [
  { position: 2, clanId: 'b', name: 'Dragão', colorHex: '#00AA00', totalXp: 80, crestUrl: null },
  { position: 1, clanId: 'a', name: 'Fênix', colorHex: '#FF0000', totalXp: 120, crestUrl: 'https://x/c.png' },
  { position: 3, clanId: 'c', name: 'Lobo', colorHex: '#0000FF', totalXp: 40, crestUrl: null },
];

describe('Podium (reduced motion = final render)', () => {
  it('lists 1º, 2º, 3º in DOM order with place ribbons and final XP', () => {
    render(<Podium entries={entries} />);
    const items = screen.getAllByRole('listitem');
    expect(items.map((i) => i.getAttribute('data-testid'))).toEqual(['podium-1', 'podium-2', 'podium-3']);
    expect(screen.getByText('1º Lugar')).toBeInTheDocument();
    expect(screen.getByText('3º Lugar')).toBeInTheDocument();
    expect(screen.getByText('120')).toBeInTheDocument();
  });
});

describe('HighlightCard', () => {
  it('renders title, name, value and an avatar', () => {
    const h: Highlight = { badge: 'MVP', userId: 'u', name: 'Ana', rank: 'CHAMPION', avatarConfigJson: '{}', value: 900 };
    render(<HighlightCard title="MVP da Temporada" unit="XP" highlight={h} delay={0} />);
    expect(screen.getByRole('heading', { name: 'MVP da Temporada' })).toBeInTheDocument();
    expect(screen.getByText('900 XP')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Avatar de Ana' })).toBeInTheDocument();
  });
});
