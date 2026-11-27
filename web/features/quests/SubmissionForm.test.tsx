import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, vi } from 'vitest';

const submit = vi.fn();
const refresh = vi.fn();
vi.mock('@/lib/actions/gameplay', () => ({
  requestEvidenceUploadAction: vi.fn(),
  submitQuestAction: (...a: unknown[]) => submit(...a),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh, push: vi.fn() }) }));

import { SubmissionForm, validateEvidenceFile } from './SubmissionForm';

beforeEach(() => { submit.mockReset(); refresh.mockReset(); });

describe('validateEvidenceFile', () => {
  it('accepts allowed types up to 10 MB and rejects others', () => {
    expect(validateEvidenceFile({ type: 'image/png', size: 1000 })).toBeNull();
    expect(validateEvidenceFile({ type: 'application/pdf', size: 10 * 1024 * 1024 })).toBeNull();
    expect(validateEvidenceFile({ type: 'image/gif', size: 1 })).toMatch(/Tipo de arquivo/);
    expect(validateEvidenceFile({ type: 'image/png', size: 10 * 1024 * 1024 + 1 })).toMatch(/10 MB/);
  });
});

describe('SubmissionForm', () => {
  it('blocks submit without evidence when the quest requires it', async () => {
    const user = userEvent.setup();
    render(<SubmissionForm seasonId="s" questId="q" requiresEvidence />);
    await user.click(screen.getByRole('button', { name: 'Enviar entrega' }));
    expect(screen.getByText('Esta missão exige ao menos uma evidência.')).toBeInTheDocument();
    expect(submit).not.toHaveBeenCalled();
  });

  it('submits text and refreshes on success', async () => {
    const user = userEvent.setup();
    submit.mockResolvedValue({ ok: true, data: { submissionId: 'x', isLate: false } });
    render(<SubmissionForm seasonId="s" questId="q" requiresEvidence={false} />);
    await user.type(screen.getByLabelText('Texto da entrega'), 'Minha resposta');
    await user.click(screen.getByRole('button', { name: 'Enviar entrega' }));
    expect(submit).toHaveBeenCalledWith({ seasonId: 's', questId: 'q', text: 'Minha resposta', evidenceKeys: [] });
    await vi.waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it('shows domain errors from the server', async () => {
    const user = userEvent.setup();
    submit.mockResolvedValue({ ok: false, code: 'MEMBER_SUSPENDED', message: 'Você está suspenso e não pode enviar.' });
    render(<SubmissionForm seasonId="s" questId="q" requiresEvidence={false} />);
    await user.click(screen.getByRole('button', { name: 'Enviar entrega' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('suspenso');
  });
});
