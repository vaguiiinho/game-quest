import { ConflictError, NotFoundError } from '../../../shared/domain/errors/domain-error';
import { RecordingSeasonJobScheduler } from '../../seasons/infrastructure/in-memory/in-memory-repositories';
import { handleWeeklyRollover } from './weekly-rollover.handler';

const rollover = (error?: Error) => ({
  execute: () => (error ? Promise.reject(error) : Promise.resolve({ weekStart: 'w', leaders: [] })),
});

describe('handleWeeklyRollover (R41)', () => {
  it('keeps the scheduler when the rollover succeeds', async () => {
    const scheduler = new RecordingSeasonJobScheduler();
    const cancel = jest.spyOn(scheduler, 'cancelWeeklyRollover');
    await handleWeeklyRollover(rollover(), scheduler, 's1');
    expect(cancel).not.toHaveBeenCalled();
  });

  it('drops the scheduler of a missing season without failing', async () => {
    const scheduler = new RecordingSeasonJobScheduler();
    const cancel = jest.spyOn(scheduler, 'cancelWeeklyRollover');
    const missing = new NotFoundError('SEASON_NOT_FOUND', 'Season not found');
    await expect(handleWeeklyRollover(rollover(missing), scheduler, 's1')).resolves.toBeUndefined();
    expect(cancel).toHaveBeenCalledWith('s1');
  });

  it.each([new ConflictError('X', 'x'), new NotFoundError('CLAN_NOT_FOUND', 'x'), new Error('db')])(
    'propagates any other error and keeps the scheduler (%s)',
    async (error) => {
      const scheduler = new RecordingSeasonJobScheduler();
      const cancel = jest.spyOn(scheduler, 'cancelWeeklyRollover');
      await expect(handleWeeklyRollover(rollover(error), scheduler, 's1')).rejects.toBe(error);
      expect(cancel).not.toHaveBeenCalled();
    },
  );
});
