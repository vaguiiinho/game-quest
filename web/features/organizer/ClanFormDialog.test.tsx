import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, vi } from 'vitest';

const save = vi.fn();
vi.mock('@/lib/actions/organizer', () => ({ saveClanAction: (...a: unknown[]) => save(...a), requestCrestUploadAction: vi.fn() }));
vi.mock('@/components/ui-rpg/Toast', () => ({ useToast: () => vi.fn() }));

import { ClanFormDialog } from './ClanFormDialog';

beforeEach(() => {
  save.mockReset().mockResolvedValue({ ok: true });
  // jsdom não implementa <dialog>.
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
});

describe('ClanFormDialog', () => {
  it('offers the crest upload to regular organizers', async () => {
    const user = userEvent.setup();
    render(<ClanFormDialog seasonId="s" />);
    await user.click(screen.getByRole('button', { name: 'Novo clã' }));
    expect(screen.getByLabelText('Escolher brasão')).toBeInTheDocument();
  });

  it('hides the crest upload for DEMO and saves without touching the crest', async () => {
    const user = userEvent.setup();
    render(<ClanFormDialog seasonId="s" demo />);
    await user.click(screen.getByRole('button', { name: 'Novo clã' }));
    expect(screen.queryByText('Brasão')).toBeNull();
    expect(screen.queryByLabelText('Escolher brasão')).toBeNull();
    await user.type(screen.getByLabelText('Nome'), 'Fênix');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(save).toHaveBeenCalledWith({ seasonId: 's', clanId: undefined, name: 'Fênix', colorHex: '#6366F1' }));
  });
});
