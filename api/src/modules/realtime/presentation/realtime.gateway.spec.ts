import type { Server, Socket } from 'socket.io';
import type { AccountAccess } from '../../../shared/application/ports/account-access.port';
import type { SeasonAccess } from '../../../shared/application/ports/season-access.port';
import type { TokenVerifier } from '../../../shared/application/ports/token-verifier.port';
import type { AppEnv } from '../../../shared/infrastructure/config/env';
import { SocketServerHolder } from '../infrastructure/socket-server.holder';
import { RealtimeGateway } from './realtime.gateway';

type Middleware = (socket: Socket, next: (err?: Error) => void) => void;

function build(role: 'DEMO' | 'PARTICIPANT') {
  const verifier: TokenVerifier = { verify: () => ({ userId: 'u1', role }) };
  const accounts: AccountAccess = {
    resolve: () => Promise.resolve({ role, status: 'ACTIVE' }),
  };
  const resolve = jest.fn(() => Promise.resolve({ exists: true, role: 'PARTICIPANT' as const }));
  const access = { resolve } as unknown as SeasonAccess;
  const env = { authCookieName: 'gq_token' } as AppEnv;
  const gateway = new RealtimeGateway(verifier, accounts, access, env, new SocketServerHolder());
  let middleware!: Middleware;
  gateway.afterInit({ use: (fn: Middleware) => (middleware = fn) } as unknown as Server);
  const handshake = (): Promise<Error | undefined> =>
    new Promise((resolveNext) =>
      middleware({ handshake: { headers: { cookie: 'gq_token=t' } }, data: {} } as Socket, (err) =>
        resolveNext(err),
      ),
    );
  return { gateway, handshake, resolve };
}

describe('RealtimeGateway DEMO restriction (D3)', () => {
  it('refuses the DEMO handshake with DEMO_ACCOUNT_RESTRICTED', async () => {
    const { handshake } = build('DEMO');
    expect((await handshake())?.message).toBe('DEMO_ACCOUNT_RESTRICTED');
  });

  it('accepts a regular participant handshake', async () => {
    const { handshake } = build('PARTICIPANT');
    expect(await handshake()).toBeUndefined();
  });

  it('season:join of DEMO acks an error without resolving access', async () => {
    const { gateway, resolve } = build('DEMO');
    const client = {
      data: { user: { userId: 'u1', role: 'DEMO' } },
      join: jest.fn(),
    } as unknown as Socket;
    const ack = await gateway.joinSeason(client, '8b1f3c2e-1111-4111-8111-000000000000');
    expect(ack).toEqual({ ok: false, code: 'DEMO_ACCOUNT_RESTRICTED' });
    expect(resolve).not.toHaveBeenCalled();
  });
});
