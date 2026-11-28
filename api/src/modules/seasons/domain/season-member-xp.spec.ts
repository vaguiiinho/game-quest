import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { SeasonMember } from './season-member.entity';

describe('SeasonMember.applyXp (R7)', () => {
  const member = () =>
    SeasonMember.create({
      seasonId: UniqueEntityId.create(),
      userId: UniqueEntityId.create(),
      clanId: UniqueEntityId.create(),
      now: new Date('2026-03-01T00:00:00Z'),
    });

  it('adds and reports the applied effect', () => {
    const m = member();
    expect(m.applyXp({ season: 50, weekly: 20 })).toEqual({ season: 50, weekly: 20 });
    expect(m).toMatchObject({ seasonXp: 50, weeklyXp: 20 });
  });

  it('clamps each counter at zero independently', () => {
    const m = member();
    m.applyXp({ season: 50, weekly: 20 });
    expect(m.applyXp({ season: -70, weekly: -10 })).toEqual({ season: -50, weekly: -10 });
    expect(m).toMatchObject({ seasonXp: 0, weeklyXp: 10 });
    expect(m.applyXp({ season: -5, weekly: 0 })).toEqual({ season: 0, weekly: 0 });
  });

  it('resets only the weekly counter', () => {
    const m = member();
    m.applyXp({ season: 5, weekly: 5 });
    m.resetWeekly();
    expect(m).toMatchObject({ seasonXp: 5, weeklyXp: 0 });
  });
});
