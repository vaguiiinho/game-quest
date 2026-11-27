import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, vi } from 'vitest';

const approve = vi.fn();
const reject = vi.fn();
const push = vi.fn();
vi.mock('@/lib/actions/gameplay', () => ({
  approveSubmissionAction: (...a: unknown[]) => approve(...a),
  rejectSubmissionAction: (...a: unknown[]) => reject(...a),
  issueCardAction: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));

import type { Submission } from '@/lib/api/types';
import { ReviewPanel } from './ReviewPanel';

const submission: Submission = {
  submissionId: 'sub1', questId: 'q1', questTitle: 'Resolver desafio', scope: 'INDIVIDUAL_GLOBAL', status: 'PENDING', isLate: false,
  text: 'Segue minha entrega', evidenceUrls: [], baseXpAwarded: 0, bonusXpAwarded: 0, bonusJustification: null, feedback: null,
  submittedAt: '2026-01-01T10:00:00Z', evaluatedAt: null, authorName: 'Ana', clanName: 'Fênix',
};

const renderPanel = (over: Partial<React.ComponentProps<typeof ReviewPanel>> = {}) =>
  render(
    <ReviewPanel seasonId="s1" submission={submission} baseXp={100} effectiveBaseXp={100} bonusCap={50} bonusPercent={50}
      authorMemberId="m1" authorSuspended={false} yellowPending={false} activeCards={[]} nextHref="/next" listHref="/list" {...over} />,
  );

beforeEach(() => { approve.mockReset(); reject.mockReset(); push.mockReset(); });

describe('ReviewPanel approval', () => {
  it('approves without bonus', async () => {
    const user = userEvent.setup();
    approve.mockResolvedValue({ ok: true, data: { status: 'APPROVED', baseXpAwarded: 100, bonusXpAwarded: 0, clanBonusAwarded: 0, promotedTo: null } });
    renderPanel();
    await user.click(screen.getByRole('button', { name: 'Aprovar' }));
    expect(approve).toHaveBeenCalledWith({ seasonId: 's1', submissionId: 'sub1', bonusXp: 0, bonusJustification: undefined, feedback: '' });
    expect(push).toHaveBeenCalledWith('/next');
  });

  it('shows the cap and blocks a bonus above it client-side', async () => {
    const user = userEvent.setup();
    renderPanel();
    await user.click(screen.getByLabelText('Adicionar bônus de superação'));
    expect(screen.getByText('Teto: 50 XP (50% de 100)')).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Bônus (XP)'));
    await user.type(screen.getByLabelText('Bônus (XP)'), '60');
    await user.click(screen.getByRole('button', { name: 'Aprovar' }));
    expect(screen.getByText(/Bônus acima do teto/)).toBeInTheDocument();
    expect(approve).not.toHaveBeenCalled();
  });

  it('surfaces the justification error returned by the schema when bonus > 0 without justification', async () => {
    const user = userEvent.setup();
    approve.mockResolvedValue({ ok: false, code: 'VALIDATION_ERROR', fieldErrors: { bonusJustification: 'Justifique o bônus (mín. 10 caracteres)' } });
    renderPanel();
    await user.click(screen.getByLabelText('Adicionar bônus de superação'));
    await user.clear(screen.getByLabelText('Bônus (XP)'));
    await user.type(screen.getByLabelText('Bônus (XP)'), '20');
    await user.click(screen.getByRole('button', { name: 'Aprovar' }));
    expect(await screen.findByText('Justifique o bônus (mín. 10 caracteres)')).toBeInTheDocument();
    expect(screen.getByLabelText(/Justificativa do bônus/)).toHaveAttribute('aria-invalid', 'true');
    expect(push).not.toHaveBeenCalled();
  });

  it('sends bonus with justification', async () => {
    const user = userEvent.setup();
    approve.mockResolvedValue({ ok: true, data: { status: 'APPROVED', baseXpAwarded: 100, bonusXpAwarded: 20, clanBonusAwarded: 100, promotedTo: 'EXPLORER' } });
    renderPanel();
    await user.click(screen.getByLabelText('Adicionar bônus de superação'));
    await user.clear(screen.getByLabelText('Bônus (XP)'));
    await user.type(screen.getByLabelText('Bônus (XP)'), '20');
    await user.type(screen.getByLabelText(/Justificativa do bônus/), 'Superou o esperado');
    expect(screen.getByText('Total: 100 + 20 = 120 XP')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Aprovar' }));
    expect(approve).toHaveBeenCalledWith(expect.objectContaining({ bonusXp: 20, bonusJustification: 'Superou o esperado' }));
  });

  it('disables approval but not rejection for a suspended author', () => {
    renderPanel({ authorSuspended: true });
    expect(screen.getByRole('button', { name: 'Aprovar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Rejeitar' })).toBeEnabled();
  });

  it('warns about a pending yellow card', () => {
    renderPanel({ yellowPending: true });
    expect(screen.getByText('Esta aprovação será anulada pelo cartão amarelo.')).toBeInTheDocument();
  });

  it('shows an alert and moves on when another evaluation already happened', async () => {
    const user = userEvent.setup();
    approve.mockResolvedValue({ ok: false, code: 'SUBMISSION_NOT_PENDING', message: 'Outra avaliação já foi registrada para esta entrega.' });
    renderPanel();
    await user.click(screen.getByRole('button', { name: 'Aprovar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Outra avaliação já foi registrada');
    expect(push).toHaveBeenCalledWith('/next');
  });

  it('rejects with feedback', async () => {
    const user = userEvent.setup();
    reject.mockResolvedValue({ ok: true });
    renderPanel();
    await user.type(screen.getByLabelText(/Feedback para o autor/), 'Falta a evidência pedida');
    await user.click(screen.getByRole('button', { name: 'Rejeitar' }));
    expect(reject).toHaveBeenCalledWith({ seasonId: 's1', submissionId: 'sub1', feedback: 'Falta a evidência pedida' });
  });
});
