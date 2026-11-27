import type { SeasonJobScheduler } from '../application/ports/season-job-scheduler.port';

/** Placeholder ate a parte B (BullMQ) registrar o agendador real em `SEASON_JOB_SCHEDULER`. */
export class NoopSeasonJobScheduler implements SeasonJobScheduler {
  scheduleWeeklyRollover(): Promise<void> {
    return Promise.resolve();
  }
  cancelWeeklyRollover(): Promise<void> {
    return Promise.resolve();
  }
}
