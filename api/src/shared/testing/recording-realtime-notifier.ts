import type {
  AccountDeactivatedEvent,
  CardExpiredEvent,
  CardIssuedEvent,
  LeaderboardUpdatedEvent,
  LeaderChangedEvent,
  RankPromotedEvent,
  RealtimeNotifier,
  XpAwardedEvent,
} from '../application/ports/realtime-notifier.port';

type Recorded =
  | { name: 'leaderboardUpdated'; event: LeaderboardUpdatedEvent }
  | { name: 'xpAwarded'; event: XpAwardedEvent }
  | { name: 'rankPromoted'; event: RankPromotedEvent }
  | { name: 'cardIssued'; event: CardIssuedEvent }
  | { name: 'cardExpired'; event: CardExpiredEvent }
  | { name: 'leaderChanged'; event: LeaderChangedEvent }
  | { name: 'accountDeactivated'; event: AccountDeactivatedEvent };

/** RealtimeNotifier de teste: grava os eventos emitidos em ordem. */
export class RecordingRealtimeNotifier implements RealtimeNotifier {
  readonly events: Recorded[] = [];

  leaderboardUpdated(event: LeaderboardUpdatedEvent): Promise<void> {
    return this.record({ name: 'leaderboardUpdated', event });
  }
  xpAwarded(event: XpAwardedEvent): Promise<void> {
    return this.record({ name: 'xpAwarded', event });
  }
  rankPromoted(event: RankPromotedEvent): Promise<void> {
    return this.record({ name: 'rankPromoted', event });
  }
  cardIssued(event: CardIssuedEvent): Promise<void> {
    return this.record({ name: 'cardIssued', event });
  }
  cardExpired(event: CardExpiredEvent): Promise<void> {
    return this.record({ name: 'cardExpired', event });
  }
  leaderChanged(event: LeaderChangedEvent): Promise<void> {
    return this.record({ name: 'leaderChanged', event });
  }

  accountDeactivated(event: AccountDeactivatedEvent): Promise<void> {
    return this.record({ name: 'accountDeactivated', event });
  }

  names(): Recorded['name'][] {
    return this.events.map((e) => e.name);
  }

  private record(entry: Recorded): Promise<void> {
    this.events.push(entry);
    return Promise.resolve();
  }
}
