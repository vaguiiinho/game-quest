import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';

vi.mock('framer-motion', async (orig) => ({ ...(await orig<typeof import('framer-motion')>()), useReducedMotion: () => true }));

import type { PendingItem } from '@/lib/api/types';
import { ArbitrationQueue } from './ArbitrationQueue';

const item = (id: string, over: Partial<PendingItem> = {}): PendingItem => ({
  submissionId: id, questTitle: `Missão ${id}`, scope: 'INDIVIDUAL_GLOBAL', authorName: 'Ana', clanName: 'Fênix',
  isLate: false, submittedAt: new Date().toISOString(), evidenceCount: 2, authorSuspended: false, ...over,
});

describe('ArbitrationQueue', () => {
  it('renders items with clan, status pill and flags, marking the selected one', () => {
    render(<ArbitrationQueue items={[item('a', { isLate: true }), item('b', { authorSuspended: true })]} selectedId="a" clanColors={{ Fênix: '#FF0000' }} hrefFor={(id) => `/q?submission=${id}`} />);
    expect(screen.getByText('Tardia')).toBeInTheDocument();
    expect(screen.getByText('Suspenso')).toBeInTheDocument();
    expect(screen.getByText('Em análise')).toBeInTheDocument();
    expect(screen.getAllByRole('link')[0]).toHaveAttribute('aria-current', 'true');
  });
  it('removes the item directly with reduced motion', () => {
    const props = { selectedId: null, clanColors: {}, hrefFor: (id: string) => `/${id}` };
    const { rerender } = render(<ArbitrationQueue items={[item('a'), item('b')]} {...props} />);
    rerender(<ArbitrationQueue items={[item('b')]} {...props} />);
    expect(screen.queryByText('Missão a')).toBeNull();
    expect(screen.getByText('Missão b')).toBeInTheDocument();
  });
});
