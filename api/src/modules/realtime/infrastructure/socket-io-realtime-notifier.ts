import { Logger } from '@nestjs/common';
import type {
  AccountDeactivatedEvent,
  CardExpiredEvent,
  CardIssuedEvent,
  LeaderboardUpdatedEvent,
  LeaderChangedEvent,
  RankPromotedEvent,
  RealtimeNotifier,
  XpAwardedEvent,
} from '../../../shared/application/ports/realtime-notifier.port';
import { seasonRoom, userRoom } from './rooms';
import type { SocketServerHolder } from './socket-server.holder';

/** Implementacao Socket.IO da porta (spec secao 9). Falhas sao logadas e nunca propagadas. */
export class SocketIoRealtimeNotifier implements RealtimeNotifier {
  private readonly logger = new Logger(SocketIoRealtimeNotifier.name);

  constructor(private readonly holder: SocketServerHolder) {}

  leaderboardUpdated(event: LeaderboardUpdatedEvent): Promise<void> {
    return this.emit([seasonRoom(event.seasonId)], 'leaderboard:updated', event);
  }

  xpAwarded(event: XpAwardedEvent): Promise<void> {
    return this.emit([seasonRoom(event.seasonId)], 'xp:awarded', event);
  }

  rankPromoted(event: RankPromotedEvent): Promise<void> {
    const rooms = [userRoom(event.userId)];
    if (event.seasonId) rooms.push(seasonRoom(event.seasonId));
    return this.emit(rooms, 'rank:promoted', event);
  }

  async cardIssued(event: CardIssuedEvent): Promise<void> {
    // user room recebe o motivo; a room da temporada, nao (privacidade)
    await this.emit([userRoom(event.userId)], 'card:issued', event);
    const publicEvent: Partial<CardIssuedEvent> = { ...event };
    delete publicEvent.reason;
    await this.emit([seasonRoom(event.seasonId)], 'card:issued', publicEvent, [
      userRoom(event.userId),
    ]);
  }

  cardExpired(event: CardExpiredEvent): Promise<void> {
    return this.emit([userRoom(event.userId), seasonRoom(event.seasonId)], 'card:expired', event);
  }

  leaderChanged(event: LeaderChangedEvent): Promise<void> {
    return this.emit([seasonRoom(event.seasonId)], 'leader:changed', event);
  }

  accountDeactivated(event: AccountDeactivatedEvent): Promise<void> {
    const room = userRoom(event.userId);
    return this.emit([room], 'account:deactivated', event).then(() => {
      try {
        // fecha a conexao depois do emit; o engine.io drena o buffer de escrita antes de fechar
        this.holder.server?.in(room).disconnectSockets(true);
      } catch (error) {
        this.logger.error(`Failed to disconnect ${room}: ${(error as Error).message}`);
      }
    });
  }

  private emit(
    rooms: string[],
    name: string,
    payload: unknown,
    except: string[] = [],
  ): Promise<void> {
    try {
      const server = this.holder.server;
      if (!server) return Promise.resolve();
      let target = server.to(rooms);
      if (except.length > 0) target = target.except(except);
      target.emit(name, payload);
    } catch (error) {
      this.logger.error(`Failed to emit ${name}: ${(error as Error).message}`);
    }
    return Promise.resolve();
  }
}
