import { act, render, screen, within } from '@testing-library/react';
import { vi } from 'vitest';

vi.mock('framer-motion', async (orig) => ({ ...(await orig<typeof import('framer-motion')>()), useReducedMotion: () => true }));

import type { Leaderboard } from '@/lib/api/types';
import { LiveLeaderboard } from './LiveLeaderboard';
import { SocketContext, type SeasonSocket } from './SocketProvider';

class FakeSocket implements SeasonSocket {
  private handlers = new Map<string, Set<(...a: unknown[]) => void>>();
  on(e: string, h: (...a: unknown[]) => void) { (this.handlers.get(e) ?? this.handlers.set(e, new Set()).get(e)!).add(h); return this; }
  off(e: string, h: (...a: unknown[]) => void) { this.handlers.get(e)?.delete(h); return this; }
  emit(e: string, payload: unknown) { this.handlers.get(e)?.forEach((h) => h(payload)); }
  count(e: string) { return this.handlers.get(e)?.size ?? 0; }
}

const initial: Leaderboard = {
  clans: [
    { clanId: 'c1', name: 'Fênix', colorHex: '#FF0000', crestUrl: null, memberCount: 1, totalXp: 100, position: 1 },
    { clanId: 'c2', name: 'Dragão', colorHex: '#00FF00', crestUrl: null, memberCount: 1, totalXp: 80, position: 2 },
  ],
  members: [
    { memberId: 'm1', userId: 'u1', name: 'Ana', clanId: 'c1', seasonXp: 50, rank: 'NOVICE', isWeeklyLeader: false, position: 1 },
    { memberId: 'm2', userId: 'u2', name: 'Beto', clanId: 'c2', seasonXp: 40, rank: 'NOVICE', isWeeklyLeader: false, position: 2 },
  ],
};

const setup = (connected = true) => {
  const socket = new FakeSocket();
  render(
    <SocketContext value={{ socket, connected }}>
      <LiveLeaderboard seasonId="s1" initial={initial} myClanId="c2" myMemberId="m2" myUserId="u2" />
    </SocketContext>,
  );
  return socket;
};
const order = () => screen.getAllByRole('listitem').map((li) => li.getAttribute('data-testid'));

describe('LiveLeaderboard', () => {
  it('renders the initial ranking and connection status', () => {
    setup(false);
    expect(order()).toEqual(['clan-c1', 'clan-c2']);
    expect(screen.getByRole('status')).toHaveTextContent('Reconectando...');
  });

  it('reorders and updates XP when leaderboard:updated arrives', () => {
    const socket = setup();
    expect(screen.getByRole('status')).toHaveTextContent('Ao vivo');
    act(() => socket.emit('leaderboard:updated', { seasonId: 's1', clans: [{ clanId: 'c2', totalXp: 150 }], members: [] }));
    expect(order()).toEqual(['clan-c2', 'clan-c1']);
    expect(within(screen.getByTestId('clan-c2')).getByText('150')).toBeInTheDocument();
    expect(within(screen.getByTestId('clan-c2')).getByText('1º')).toBeInTheDocument();
  });

  it('keeps both updates when two events arrive in the same tick', () => {
    const socket = setup();
    act(() => {
      socket.emit('leaderboard:updated', { seasonId: 's1', clans: [{ clanId: 'c1', totalXp: 300 }], members: [] });
      socket.emit('leaderboard:updated', { seasonId: 's1', clans: [{ clanId: 'c2', totalXp: 200 }], members: [] });
    });
    expect(within(screen.getByTestId('clan-c1')).getByText('300')).toBeInTheDocument();
    expect(within(screen.getByTestId('clan-c2')).getByText('200')).toBeInTheDocument();
  });

  it('adopts fresh server data after a refresh', () => {
    const ui = (board: Leaderboard) => <LiveLeaderboard seasonId="s1" initial={board} myClanId="c2" />;
    const { rerender } = render(ui(initial));
    rerender(ui({ ...initial, clans: initial.clans.map((c) => ({ ...c, totalXp: c.totalXp + 1000 })) }));
    expect(within(screen.getByTestId('clan-c1')).getByText('1.100')).toBeInTheDocument();
  });

  it('updates members on the players tab and ignores other seasons', async () => {
    const socket = setup();
    act(() => socket.emit('leaderboard:updated', { seasonId: 'OTHER', clans: [{ clanId: 'c2', totalXp: 999 }], members: [] }));
    expect(order()).toEqual(['clan-c1', 'clan-c2']);
    act(() => socket.emit('leaderboard:updated', { seasonId: 's1', clans: [], members: [{ memberId: 'm2', seasonXp: 70 }] }));
    screen.getByRole('tab', { name: /Jogadores/ }).click();
    expect(await screen.findByTestId('member-m2')).toBeInTheDocument();
    expect(order()).toEqual(['member-m2', 'member-m1']);
  });

  it('shows an XP delta chip for the player\'s own award', () => {
    const socket = setup();
    act(() => socket.emit('xp:awarded', { seasonId: 's1', type: 'SUBMISSION_APPROVED', amount: 80, memberId: 'm2', userId: 'u2', clanId: 'c2', referenceId: 'x' }));
    expect(screen.getByText('+80 XP')).toBeInTheDocument();
  });

  it('does not show deltas for other players and unsubscribes on unmount', () => {
    const socket = setup();
    act(() => socket.emit('xp:awarded', { seasonId: 's1', type: 'SUBMISSION_APPROVED', amount: 30, memberId: 'm1', userId: 'u1', clanId: 'c1', referenceId: 'x' }));
    expect(screen.queryByText('+30 XP')).toBeNull();
    expect(socket.count('leaderboard:updated')).toBe(1);
  });

  it('shows the position arrow for 2s, TOP tag and member count', () => {
    vi.useFakeTimers();
    try {
      const socket = setup();
      expect(within(screen.getByTestId('clan-c1')).getByText('TOP')).toBeInTheDocument();
      expect(within(screen.getByTestId('clan-c1')).getByText('1 jogador')).toBeInTheDocument();
      act(() => socket.emit('leaderboard:updated', { seasonId: 's1', clans: [{ clanId: 'c2', totalXp: 150 }], members: [] }));
      expect(within(screen.getByTestId('clan-c2')).getByTestId('move-arrow')).toHaveTextContent('↑');
      expect(within(screen.getByTestId('clan-c1')).getByTestId('move-arrow')).toHaveTextContent('↓');
      act(() => { vi.advanceTimersByTime(2100); });
      expect(screen.queryAllByTestId('move-arrow')).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
