import { Inject, Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import {
  SEASON_ACCESS,
  type SeasonAccess,
} from '../../../shared/application/ports/season-access.port';
import {
  TOKEN_VERIFIER,
  type AuthenticatedUser,
  type TokenVerifier,
} from '../../../shared/application/ports/token-verifier.port';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { APP_ENV, type AppEnv } from '../../../shared/infrastructure/config/env';
import { Public } from '../../../shared/presentation/decorators/auth.decorators';
import { parseCookies } from '../infrastructure/cookies';
import { seasonRoom, userRoom } from '../infrastructure/rooms';
import { SocketServerHolder } from '../infrastructure/socket-server.holder';

export type SeasonJoinAck = { ok: true; role: string } | { ok: false; code: string };

const corsOrigins = (process.env.CORS_ORIGIN ?? 'http://localhost:3000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

/**
 * Gateway Socket.IO (namespace `/`). `@Public()` desliga o `JwtAuthGuard` global (Bearer/HTTP):
 * a autenticacao aqui e no handshake, via cookie. Autenticacao no handshake pelo cookie httpOnly `gq_token`
 * (ADR 0003): token ausente/invalido => a conexao e recusada (`connect_error`).
 */
@Public()
@WebSocketGateway({ cors: { origin: corsOrigins, credentials: true } })
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection {
  private readonly logger = new Logger(RealtimeGateway.name);

  constructor(
    @Inject(TOKEN_VERIFIER) private readonly verifier: TokenVerifier,
    @Inject(SEASON_ACCESS) private readonly access: SeasonAccess,
    @Inject(APP_ENV) private readonly env: AppEnv,
    private readonly holder: SocketServerHolder,
  ) {}

  afterInit(server: Server): void {
    this.holder.server = server;
    server.use((socket, next) => {
      const token = parseCookies(socket.handshake.headers.cookie)[this.env.authCookieName];
      const user = token ? this.verifier.verify(token) : null;
      if (!user) {
        next(new Error('UNAUTHORIZED'));
        return;
      }
      (socket.data as { user?: AuthenticatedUser }).user = user;
      next();
    });
  }

  async handleConnection(client: Socket): Promise<void> {
    const user = (client.data as { user?: AuthenticatedUser }).user;
    if (!user) {
      client.disconnect(true);
      return;
    }
    await client.join(userRoom(user.userId));
  }

  /** Entra na room da temporada se o usuario tem escopo nela (R2). */
  @SubscribeMessage('season:join')
  async joinSeason(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: unknown,
  ): Promise<SeasonJoinAck> {
    const user = (client.data as { user?: AuthenticatedUser }).user;
    const raw = typeof body === 'string' ? body : (body as { seasonId?: unknown } | null)?.seasonId;
    if (!user || !UniqueEntityId.isValid(raw)) return { ok: false, code: 'VALIDATION_ERROR' };
    const seasonId = raw.toLowerCase();
    try {
      const { exists, role } = await this.access.resolve(user.userId, seasonId);
      if (!exists || !role) return { ok: false, code: 'FORBIDDEN_SEASON_SCOPE' };
      await client.join(seasonRoom(seasonId));
      return { ok: true, role };
    } catch (error) {
      this.logger.error(`season:join failed: ${(error as Error).message}`);
      return { ok: false, code: 'UNKNOWN_ERROR' };
    }
  }
}
