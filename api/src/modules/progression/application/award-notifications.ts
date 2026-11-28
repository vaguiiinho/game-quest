import type { RealtimeNotifier } from '../../../shared/application/ports/realtime-notifier.port';
import { notifySafely } from '../../../shared/application/notify-safely';
import type { AwardRequest, AwardResult } from './xp-awarder';

export type AwardRecord = { request: AwardRequest; result: AwardResult };

/**
 * Emite (APOS o commit) `xp:awarded` por entrada, um `leaderboard:updated` agregado com os
 * saldos finais e `rank:promoted` por usuario promovido.
 */
export async function notifyAwards(
  notifier: RealtimeNotifier,
  seasonId: string,
  records: readonly AwardRecord[],
): Promise<void> {
  const clans = new Map<string, number>();
  const members = new Map<string, number>();
  const promotions = new Map<string, { from: string; to: string; historicalXp: number }>();

  for (const { request, result } of records) {
    if (request.amount !== 0) {
      await notifySafely(() =>
        notifier.xpAwarded({
          seasonId,
          type: request.type,
          amount: request.amount,
          memberId: request.memberId ?? null,
          userId: request.userId ?? null,
          clanId: request.clanId,
          referenceId: request.referenceId ?? result.entryId,
        }),
      );
    }
    if (result.balances.clanTotalXp !== null)
      clans.set(request.clanId, result.balances.clanTotalXp);
    if (result.balances.memberSeasonXp !== null && request.memberId) {
      members.set(request.memberId, result.balances.memberSeasonXp);
    }
    if (result.promotion) {
      const previous = promotions.get(result.promotion.userId);
      promotions.set(result.promotion.userId, {
        from: previous?.from ?? result.promotion.from,
        to: result.promotion.to,
        historicalXp: result.promotion.historicalXp,
      });
    }
  }

  if (clans.size > 0 || members.size > 0) {
    await notifySafely(() =>
      notifier.leaderboardUpdated({
        seasonId,
        clans: [...clans].map(([clanId, totalXp]) => ({ clanId, totalXp })),
        members: [...members].map(([memberId, seasonXp]) => ({ memberId, seasonXp })),
      }),
    );
  }
  for (const [userId, p] of promotions) {
    await notifySafely(() => notifier.rankPromoted({ seasonId, userId, ...p }));
  }
}
