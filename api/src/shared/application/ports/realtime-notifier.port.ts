/**
 * Porta de notificacao em tempo real (spec secao 9). Chamada SOMENTE apos o commit
 * (`UnitOfWork.run` resolvido). Falhas sao logadas e nunca revertem XP.
 * Implementacao: SocketIoRealtimeNotifier (modulo realtime).
 * Datas trafegam como ISO 8601 (string).
 */
export type LeaderboardUpdatedEvent = {
  seasonId: string;
  clans: { clanId: string; totalXp: number }[];
  members: { memberId: string; seasonXp: number }[];
};

export type XpAwardedEvent = {
  seasonId: string;
  type: string;
  amount: number;
  memberId: string | null;
  userId: string | null;
  clanId: string;
  referenceId: string;
};

export type RankPromotedEvent = {
  seasonId: string | null;
  userId: string;
  from: string;
  to: string;
  historicalXp: number;
};

export type CardIssuedEvent = {
  seasonId: string;
  cardId: string;
  memberId: string;
  userId: string;
  type: 'YELLOW' | 'RED';
  suspendedUntil: string | null;
  /** Enviado apenas na room `user:{id}`; omitido na room da temporada. */
  reason: string;
};

export type CardExpiredEvent = {
  seasonId: string;
  cardId: string;
  memberId: string;
  userId: string;
};

export type LeaderChangedEvent = {
  seasonId: string;
  clanId: string;
  userId: string | null;
  weekStart: string;
};

export type AccountDeactivatedEvent = { userId: string };

export interface RealtimeNotifier {
  leaderboardUpdated(event: LeaderboardUpdatedEvent): Promise<void>;
  xpAwarded(event: XpAwardedEvent): Promise<void>;
  rankPromoted(event: RankPromotedEvent): Promise<void>;
  cardIssued(event: CardIssuedEvent): Promise<void>;
  cardExpired(event: CardExpiredEvent): Promise<void>;
  leaderChanged(event: LeaderChangedEvent): Promise<void>;
  /** Emite `account:deactivated` em `user:{id}` e desconecta os sockets desse usuario. */
  accountDeactivated(event: AccountDeactivatedEvent): Promise<void>;
}

export const REALTIME_NOTIFIER = Symbol('RealtimeNotifier');
