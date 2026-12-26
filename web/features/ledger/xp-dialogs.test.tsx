import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ adjust: vi.fn(), grant: vi.fn() }));
vi.mock('@/lib/actions/gameplay', () => ({ adjustXpAction: h.adjust, grantRecognitionTokenAction: h.grant }));

import { ToastProvider } from '@/components/ui-rpg/Toast';
import { RecognitionTokenDialog } from '@/features/hud/RecognitionTokenDialog';
import { AdjustXpDialog } from './AdjustXpDialog';

beforeEach(() => { h.adjust.mockReset(); h.grant.mockReset(); });

describe('AdjustXpDialog', () => {
  const open = async () => {
    const user = userEvent.setup();
    render(<ToastProvider><AdjustXpDialog seasonId="s" members={[{ id: 'm', name: 'Ana' }]} clans={[]} /></ToastProvider>);
    await user.click(screen.getByRole('button', { name: 'Ajustar XP' }));
    await user.selectOptions(screen.getByLabelText('Membro'), 'm');
    await user.type(screen.getByLabelText(/Ajuste de XP/), '-20');
    await user.type(screen.getByLabelText(/Motivo/), 'Entrega duplicada');
    await user.click(screen.getByRole('button', { name: 'Aplicar ajuste' }));
  };
  it('reports the amount actually applied and closes', async () => {
    h.adjust.mockResolvedValue({ ok: true, data: { appliedAmount: -5 } });
    await open();
    expect(h.adjust).toHaveBeenCalledWith({ seasonId: 's', target: 'MEMBER', targetId: 'm', delta: '-20', reason: 'Entrega duplicada' });
    expect(await screen.findByText('Ajuste aplicado: -5 XP')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('keeps the dialog open with the API error', async () => {
    h.adjust.mockResolvedValue({ ok: false, code: 'SEASON_NOT_ACTIVE', message: 'Temporada inativa' });
    await open();
    expect(await screen.findByText('Temporada inativa')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

it('RecognitionTokenDialog grants the token to the chosen colleague', async () => {
  const user = userEvent.setup();
  h.grant.mockResolvedValue({ ok: true, data: { amount: 25 } });
  render(<ToastProvider><RecognitionTokenDialog seasonId="s" tokenXp={25} colleagues={[{ memberId: 'm2', name: 'Beto' }]} /></ToastProvider>);
  await user.click(screen.getByRole('button', { name: /Conceder token/ }));
  await user.selectOptions(screen.getByLabelText('Colega'), 'm2');
  await user.type(screen.getByLabelText(/Motivo/), 'Ajudou o time todo');
  await user.click(screen.getByRole('button', { name: 'Conceder' }));
  expect(h.grant).toHaveBeenCalledWith({ seasonId: 's', targetMemberId: 'm2', reason: 'Ajudou o time todo' });
  expect(await screen.findByText('Token concedido: +25 XP para Beto')).toBeInTheDocument();
});
