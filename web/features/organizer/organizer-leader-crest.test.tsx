import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, vi } from 'vitest';
import { axeViolations } from '@/test/axe';

const requestCrest = vi.fn();
const assign = vi.fn();
const put = vi.fn();
vi.mock('@/lib/actions/organizer', () => ({
  requestCrestUploadAction: (...a: unknown[]) => requestCrest(...a),
  assignLeaderAction: (...a: unknown[]) => assign(...a),
}));
vi.mock('@/lib/upload', () => ({ putFile: (...a: unknown[]) => put(...a) }));

import { ClanLeaderChip, ClanLeaderWarning } from '@/components/ui-rpg/ClanLeaderWarning';
import { ClanLeaderPicker } from './ClanLeaderPicker';
import { CrestUploadField, validateCrestFile } from './CrestUploadField';

beforeEach(() => {
  requestCrest.mockReset(); assign.mockReset(); put.mockReset();
  URL.createObjectURL = vi.fn(() => 'blob:preview');
});

const file = (type: string, size = 100) => {
  const f = new File(['x'], 'brasao.png', { type });
  Object.defineProperty(f, 'size', { value: size });
  return f;
};

describe('CrestUploadField', () => {
  it('validates type and the 2 MB limit locally', () => {
    expect(validateCrestFile({ type: 'image/png', size: 10 })).toBeNull();
    expect(validateCrestFile({ type: 'image/gif', size: 10 })).toMatch(/PNG, JPG ou WebP/);
    expect(validateCrestFile({ type: 'image/png', size: 2 * 1024 * 1024 + 1 })).toMatch(/2 MB/);
  });

  it('rejects invalid files without calling the API', async () => {
    const onChange = vi.fn();
    render(<CrestUploadField seasonId="s" value={{}} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText(/Escolher brasão/), { target: { files: [file('image/gif')] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Tipo de brasão não permitido');
    expect(requestCrest).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('uploads, reports the key and busy state, and allows removing (null)', async () => {
    const user = userEvent.setup();
    requestCrest.mockResolvedValue({ ok: true, data: { uploadUrl: 'https://put', objectKey: 'seasons/s/crests/a.png', expiresAt: 'x' } });
    put.mockResolvedValue(undefined);
    const onChange = vi.fn();
    const busy = vi.fn();
    render(<CrestUploadField seasonId="s" value={{}} onChange={onChange} onBusyChange={busy} />);
    await act(async () => {
      fireEvent.change(screen.getByLabelText(/Escolher brasão/), { target: { files: [file('image/png')] } });
    });
    await waitFor(() => expect(onChange).toHaveBeenCalledWith({ key: 'seasons/s/crests/a.png', url: 'blob:preview' }));
    expect(requestCrest).toHaveBeenCalledWith({ seasonId: 's', contentType: 'image/png', size: 100 });
    expect(busy).toHaveBeenCalledWith(true);
    expect(busy).toHaveBeenLastCalledWith(false);
    expect(screen.getByText(/Brasão enviado/, { selector: 'p.text-emerald-300' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remover brasão' }));
    expect(onChange).toHaveBeenLastCalledWith({ key: null, url: null });
  });

  it('shows an error with retry when the PUT fails, and the server error inline', async () => {
    requestCrest.mockResolvedValue({ ok: true, data: { uploadUrl: 'u', objectKey: 'k', expiresAt: 'x' } });
    put.mockRejectedValueOnce(new Error('network'));
    render(<CrestUploadField seasonId="s" value={{}} onChange={vi.fn()} serverError="Não encontramos o brasão enviado." />);
    await act(async () => {
      fireEvent.change(screen.getByLabelText(/Escolher brasão/), { target: { files: [file('image/webp')] } });
    });
    expect(await screen.findByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
    expect(screen.getAllByRole('alert').map((a) => a.textContent).join(' ')).toMatch(/Não encontramos o brasão/);
  });

  it('has no axe violations', async () => {
    const { container } = render(<CrestUploadField seasonId="s" value={{}} onChange={vi.fn()} />);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('ClanLeaderPicker', () => {
  it('is disabled with guidance when the clan has no members', () => {
    render(<ClanLeaderPicker seasonId="s" clanId="c" members={[]} />);
    expect(screen.getByText('Inscreva membros primeiro.')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).toBeNull();
  });
  it('assigns the chosen member as leader', async () => {
    const user = userEvent.setup();
    assign.mockResolvedValue({ ok: true });
    render(<ClanLeaderPicker seasonId="s" clanId="c" members={[{ memberId: 'm1', name: 'Ana' }, { memberId: 'm2', name: 'Beto' }]} />);
    const btn = screen.getByRole('button', { name: 'Definir líder' });
    expect(btn).toBeDisabled();
    await user.selectOptions(screen.getByLabelText('Líder do clã'), 'm2');
    await user.click(btn);
    await waitFor(() => expect(assign).toHaveBeenCalledWith({ seasonId: 's', clanId: 'c', memberId: 'm2' }));
  });
  it('shows server errors', async () => {
    const user = userEvent.setup();
    assign.mockResolvedValue({ ok: false, code: 'USER_NOT_ACTIVE', message: 'A conta deste usuário não está ativa.' });
    render(<ClanLeaderPicker seasonId="s" clanId="c" members={[{ memberId: 'm1', name: 'Ana' }]} />);
    await user.selectOptions(screen.getByLabelText('Líder do clã'), 'm1');
    await user.click(screen.getByRole('button', { name: 'Definir líder' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('não está ativa');
  });
});

describe('ClanLeaderWarning / Chip', () => {
  const clans = [{ clanId: 'a', name: 'Fênix' }, { clanId: 'b', name: 'Lobo' }];
  it('DRAFT: amber copy "necessário para ativar" with link to the clans tab', () => {
    render(<ClanLeaderWarning clans={clans} seasonStatus="DRAFT" href="/organizer/seasons/1?tab=clans" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Defina o líder de: Fênix, Lobo — necessário para ativar.');
    expect(screen.getByRole('link', { name: 'Definir líder' })).toHaveAttribute('href', '/organizer/seasons/1?tab=clans');
  });
  it('ACTIVE: urgent copy about blocked clan missions; renders nothing without clans', () => {
    const { rerender, container } = render(<ClanLeaderWarning clans={[clans[0]!]} seasonStatus="ACTIVE" href="/x" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Clã Fênix sem líder: missões de clã bloqueadas.');
    rerender(<ClanLeaderWarning clans={[]} seasonStatus="ACTIVE" href="/x" />);
    expect(container).toBeEmptyDOMElement();
  });
  it('chip pluralizes and hides at zero', () => {
    const { rerender, container } = render(<ClanLeaderChip count={2} />);
    expect(screen.getByText('2 clãs sem líder')).toBeInTheDocument();
    rerender(<ClanLeaderChip count={1} />);
    expect(screen.getByText('1 clã sem líder')).toBeInTheDocument();
    rerender(<ClanLeaderChip count={0} />);
    expect(container).toBeEmptyDOMElement();
  });
});
