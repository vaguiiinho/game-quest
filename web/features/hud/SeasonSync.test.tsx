import { render } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

const refresh = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));

import { SeasonSync } from './SeasonSync';
import { SocketContext, type SeasonSocket } from './SocketProvider';

function setup() {
  const handlers = new Map<string, (p?: unknown) => void>();
  const socket: SeasonSocket = { on: (e, h) => handlers.set(e, h), off: (e) => handlers.delete(e) };
  render(<SocketContext value={{ socket, connected: true }}><SeasonSync seasonId="s1" myClanId="c1" /></SocketContext>);
  return (event: string, payload?: unknown) => handlers.get(event)?.(payload);
}

beforeEach(() => refresh.mockReset());

it('reloads server data when the socket reconnects', () => {
  setup()('connect');
  expect(refresh).toHaveBeenCalledTimes(1);
});

it('reloads only when the leader of my own clan changes', () => {
  const emit = setup();
  emit('leader:changed', { seasonId: 's1', clanId: 'c2' });
  emit('leader:changed', { seasonId: 's2', clanId: 'c1' });
  expect(refresh).not.toHaveBeenCalled();
  emit('leader:changed', { seasonId: 's1', clanId: 'c1' });
  expect(refresh).toHaveBeenCalledTimes(1);
});
