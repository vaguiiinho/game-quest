import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';

const updateAvatarAction = vi.fn();
vi.mock('@/lib/actions/gameplay', () => ({ updateAvatarAction: (...a: unknown[]) => updateAvatarAction(...a) }));

import { AvatarEditor } from './AvatarEditor';
import { CATALOG, DEFAULT_AVATAR } from './catalog';
import { axeViolations } from '@/test/axe';
import { rankAtLeast, type PlayerRank } from '@/lib/rank';

const catalogFor = (rank: PlayerRank) =>
  CATALOG.map((e) => ({ itemId: e.id, slot: e.slot, label: e.label, requiredRank: e.requiredRank, unlocked: rankAtLeast(rank, e.requiredRank) }));

describe('AvatarEditor', () => {
  beforeEach(() => updateAvatarAction.mockReset());

  it('locks outfits above the player rank (aria-disabled, with required rank text) and ignores clicks', async () => {
    const user = userEvent.setup();
    render(<AvatarEditor initial={DEFAULT_AVATAR} rank="NOVICE" userName="Ana" catalog={catalogFor('NOVICE')} />);
    const locked = screen.getByRole('radio', { name: /Túnica de viagem/ });
    expect(locked).toHaveAttribute('aria-disabled', 'true');
    expect(locked).toHaveTextContent('requer Explorador');
    await user.click(locked);
    expect(locked).toHaveAttribute('aria-checked', 'false');
    const open = screen.getByRole('radio', { name: /Túnica simples/ });
    expect(open).toHaveAttribute('aria-checked', 'true');
    expect(open).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('unlocks the item when the rank is high enough and saves the draft', async () => {
    const user = userEvent.setup();
    updateAvatarAction.mockResolvedValue({ ok: true });
    render(<AvatarEditor initial={DEFAULT_AVATAR} rank="EXPLORER" userName="Ana" catalog={catalogFor('EXPLORER')} />);
    await user.click(screen.getByRole('radio', { name: /Túnica de viagem/ }));
    expect(screen.getByRole('radio', { name: /Túnica de viagem/ })).toHaveAttribute('aria-checked', 'true');
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(updateAvatarAction).toHaveBeenCalledWith(expect.objectContaining({ outfit: 'outfit-explorer' }));
  });

  it('limits accessories to 3', async () => {
    const user = userEvent.setup();
    render(<AvatarEditor initial={DEFAULT_AVATAR} rank="LEGEND" userName="Ana" catalog={catalogFor('LEGEND')} />);
    for (const name of [/Bracelete/, /Bússola/, /Pergaminho/, /Sigilo alado/]) await user.click(screen.getByRole('checkbox', { name }));
    expect(screen.getByText('3 de 3 acessórios selecionados')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Sigilo alado/ })).toHaveAttribute('aria-checked', 'false');
  });

  it('shows the server error and reverts the draft on ITEM_LOCKED', async () => {
    const user = userEvent.setup();
    updateAvatarAction.mockResolvedValue({ ok: false, code: 'ITEM_LOCKED', message: 'Item bloqueado: patente insuficiente.' });
    render(<AvatarEditor initial={DEFAULT_AVATAR} rank="EXPLORER" userName="Ana" catalog={catalogFor('EXPLORER')} />);
    await user.click(screen.getByRole('radio', { name: /Túnica de viagem/ }));
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Item bloqueado');
    expect(screen.getByRole('radio', { name: /Túnica simples/ })).toHaveAttribute('aria-checked', 'true');
  });

  it('exposes the new slots, locks them by rank and allows "none" for optional ones', async () => {
    const user = userEvent.setup();
    updateAvatarAction.mockResolvedValue({ ok: true });
    render(<AvatarEditor initial={DEFAULT_AVATAR} rank="EXPLORER" userName="Ana" catalog={catalogFor('EXPLORER')} />);
    expect(screen.getByRole('radio', { name: /Olhar de campeão/ })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('radio', { name: /Elmo/ })).toHaveAttribute('aria-disabled', 'true');
    await user.click(screen.getByRole('radio', { name: /Capa de viagem/ }));
    expect(screen.getByRole('radio', { name: /Capa de viagem/ })).toHaveAttribute('aria-checked', 'true');
    await user.click(screen.getByRole('radio', { name: /Capuz/ }));
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(updateAvatarAction).toHaveBeenCalledWith(expect.objectContaining({ cape: 'cape-traveler', headwear: 'hw-hood', face: 'face-01' }));
  });

  it('renders a V1 (6 field) config without errors and shows the informative team color', () => {
    const old = { body: 'body-02', hair: 'hair-02', hairColor: '#4A2C17', outfit: 'outfit-novice', accessories: [], frame: 'frame-iron' };
    render(<AvatarEditor initial={old} rank="NOVICE" userName="Ana" clanColor="#FF0000" clanName="Fênix" catalog={catalogFor('NOVICE')} />);
    expect(screen.getByRole('radio', { name: /Sereno/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('img', { name: 'Cor da equipe: Fênix' })).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(<AvatarEditor initial={DEFAULT_AVATAR} rank="NOVICE" userName="Ana" catalog={catalogFor('NOVICE')} />);
    expect(await axeViolations(container)).toEqual([]);
  });
});
