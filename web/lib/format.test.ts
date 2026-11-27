import { bonusCap, lateBaseXp } from './format';

describe('bonusCap', () => {
  it('uses season percent by default (50%)', () => {
    expect(bonusCap({ baseXp: 100 })).toEqual({ cap: 50, percent: 50 });
  });
  it('quest overrides season; maxBonusXp caps the percent result', () => {
    expect(bonusCap({ baseXp: 100, questMaxBonusPercent: 30, seasonMaxBonusPercent: 80 })).toEqual({ cap: 30, percent: 30 });
    expect(bonusCap({ baseXp: 200, seasonMaxBonusPercent: 50, seasonMaxBonusXp: 40 }).cap).toBe(40);
    expect(bonusCap({ baseXp: 200, questMaxBonusXp: 10, seasonMaxBonusXp: 40 }).cap).toBe(10);
  });
  it('floors fractions', () => {
    expect(bonusCap({ baseXp: 55, seasonMaxBonusPercent: 50 }).cap).toBe(27);
  });
  it('applies late penalty to base only', () => {
    expect(lateBaseXp(100, 20)).toBe(80);
    expect(lateBaseXp(55, 20)).toBe(44);
  });
});
