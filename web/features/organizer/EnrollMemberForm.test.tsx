import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, vi } from 'vitest';
import { axeViolations } from '@/test/axe';

const enroll = vi.fn();
const toast = vi.fn();
vi.mock('@/lib/actions/organizer', () => ({ enrollMemberAction: (...a: unknown[]) => enroll(...a) }));
vi.mock('@/components/ui-rpg/Toast', () => ({ useToast: () => toast }));

import { EnrollMemberForm } from './EnrollMemberForm';

const clans = [{ id: 'c1', name: 'Fênix' }];
const fictitious = [
  { name: 'Lia Aurora', email: 'lia@demo.gamequest.invalid' },
  { name: 'Caio Trovão', email: 'caio@demo.gamequest.invalid' },
];

beforeEach(() => {
  enroll.mockReset();
  toast.mockReset();
});

describe('EnrollMemberForm', () => {
  it('keeps the e-mail field for regular organizers', async () => {
    const user = userEvent.setup();
    enroll.mockResolvedValue({ ok: true });
    render(<EnrollMemberForm seasonId="s" clans={clans} />);
    expect(screen.queryByLabelText('Participante fictício')).toBeNull();
    await user.type(screen.getByLabelText('E-mail do participante'), 'ana@example.com');
    await user.selectOptions(screen.getByLabelText('Clã'), 'c1');
    await user.click(screen.getByRole('button', { name: 'Inscrever' }));
    await waitFor(() => expect(enroll).toHaveBeenCalledWith({ seasonId: 's', clanId: 'c1', participantEmail: 'ana@example.com' }));
  });

  it('offers only the available fictitious participants to DEMO', async () => {
    const user = userEvent.setup();
    enroll.mockResolvedValue({ ok: true });
    const { container } = render(<EnrollMemberForm seasonId="s" clans={clans} demoCandidates={fictitious} />);
    expect(screen.queryByLabelText('E-mail do participante')).toBeNull();
    const select = screen.getByLabelText('Participante fictício');
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['Selecione...', 'Lia Aurora', 'Caio Trovão']);
    expect(await axeViolations(container)).toEqual([]);
    await user.selectOptions(select, 'caio@demo.gamequest.invalid');
    await user.selectOptions(screen.getByLabelText('Clã'), 'c1');
    await user.click(screen.getByRole('button', { name: 'Inscrever' }));
    await waitFor(() =>
      expect(enroll).toHaveBeenCalledWith({ seasonId: 's', clanId: 'c1', participantEmail: 'caio@demo.gamequest.invalid' }),
    );
    await waitFor(() => expect(select).toHaveValue(''));
  });

  it('asks DEMO to pick a participant instead of typing an e-mail', async () => {
    const user = userEvent.setup();
    enroll.mockResolvedValue({ ok: false, code: 'VALIDATION_ERROR', fieldErrors: { participantEmail: 'Informe o e-mail' } });
    render(<EnrollMemberForm seasonId="s" clans={clans} demoCandidates={fictitious} />);
    await user.click(screen.getByRole('button', { name: 'Inscrever' }));
    expect(await screen.findByText('Selecione um participante')).toBeInTheDocument();
    expect(screen.queryByText('Informe o e-mail')).toBeNull();
  });

  it('shows an empty state when every fictitious participant is enrolled', () => {
    render(<EnrollMemberForm seasonId="s" clans={clans} demoCandidates={[]} />);
    expect(screen.getByRole('status')).toHaveTextContent('Todos os participantes fictícios já foram inscritos nesta temporada.');
    expect(screen.queryByRole('button', { name: 'Inscrever' })).toBeNull();
  });
});
