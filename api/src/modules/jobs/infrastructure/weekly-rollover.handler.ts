import { NotFoundError } from '../../../shared/domain/errors/domain-error';
import type { RolloverWeekUseCase } from '../../progression/application/use-cases/rollover-week.use-case';
import type { SeasonJobScheduler } from '../../seasons/application/ports/season-job-scheduler.port';

/** R41: temporada apagada (reset do demo) remove o proprio agendamento e encerra sem erro. */
export async function handleWeeklyRollover(
  rollover: Pick<RolloverWeekUseCase, 'execute'>,
  scheduler: SeasonJobScheduler,
  seasonId: string,
): Promise<void> {
  try {
    await rollover.execute({ seasonId });
  } catch (error) {
    if (!(error instanceof NotFoundError && error.code === 'SEASON_NOT_FOUND')) throw error;
    await scheduler.cancelWeeklyRollover(seasonId);
  }
}
