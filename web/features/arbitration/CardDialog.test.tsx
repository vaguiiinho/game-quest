import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, vi } from 'vitest';

const issueCard = vi.fn();
vi.mock('@/lib/actions/gameplay', () => ({ issueCardAction: (...a: unknown[]) => issueCard(...a) }));

import { CardDialog } from './CardDialog';

beforeEach(() => issueCard.mockReset());

describe('CardDialog', () => {
  it('requires a reason: server validation errors are shown on the field', async () => {
    const user = userEvent.setup();
    issueCard.mockResolvedValue({ ok: false, code: 'VALIDATION_ERROR', fieldErrors: { reason: 'Mínimo de 10 caracteres' } });
    render(<CardDialog seasonId="s" memberId="m" memberName="Ana" type="YELLOW" />);
    await user.click(screen.getByRole('button', { name: 'Cartão amarelo' }));
    await user.click(screen.getByRole('button', { name: 'Aplicar cartão' }));
    expect(await screen.findByText('Mínimo de 10 caracteres')).toBeInTheDocument();
    expect(screen.getByLabelText(/Motivo/)).toHaveAttribute('aria-invalid', 'true');
    expect(issueCard).toHaveBeenCalledWith({ seasonId: 's', memberId: 'm', type: 'YELLOW', reason: '', suspendedUntil: undefined });
  });

  it('issues a yellow card and closes', async () => {
    const user = userEvent.setup();
    issueCard.mockResolvedValue({ ok: true });
    render(<CardDialog seasonId="s" memberId="m" memberName="Ana" type="YELLOW" />);
    await user.click(screen.getByRole('button', { name: 'Cartão amarelo' }));
    await user.type(screen.getByLabelText(/Motivo/), 'Plágio comprovado');
    await user.click(screen.getByRole('button', { name: 'Aplicar cartão' }));
    expect(issueCard).toHaveBeenCalledWith(expect.objectContaining({ type: 'YELLOW', reason: 'Plágio comprovado' }));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('red card sends a suspension end date from the selected duration', async () => {
    const user = userEvent.setup();
    issueCard.mockResolvedValue({ ok: true });
    render(<CardDialog seasonId="s" memberId="m" memberName="Ana" type="RED" />);
    await user.click(screen.getByRole('button', { name: 'Cartão vermelho' }));
    await user.type(screen.getByLabelText(/Motivo/), 'Conduta antidesportiva');
    await user.selectOptions(screen.getByLabelText('Duração da suspensão'), '7');
    await user.click(screen.getByRole('button', { name: 'Aplicar cartão' }));
    const arg = issueCard.mock.calls[0]![0] as { suspendedUntil: string };
    const days = (Date.parse(arg.suspendedUntil) - Date.now()) / 86400000;
    expect(days).toBeGreaterThan(6.9);
    expect(days).toBeLessThan(7.1);
  });

  it('shows the domain error when the API refuses', async () => {
    const user = userEvent.setup();
    issueCard.mockResolvedValue({ ok: false, code: 'YELLOW_CARD_ALREADY_PENDING', message: 'Este membro já tem um cartão amarelo pendente.' });
    render(<CardDialog seasonId="s" memberId="m" memberName="Ana" type="YELLOW" />);
    await user.click(screen.getByRole('button', { name: 'Cartão amarelo' }));
    await user.type(screen.getByLabelText(/Motivo/), 'Plágio comprovado');
    await user.click(screen.getByRole('button', { name: 'Aplicar cartão' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('já tem um cartão amarelo pendente');
  });
});
