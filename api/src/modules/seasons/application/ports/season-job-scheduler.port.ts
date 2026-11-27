/**
 * PONTO DE EXTENSAO (parte B / BullMQ): agenda/remove o job repetivel `weekly-rollover`
 * (`jobId = season:{id}`, cron `0 0 * * 1` no fuso da temporada). Ate la, a implementacao e no-op.
 */
export interface SeasonJobScheduler {
  scheduleWeeklyRollover(seasonId: string, timezone: string): Promise<void>;
  cancelWeeklyRollover(seasonId: string): Promise<void>;
}

export const SEASON_JOB_SCHEDULER = Symbol('SeasonJobScheduler');
