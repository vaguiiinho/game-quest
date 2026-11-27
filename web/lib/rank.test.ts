import { nextRank, rankAtLeast, rankFromHistoricalXp, rankLabel } from './rank';

describe('rank', () => {
  it.each([
    [0, 'NOVICE'],
    [999, 'NOVICE'],
    [1000, 'EXPLORER'],
    [3000, 'STRATEGIST'],
    [6500, 'CHAMPION'],
    [12000, 'LEGEND'],
    [99999, 'LEGEND'],
  ])('xp %i => %s', (xp, rank) => {
    expect(rankFromHistoricalXp(xp)).toBe(rank);
  });

  it('compares ranks', () => {
    expect(rankAtLeast('CHAMPION', 'EXPLORER')).toBe(true);
    expect(rankAtLeast('NOVICE', 'EXPLORER')).toBe(false);
    expect(rankAtLeast('LEGEND', 'LEGEND')).toBe(true);
  });

  it('gives next rank and labels', () => {
    expect(nextRank('NOVICE')).toBe('EXPLORER');
    expect(nextRank('LEGEND')).toBeNull();
    expect(rankLabel('STRATEGIST')).toBe('Estrategista');
  });
});
