import { PlayerRank } from './player-rank.vo';

describe('PlayerRank progress helpers', () => {
  it('returns the next rank and null at the top', () => {
    expect(PlayerRank.fromHistoricalXp(0).next()?.value).toBe('EXPLORER');
    expect(PlayerRank.fromHistoricalXp(6500).next()?.value).toBe('LEGEND');
    expect(PlayerRank.fromHistoricalXp(12000).next()).toBeNull();
  });

  it('computes the percentage towards the next threshold', () => {
    expect(PlayerRank.fromHistoricalXp(0).progressPercent(0)).toBe(0);
    expect(PlayerRank.fromHistoricalXp(500).progressPercent(500)).toBe(50);
    expect(PlayerRank.fromHistoricalXp(1000).progressPercent(1000)).toBe(0);
    expect(PlayerRank.fromHistoricalXp(2999).progressPercent(2999)).toBe(99);
    expect(PlayerRank.fromHistoricalXp(99999).progressPercent(99999)).toBe(100);
    expect(PlayerRank.create('NOVICE').progressPercent(-5)).toBe(0);
  });
});
