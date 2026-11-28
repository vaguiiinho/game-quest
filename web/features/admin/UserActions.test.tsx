import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, vi } from 'vitest';
import { axeViolations } from '@/test/axe';

const approve = vi.fn();
const deactivate = vi.fn();
const role = vi.fn();
vi.mock('@/lib/actions/admin', () => ({
  approveUserAction: (...a: unknown[]) => approve(...a),
  deactivateUserAction: (...a: unknown[]) => deactivate(...a),
  changeUserRoleAction: (...a: unknown[]) => role(...a),
}));

import { UserActions } from './UserActions';

const base = { userId: 'u1', name: 'Maria', isSelf: false } as const;
beforeEach(() => { approve.mockReset(); deactivate.mockReset(); role.mockReset(); });

describe('UserActions', () => {
  it('pending: approve and deactivate', () => {
    render(<UserActions {...base} role="PARTICIPANT" status="PENDING_APPROVAL" />);
    expect(screen.getByRole('button', { name: 'Aprovar Maria' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Desativar Maria' })).toBeInTheDocument();
    expect(screen.queryByText(/Promover/)).toBeNull();
  });
  it('active participant: promote + deactivate; active organizer: demote', () => {
    const { rerender } = render(<UserActions {...base} role="PARTICIPANT" status="ACTIVE" />);
    expect(screen.getByRole('button', { name: /Promover a organizador/ })).toBeInTheDocument();
    expect(screen.queryByText('Aprovar')).toBeNull();
    rerender(<UserActions {...base} role="ORGANIZER" status="ACTIVE" />);
    expect(screen.getByRole('button', { name: /Rebaixar a participante/ })).toBeInTheDocument();
  });
  it('deactivated: only reactivate', () => {
    render(<UserActions {...base} role="PARTICIPANT" status="DEACTIVATED" />);
    expect(screen.getByRole('button', { name: 'Reativar Maria' })).toBeInTheDocument();
    expect(screen.queryByText('Desativar')).toBeNull();
  });
  it('hides actions for ADMIN rows and for the own row', () => {
    const { rerender } = render(<UserActions {...base} role="ADMIN" status="ACTIVE" />);
    expect(screen.getByText('Sem ações')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<UserActions {...base} role="ORGANIZER" status="ACTIVE" isSelf />);
    expect(screen.getByText('Você')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
  it('approves directly and notifies the row to leave the tab', async () => {
    const user = userEvent.setup();
    approve.mockResolvedValue({ ok: true });
    const left = vi.fn();
    const changed = vi.fn();
    render(<UserActions {...base} role="PARTICIPANT" status="PENDING_APPROVAL" onLeftTab={left} onChanged={changed} />);
    await user.click(screen.getByRole('button', { name: 'Aprovar Maria' }));
    await waitFor(() => expect(left).toHaveBeenCalledWith('u1'));
    expect(approve).toHaveBeenCalledWith({ userId: 'u1' });
    expect(changed).toHaveBeenCalled();
  });
  it('asks for confirmation before deactivating', async () => {
    const user = userEvent.setup();
    deactivate.mockResolvedValue({ ok: true });
    render(<UserActions {...base} role="PARTICIPANT" status="ACTIVE" />);
    await user.click(screen.getByRole('button', { name: 'Desativar Maria' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('perderá o acesso imediatamente');
    expect(deactivate).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Desativar' }));
    await waitFor(() => expect(deactivate).toHaveBeenCalledWith({ userId: 'u1' }));
  });
  it('promotes through the role action and shows domain errors inline', async () => {
    const user = userEvent.setup();
    role.mockResolvedValue({ ok: false, code: 'USER_HAS_OPEN_MEMBERSHIPS', message: 'Este participante está inscrito em temporadas em rascunho ou ativas.' });
    render(<UserActions {...base} role="PARTICIPANT" status="ACTIVE" />);
    await user.click(screen.getByRole('button', { name: /Promover a organizador/ }));
    await user.click(screen.getByRole('button', { name: 'Promover' }));
    expect(role).toHaveBeenCalledWith({ userId: 'u1', role: 'ORGANIZER' });
    expect(await screen.findByRole('alert')).toHaveTextContent('inscrito em temporadas');
  });
  it('has no axe violations', async () => {
    const { container } = render(<UserActions {...base} role="PARTICIPANT" status="PENDING_APPROVAL" />);
    expect(await axeViolations(container)).toEqual([]);
  });
});
