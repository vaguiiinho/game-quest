import { computeHighlights, computePodium, type MemberHighlightStat } from './season-highlights';

const stat = (over: Partial<MemberHighlightStat> & { name: string }): MemberHighlightStat => ({
  memberId: `m-${over.name}`,
  userId: `u-${over.name}`,
  rank: 'NOVICE',
  avatarConfigJson: '{}',
  seasonXp: 0,
  earlyApprovals: 0,
  approvals: 0,
  receivedCard: false,
  ...over,
});

describe('computeHighlights (R21)', () => {
  it('picks MVP, Velocista and Inabalavel with tie-breaks', () => {
    const result = computeHighlights([
      stat({ name: 'Ana', seasonXp: 500, earlyApprovals: 3, approvals: 4 }),
      stat({ name: 'Bia', seasonXp: 700, earlyApprovals: 3, approvals: 4, receivedCard: true }),
      stat({ name: 'Caio', seasonXp: 100, earlyApprovals: 1, approvals: 6 }),
    ]);
    expect(result.map((h) => [h.badge, h.name, h.value])).toEqual([
      ['MVP', 'Bia', 700],
      ['VELOCISTA', 'Bia', 3],
      ['INABALAVEL', 'Caio', 6],
    ]);
  });

  it('omits highlights nobody qualifies for and breaks ties by name', () => {
    expect(computeHighlights([stat({ name: 'Ana' })])).toEqual([]);
    expect(computeHighlights([])).toEqual([]);
    const tie = computeHighlights([
      stat({ name: 'Zed', seasonXp: 10 }),
      stat({ name: 'Abe', seasonXp: 10 }),
    ]);
    expect(tie[0]?.name).toBe('Abe');
  });

  it('Inabalavel ignores members who received a card', () => {
    const r = computeHighlights([stat({ name: 'Ana', approvals: 9, receivedCard: true })]);
    expect(r.find((h) => h.badge === 'INABALAVEL')).toBeUndefined();
  });
});

describe('computePodium', () => {
  it('returns top 3 ordered by xp then name', () => {
    const clan = (name: string, totalXp: number) => ({
      clanId: `c-${name}`,
      name,
      colorHex: '#000000',
      totalXp,
    });
    const podium = computePodium([clan('D', 10), clan('B', 50), clan('A', 50), clan('C', 20)]);
    expect(podium.map((p) => [p.position, p.name])).toEqual([
      [1, 'A'],
      [2, 'B'],
      [3, 'C'],
    ]);
  });
});
