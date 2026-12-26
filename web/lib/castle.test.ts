import { describe, expect, it } from 'vitest';
import { castleStatus } from './castle';

describe('castleStatus', () => {
  it.each([
    [0, 0], [149, 0], [150, 1], [399, 1], [400, 2], [899, 2], [900, 3], [1799, 3], [1800, 4], [99999, 4],
  ])('média %i => nível %i', (average, level) => {
    expect(castleStatus(average * 4, 4).level).toBe(level);
  });

  it('usa a média arredondada para baixo e informa quanto o clã precisa somar', () => {
    const s = castleStatus(1100, 5);
    expect(s).toMatchObject({ name: 'Paliçada', average: 220, progressPercent: 28, next: { name: 'Forte', missingXp: 900 } });
    expect(castleStatus(1100 + s.next!.missingXp, 5).name).toBe('Forte');
    expect(castleStatus(1100 + s.next!.missingXp - 1, 5).name).toBe('Paliçada');
  });

  it('clã sem membros fica no acampamento, sem próximo nível', () => {
    expect(castleStatus(500, 0)).toMatchObject({ level: 0, average: 0, next: null });
  });

  it('nível máximo não tem próximo', () => {
    expect(castleStatus(9000, 2)).toMatchObject({ level: 4, progressPercent: 100, next: null });
  });
});
