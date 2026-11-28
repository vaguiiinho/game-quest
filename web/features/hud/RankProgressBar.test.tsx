import { render, screen } from '@testing-library/react';
import { axeViolations } from '@/test/axe';
import { RankProgressBar, overallPercent, rankValueText } from './RankProgressBar';

describe('RankProgressBar', () => {
  beforeEach(() => window.sessionStorage.clear());

  it('shows 5 rank markers, 4 segments and a descriptive aria-valuetext', () => {
    const { container } = render(<RankProgressBar rank="EXPLORER" totalXp={1450} progressPercent={23} nextRank="STRATEGIST" nextRankXp={3000} seasonId="s1" />);
    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuenow', '23');
    expect(bar).toHaveAttribute('aria-valuetext', '1.450 XP, Explorador, 23% para Estrategista');
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    expect(container.querySelectorAll('.w-px')).toHaveLength(3);
    expect(screen.getByLabelText('Patentes').querySelector('[aria-current="step"]')).toHaveTextContent('Explorador');
  });

  it('fills completed segments and the current one by progressPercent', () => {
    expect(overallPercent('NOVICE', 0)).toBe(0);
    expect(overallPercent('EXPLORER', 50)).toBeCloseTo(37.5);
    expect(overallPercent('CHAMPION', 100)).toBe(100);
    expect(screen.queryByTestId('xp-fill')).toBeNull();
    render(<RankProgressBar rank="EXPLORER" totalXp={1450} progressPercent={50} seasonId="s1" />);
    expect(screen.getByTestId('xp-fill')).toHaveStyle({ width: '37.5%' });
  });

  it('LEGEND is full with "Patente máxima"', () => {
    render(<RankProgressBar rank="LEGEND" totalXp={12000} progressPercent={0} nextRank={null} nextRankXp={null} seasonId="s1" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
    expect(screen.getByRole('progressbar').getAttribute('aria-valuetext')).toMatch(/patente máxima/);
    expect(screen.getByText('Patente máxima')).toBeInTheDocument();
    expect(screen.getByTestId('xp-fill')).toHaveStyle({ width: '100%' });
    expect(rankValueText('LEGEND', 1, 0, null)).toMatch(/Lenda/);
  });

  it('shows the +N XP chip when XP grew since the last value seen in the session', async () => {
    window.sessionStorage.setItem('xpbar:s1', JSON.stringify({ pct: 10, xp: 1300 }));
    render(<RankProgressBar rank="EXPLORER" totalXp={1450} progressPercent={23} seasonId="s1" />);
    expect(await screen.findByText('+150 XP')).toBeInTheDocument();
    expect(JSON.parse(window.sessionStorage.getItem('xpbar:s1')!)).toMatchObject({ xp: 1450 });
  });

  it('has no axe violations', async () => {
    const { container } = render(<RankProgressBar rank="EXPLORER" totalXp={1450} progressPercent={23} seasonId="s1" />);
    expect(await axeViolations(container)).toEqual([]);
  });
});
