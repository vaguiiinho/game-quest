import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { QuestCard } from '@/components/hud/QuestCard';
import { pillFor, StatusPill } from '@/components/ui-rpg/StatusPill';
import { XpRibbon } from '@/components/ui-rpg/XpRibbon';
import type { QuestListItem } from '@/lib/api/types';
import { describeRibbon } from './Countdown';
import { LeaderCrownBadge } from './LeaderCrownBadge';
import { SeasonCountdownRibbon } from './SeasonCountdownRibbon';

const quest: QuestListItem = {
  questId: 'q1', scope: 'INDIVIDUAL_GLOBAL', title: 'Caçada ao Dragão', baseXp: 1500,
  deadline: new Date(Date.now() + 86400000).toISOString(), allowLate: false, requiresEvidence: true,
  status: 'PUBLISHED', mySubmissionStatus: null, mySubmissionId: null,
};

describe('SeasonCountdownRibbon', () => {
  const now = Date.parse('2026-01-01T00:00:00Z');
  it('shows the season text and turns rose under 24h', () => {
    const far = new Date(now + 12 * 86400000).toISOString();
    const { rerender } = render(<SeasonCountdownRibbon seasonName="Temporada 3" status="ACTIVE" startsAt={far} endsAt={far} now={now} />);
    expect(screen.getByTestId('season-ribbon')).toHaveTextContent('TEMPORADA TEMPORADA 3: FIM EM');
    expect(screen.getByTestId('season-ribbon')).not.toHaveAttribute('data-urgent');
    rerender(<SeasonCountdownRibbon seasonName="T" status="ACTIVE" startsAt={far} endsAt={new Date(now + 3600000).toISOString()} now={now} />);
    expect(screen.getByTestId('season-ribbon')).toHaveAttribute('data-urgent', 'true');
  });
  it('handles DRAFT ("começa em") and CLOSED (link to results)', () => {
    const t = new Date(now + 86400000 * 3).toISOString();
    const { rerender } = render(<SeasonCountdownRibbon seasonName="X" status="DRAFT" startsAt={t} endsAt={t} now={now} />);
    expect(screen.getByTestId('season-ribbon')).toHaveTextContent('COMEÇA EM');
    rerender(<SeasonCountdownRibbon seasonName="X" status="CLOSED" startsAt={t} endsAt={t} resultsHref="/s/1/results" now={now} />);
    expect(screen.getByRole('link', { name: 'Ver resultados' })).toHaveAttribute('href', '/s/1/results');
  });
  it('formats the remaining time', () => {
    expect(describeRibbon(12 * 86400000 + 5 * 3600000 + 20 * 60000)).toBe('12 DIAS, 5 H, 20 MIN');
    expect(describeRibbon(3 * 3600000)).toBe('3 H, 0 MIN');
    expect(describeRibbon(5 * 60000)).toBe('5 MIN');
  });
});

describe('QuestCard', () => {
  it('is a single link with XP ribbon, status pill and evidence hint', () => {
    render(<QuestCard seasonId="s1" quest={quest} />);
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/s/s1/quests/q1');
    expect(screen.getByText('1500 XP', { selector: '.sr-only' })).toBeInTheDocument();
    expect(screen.getByText('Nova')).toBeInTheDocument();
    expect(screen.getByText('Exige evidência')).toBeInTheDocument();
  });
  it('shows the leader-only lock or the no-leader lock and the late/status pills', () => {
    const { rerender } = render(<QuestCard seasonId="s1" quest={{ ...quest, scope: 'CLAN_COLLECTIVE' }} lockedForMe clanColor="#3366CC" />);
    expect(screen.getByText('Somente o líder envia')).toBeInTheDocument();
    rerender(<QuestCard seasonId="s1" quest={{ ...quest, scope: 'CLAN_COLLECTIVE' }} lockedForMe clanWithoutLeader clanColor="#3366CC" />);
    expect(screen.getByText('Clã sem líder')).toBeInTheDocument();
    rerender(<QuestCard seasonId="s1" quest={{ ...quest, deadline: new Date(Date.now() - 1000).toISOString() }} />);
    expect(screen.getByText('Atrasada')).toBeInTheDocument();
  });
  it('maps submission states to pills', () => {
    expect(pillFor('PENDING', false)).toBe('IN_REVIEW');
    expect(pillFor('APPROVED', true)).toBe('APPROVED');
    expect(pillFor('REJECTED', false)).toBe('REJECTED');
    expect(pillFor('VOIDED_BY_CARD', false)).toBe('VOIDED');
    render(<StatusPill status="VOIDED" />);
    expect(screen.getByText('Anulada')).toBeInTheDocument();
  });
  it('ribbon picks a readable text color on clan colors', () => {
    const { container } = render(<XpRibbon xp={900} scope="CLAN" clanColor="#FACC15" />);
    expect(container.querySelector('span[aria-hidden="true"].relative')).toHaveStyle({ color: '#0f172a' });
  });
});

describe('LeaderCrownBadge', () => {
  it('has an accessible label and visible text', () => {
    render(<LeaderCrownBadge />);
    expect(screen.getByRole('img', { name: 'Líder da semana' })).toBeInTheDocument();
    expect(screen.getByText('LÍDER')).toBeInTheDocument();
  });
});

describe('prefers-reduced-motion (CA-M1)', () => {
  it('does not fire confetti', async () => {
    const confetti = vi.fn();
    vi.doMock('canvas-confetti', () => ({ default: confetti }));
    window.matchMedia = ((q: string) => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {}, media: q })) as unknown as typeof window.matchMedia;
    const { fireConfetti } = await import('@/lib/confetti');
    await fireConfetti('k', ['#fff']);
    expect(confetti).not.toHaveBeenCalled();
  });
  it('keeps loops behind motion-safe classes', () => {
    const { container } = render(<LeaderCrownBadge />);
    expect(container.querySelector('svg')?.getAttribute('class')).toContain('motion-safe:animate-float');
    expect(container.querySelector('svg')?.getAttribute('class')).not.toMatch(/(^|\s)animate-float/);
  });
});
