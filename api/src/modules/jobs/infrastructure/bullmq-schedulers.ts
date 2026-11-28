import type { RedCardExpiryScheduler } from '../../arbitration/application/ports/red-card-expiry-scheduler.port';
import type { SeasonJobScheduler } from '../../seasons/application/ports/season-job-scheduler.port';
import { BullMqRuntime, RED_CARD_EXPIRY_QUEUE, WEEKLY_ROLLOVER_QUEUE } from './bullmq-runtime';

/** Segunda-feira 00:00 no fuso da temporada (ADR 0002). */
export const WEEKLY_ROLLOVER_CRON = '0 0 * * 1';

/** BullMQ proibe ':' em ids customizados; usamos '-' (`season-{id}`, `card-{id}`). */
export const rolloverSchedulerId = (seasonId: string): string => `season-${seasonId}`;
export const expiryJobId = (cardId: string): string => `card-${cardId}`;

/** Repeatable `weekly-rollover` por temporada (criado na ativacao, removido no encerramento). */
export class BullSeasonJobScheduler implements SeasonJobScheduler {
  constructor(private readonly runtime: BullMqRuntime) {}

  async scheduleWeeklyRollover(seasonId: string, timezone: string): Promise<void> {
    await this.runtime
      .queue(WEEKLY_ROLLOVER_QUEUE)
      .upsertJobScheduler(
        rolloverSchedulerId(seasonId),
        { pattern: WEEKLY_ROLLOVER_CRON, tz: timezone },
        { name: 'weekly-rollover', data: { seasonId } },
      );
  }

  async cancelWeeklyRollover(seasonId: string): Promise<void> {
    await this.runtime
      .queue(WEEKLY_ROLLOVER_QUEUE)
      .removeJobScheduler(rolloverSchedulerId(seasonId));
  }
}

/** Job atrasado `red-card-expiry` no `suspendedUntil` (R11). */
export class BullRedCardExpiryScheduler implements RedCardExpiryScheduler {
  constructor(private readonly runtime: BullMqRuntime) {}

  async scheduleExpiry(cardId: string, suspendedUntil: Date): Promise<void> {
    await this.runtime.queue(RED_CARD_EXPIRY_QUEUE).add(
      'expire-red-card',
      { cardId },
      {
        jobId: expiryJobId(cardId),
        delay: Math.max(suspendedUntil.getTime() - Date.now(), 0),
        removeOnComplete: true,
        removeOnFail: 100,
      },
    );
  }
}
