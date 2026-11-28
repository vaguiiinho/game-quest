import type { Server } from 'socket.io';
import { parseCookies } from './cookies';
import { SocketIoRealtimeNotifier } from './socket-io-realtime-notifier';
import { SocketServerHolder } from './socket-server.holder';

type Emission = { rooms: string[]; except: string[]; name: string; payload: unknown };

function fakeServer(failWith?: Error): { server: Server; emissions: Emission[] } {
  const emissions: Emission[] = [];
  const server = {
    to(rooms: string[]) {
      const state: Emission = { rooms, except: [], name: '', payload: null };
      const op = {
        except(rooms2: string[]) {
          state.except = rooms2;
          return op;
        },
        emit(name: string, payload: unknown) {
          if (failWith) throw failWith;
          emissions.push({ ...state, name, payload });
        },
      };
      return op;
    },
  } as unknown as Server;
  return { server, emissions };
}

describe('parseCookies', () => {
  it('parses names/values, decodes, strips quotes and keeps the first duplicate', () => {
    expect(parseCookies('a=1; gq_token=abc%20def; q="x y"; a=2; bad; =v')).toEqual({
      a: '1',
      gq_token: 'abc def',
      q: 'x y',
    });
    expect(parseCookies(undefined)).toEqual({});
    expect(parseCookies('x=%E0%A4%A')).toEqual({ x: '%E0%A4%A' }); // decode invalido => valor cru
  });
});

describe('SocketIoRealtimeNotifier', () => {
  const setup = (failWith?: Error) => {
    const holder = new SocketServerHolder();
    const fake = fakeServer(failWith);
    holder.server = fake.server;
    return { notifier: new SocketIoRealtimeNotifier(holder), emissions: fake.emissions, holder };
  };

  it('emits season-scoped events to the season room', async () => {
    const { notifier, emissions } = setup();
    await notifier.leaderboardUpdated({ seasonId: 's1', clans: [], members: [] });
    await notifier.xpAwarded({
      seasonId: 's1',
      type: 'SUBMISSION_APPROVED',
      amount: 5,
      memberId: 'm',
      userId: 'u',
      clanId: 'c',
      referenceId: 'r',
    });
    await notifier.leaderChanged({ seasonId: 's1', clanId: 'c', userId: null, weekStart: 'w' });
    expect(emissions.map((e) => [e.name, e.rooms])).toEqual([
      ['leaderboard:updated', ['season:s1']],
      ['xp:awarded', ['season:s1']],
      ['leader:changed', ['season:s1']],
    ]);
  });

  it('emits rank:promoted and card:expired to user + season rooms', async () => {
    const { notifier, emissions } = setup();
    await notifier.rankPromoted({
      seasonId: 's1',
      userId: 'u1',
      from: 'NOVICE',
      to: 'EXPLORER',
      historicalXp: 1000,
    });
    await notifier.rankPromoted({
      seasonId: null,
      userId: 'u1',
      from: 'NOVICE',
      to: 'EXPLORER',
      historicalXp: 1000,
    });
    await notifier.cardExpired({ seasonId: 's1', cardId: 'k', memberId: 'm', userId: 'u1' });
    expect(emissions.map((e) => e.rooms)).toEqual([
      ['user:u1', 'season:s1'],
      ['user:u1'],
      ['user:u1', 'season:s1'],
    ]);
  });

  it('sends card:issued with the reason only to the user room', async () => {
    const { notifier, emissions } = setup();
    await notifier.cardIssued({
      seasonId: 's1',
      cardId: 'k',
      memberId: 'm',
      userId: 'u1',
      type: 'RED',
      suspendedUntil: '2026-03-11T00:00:00.000Z',
      reason: 'motivo privado',
    });
    expect(emissions).toHaveLength(2);
    expect(emissions[0]).toMatchObject({
      rooms: ['user:u1'],
      payload: { reason: 'motivo privado' },
    });
    expect(emissions[1]).toMatchObject({ rooms: ['season:s1'], except: ['user:u1'] });
    expect(emissions[1]!.payload).not.toHaveProperty('reason');
    expect(emissions[1]!.payload).toMatchObject({ type: 'RED', userId: 'u1' });
  });

  it('never throws: no server yet, or emit failures are logged and swallowed', async () => {
    const detached = new SocketIoRealtimeNotifier(new SocketServerHolder());
    await expect(
      detached.leaderChanged({ seasonId: 's', clanId: 'c', userId: null, weekStart: 'w' }),
    ).resolves.toBeUndefined();
    const { notifier } = setup(new Error('boom'));
    await expect(
      notifier.cardExpired({ seasonId: 's', cardId: 'k', memberId: 'm', userId: 'u' }),
    ).resolves.toBeUndefined();
  });
});
