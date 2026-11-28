/** Agenda o job de expiracao do cartao vermelho (`delay = suspendedUntil - now`, jobId do cartao). */
export interface RedCardExpiryScheduler {
  scheduleExpiry(cardId: string, suspendedUntil: Date): Promise<void>;
}

export const RED_CARD_EXPIRY_SCHEDULER = Symbol('RedCardExpiryScheduler');
