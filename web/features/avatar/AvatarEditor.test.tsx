import { render, screen, within } from '@testing-library/react';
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

const setup = (rank: PlayerRank = 'NOVICE', extra: Partial<React.ComponentProps<typeof AvatarEditor>> = {}) => {
  const user = userEvent.setup();
  const view = render(<AvatarEditor initial={DEFAULT_AVATAR} rank={rank} userName="Ana" catalog={catalogFor(rank)} {...extra} />);
  const openTab = (name: RegExp) => user.click(screen.getByRole('tab', { name }));
  return { user, openTab, ...view };
};
const portrait = () => screen.getAllByRole('img').find((n) => n.getAttribute('data-variant') === 'card')!;

describe('AvatarEditor', () => {
  beforeEach(() => updateAvatarAction.mockReset());

  it('locks outfits above the player rank (aria-disabled, with required rank text) and ignores clicks', async () => {
    const { user, openTab } = setup('NOVICE');
    await openTab(/^Traje/);
    const locked = screen.getByRole('radio', { name: /Túnica de viagem/ });
    expect(locked).toHaveAttribute('aria-disabled', 'true');
    expect(locked).toHaveTextContent('requer Explorador');
    await user.click(locked);
    expect(locked).toHaveAttribute('aria-checked', 'false');
    const open = screen.getByRole('radio', { name: /Túnica simples/ });
    expect(open).toHaveAttribute('aria-checked', 'true');
    expect(open).not.toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('Requer Explorador');
  });

  it('unlocks the item when the rank is high enough and saves the draft', async () => {
    updateAvatarAction.mockResolvedValue({ ok: true });
    const { user, openTab } = setup('EXPLORER');
    await openTab(/^Traje/);
    await user.click(screen.getByRole('radio', { name: /Túnica de viagem/ }));
    expect(screen.getByRole('radio', { name: /Túnica de viagem/ })).toHaveAttribute('aria-checked', 'true');
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(updateAvatarAction).toHaveBeenCalledWith(expect.objectContaining({ outfit: 'outfit-explorer', eyeColor: '#5B3A1A', clothColor: 'clan' }));
  });

  it('limits accessories to 3 and says so', async () => {
    const { user, openTab } = setup('LEGEND');
    await openTab(/^Acessórios/);
    for (const name of [/Bracelete/, /Bússola/, /Pergaminho/, /Sigilo alado/]) await user.click(screen.getByRole('checkbox', { name }));
    expect(screen.getByText('3 de 3 acessórios selecionados')).toBeInTheDocument();
    expect(screen.getByText(/Máximo de 3/)).toBeInTheDocument();
    const fourth = screen.getByRole('checkbox', { name: /Sigilo alado/ });
    expect(fourth).toHaveAttribute('aria-checked', 'false');
    expect(fourth).toHaveAttribute('aria-disabled', 'true');
  });

  it('shows the server error, reverts the draft and focuses the alert on ITEM_LOCKED', async () => {
    updateAvatarAction.mockResolvedValue({ ok: false, code: 'ITEM_LOCKED', message: 'Item bloqueado: patente insuficiente.' });
    const { user, openTab } = setup('EXPLORER');
    await openTab(/^Traje/);
    await user.click(screen.getByRole('radio', { name: /Túnica de viagem/ }));
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Item bloqueado');
    expect(alert.parentElement).toHaveFocus();
    expect(screen.getByRole('radio', { name: /Túnica simples/ })).toHaveAttribute('aria-checked', 'true');
  });

  it('shows the INVALID_COLOR message and reverts the color', async () => {
    updateAvatarAction.mockResolvedValue({ ok: false, code: 'INVALID_COLOR' });
    const { user, openTab } = setup('NOVICE');
    await openTab(/^Cabelo/);
    await user.click(screen.getByRole('radio', { name: 'Azul' }));
    expect(screen.getByRole('radio', { name: 'Azul' })).toHaveAttribute('aria-checked', 'true');
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Essa cor não é válida. Escolha outra.');
    expect(screen.getByRole('radio', { name: 'Castanho escuro' })).toHaveAttribute('aria-checked', 'true');
  });

  it('exposes the slots, locks them by rank and allows "none" for optional ones', async () => {
    updateAvatarAction.mockResolvedValue({ ok: true });
    const { user, openTab } = setup('EXPLORER');
    expect(screen.getByRole('radio', { name: /Olhar de campeão/ })).toHaveAttribute('aria-disabled', 'true');
    await openTab(/^Chapéus/);
    expect(screen.getByRole('radio', { name: /Elmo(?! de| alado)/ })).toHaveAttribute('aria-disabled', 'true');
    await user.click(screen.getByRole('radio', { name: /Capa de viagem/ }));
    expect(screen.getByRole('radio', { name: /Capa de viagem/ })).toHaveAttribute('aria-checked', 'true');
    await user.click(screen.getByRole('radio', { name: /Capuz(?! de| rúnico)/ }));
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(updateAvatarAction).toHaveBeenCalledWith(expect.objectContaining({ cape: 'cape-traveler', headwear: 'hw-hood', face: 'face-01' }));
  });

  it('renders a V1 (6 field) config without errors and replaces the team info block by the clan swatch', async () => {
    const old = { body: 'body-02', hair: 'hair-02', hairColor: '#4A2C17', outfit: 'outfit-novice', accessories: [], frame: 'frame-iron' };
    const user = userEvent.setup();
    render(<AvatarEditor initial={old} rank="NOVICE" userName="Ana" clanColor="#FF0000" clanName="Fênix" catalog={catalogFor('NOVICE')} />);
    expect(screen.getByRole('radio', { name: /Sereno/ })).toHaveAttribute('aria-checked', 'true');
    await user.click(screen.getByRole('tab', { name: /^Traje/ }));
    expect(screen.getByRole('radio', { name: 'Cor do clã: Fênix' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByText('Cores da equipe')).toBeNull();
  });

  describe('tabs', () => {
    it('lists the 6 groups with an "N de M liberados" counter that follows the rank', () => {
      setup('NOVICE');
      const tabs = screen.getAllByRole('tab');
      expect(tabs.map((t) => t.getAttribute('data-tab'))).toEqual(['face', 'hair', 'outfit', 'gear', 'accessory', 'frame']);
      const total = CATALOG.filter((e) => ['body', 'face', 'eyeColor', 'marking'].includes(e.slot));
      const open = total.filter((e) => e.requiredRank === 'NOVICE').length;
      expect(screen.getByRole('tab', { name: `Rosto: ${open} de ${total.length} liberados` })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: /^Moldura: 1 de 5 liberados/ })).toBeInTheDocument();
    });

    it('counts all as unlocked for LEGEND and shows the sub-group counter', async () => {
      setup('LEGEND');
      const n = CATALOG.filter((e) => e.slot === 'face').length;
      expect(screen.getByText(`Rosto: ${n} de ${n} liberados`)).toBeInTheDocument();
    });

    it('uses roving tabindex and arrows/Home/End move focus between tabs; Enter activates', async () => {
      const { user } = setup('NOVICE');
      const tabs = screen.getAllByRole('tab');
      expect(tabs.map((t) => t.tabIndex)).toEqual([0, -1, -1, -1, -1, -1]);
      tabs[0]!.focus();
      await user.keyboard('{ArrowRight}');
      expect(tabs[1]).toHaveFocus();
      await user.keyboard('{End}');
      expect(tabs[5]).toHaveFocus();
      await user.keyboard('{ArrowRight}');
      expect(tabs[0]).toHaveFocus();
      await user.keyboard('{ArrowLeft}{Enter}');
      expect(tabs[5]).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'tab-frame');
    });

    it('orders items by rank then contract order and marks the next rank for locked items', async () => {
      const { openTab } = setup('NOVICE');
      await openTab(/^Chapéus/);
      const group = screen.getByRole('radiogroup', { name: 'Chapéus' });
      const names = within(group).getAllByRole('radio').map((r) => r.textContent ?? '');
      const iNovice = names.findIndex((n) => /Faixa de couro/.test(n));
      const iLegend = names.findIndex((n) => /Elmo alado/.test(n));
      expect(iNovice).toBeGreaterThan(0);
      expect(iLegend).toBeGreaterThan(iNovice);
      expect(within(group).getByText('Estrategista')).toBeInTheDocument();
    });
  });

  describe('locked preview', () => {
    it('shows the preview on hover without touching the draft or enabling Save', async () => {
      const { user, openTab } = setup('NOVICE');
      await openTab(/^Chapéus/);
      const before = portrait().getAttribute('aria-label');
      const locked = screen.getByRole('radio', { name: /Elmo alado/ });
      await user.hover(locked);
      expect(screen.getByText('Prévia: requer Lenda')).toBeInTheDocument();
      expect(portrait().getAttribute('aria-label')).toContain('elmo alado');
      expect(screen.getByRole('radio', { name: /Elmo alado/ })).toHaveAttribute('aria-checked', 'false');
      expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Desfazer' })).toBeDisabled();
      expect(await screen.findByTestId('avatar-live')).toHaveTextContent('Prévia: Elmo alado, requer Lenda. Seu rascunho não mudou.');
      await user.unhover(locked);
      expect(screen.queryByText('Prévia: requer Lenda')).toBeNull();
      expect(portrait().getAttribute('aria-label')).toBe(before);
    });

    it('previews on keyboard focus and ends on blur or Escape', async () => {
      const { user, openTab } = setup('NOVICE');
      await openTab(/^Chapéus/);
      screen.getByRole('radio', { name: /Elmo alado/ }).focus();
      expect(await screen.findByText('Prévia: requer Lenda')).toBeInTheDocument();
      await user.keyboard('{Escape}');
      expect(screen.queryByText('Prévia: requer Lenda')).toBeNull();
      screen.getByRole('radio', { name: /Elmo alado/ }).blur();
      expect(screen.queryByText('Prévia: requer Lenda')).toBeNull();
    });

    it('lets the arrow keys reach locked items so the preview works by keyboard', async () => {
      const { user, openTab } = setup('NOVICE');
      await openTab(/^Chapéus/);
      const group = screen.getByRole('radiogroup', { name: 'Chapéus' });
      const radios = within(group).getAllByRole('radio');
      radios[0]!.focus();
      await user.keyboard('{End}');
      expect(radios[radios.length - 1]).toHaveFocus();
      expect(radios[radios.length - 1]).toHaveAttribute('aria-disabled', 'true');
    });

    it('previews a locked rare color on the portrait and keeps the draft', async () => {
      const { user, openTab } = setup('NOVICE');
      await openTab(/^Cabelo/);
      await user.hover(screen.getByRole('radio', { name: 'Arcano' }));
      expect(screen.getByText('Prévia: requer Lenda')).toBeInTheDocument();
      expect(portrait().querySelector('[data-hair-sweep]')).not.toBeNull();
      expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeDisabled();
      await user.unhover(screen.getByRole('radio', { name: 'Arcano' }));
      expect(portrait().querySelector('[data-hair-sweep]')).toBeNull();
    });
  });

  describe('color swatches', () => {
    it('renders radiogroups named by their heading, with presets before the rare ones', async () => {
      const { openTab } = setup('EXPLORER');
      await openTab(/^Rosto/);
      const eyes = screen.getByRole('radiogroup', { name: 'Cor dos olhos' });
      const names = within(eyes).getAllByRole('radio').map((r) => r.getAttribute('aria-label'));
      expect(names).toEqual(['Escuro', 'Castanho', 'Azul', 'Verde', 'Cinza', 'Âmbar', 'Rubi', 'Brilho arcano']);
      expect(within(eyes).getByRole('radio', { name: 'Castanho' })).toHaveAttribute('aria-checked', 'true');
      expect(within(eyes).getByRole('radio', { name: 'Âmbar' })).not.toHaveAttribute('aria-disabled');
    });

    it('marks locked rare swatches aria-disabled with a lock, rank text and tooltip', async () => {
      const { user, openTab } = setup('EXPLORER');
      await openTab(/^Rosto/);
      const ruby = screen.getByRole('radio', { name: 'Rubi' });
      expect(ruby).toHaveAttribute('aria-disabled', 'true');
      expect(ruby.querySelector('svg')).not.toBeNull();
      expect(ruby).toHaveAccessibleDescription('Bloqueado: requer Campeão');
      await user.click(ruby);
      expect(ruby).toHaveAttribute('aria-checked', 'false');
      expect(await screen.findByRole('tooltip')).toHaveTextContent('Requer Campeão');
      await user.keyboard('{Escape}');
      expect(screen.queryByRole('tooltip')).toBeNull();
    });

    it('selects eye, cloth and hair colors (presets, rare and hex) and saves them', async () => {
      updateAvatarAction.mockResolvedValue({ ok: true });
      const { user, openTab } = setup('EXPLORER');
      await openTab(/^Rosto/);
      await user.click(screen.getByRole('radio', { name: 'Âmbar' }));
      await openTab(/^Traje/);
      await user.click(screen.getByRole('radio', { name: 'Vinho' }));
      await openTab(/^Cabelo/);
      const hex = screen.getByLabelText('Hex do cabelo');
      await user.clear(hex);
      await user.type(hex, '#aabbcc');
      await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));
      expect(updateAvatarAction).toHaveBeenCalledWith(expect.objectContaining({ eyeColor: 'ec-amber', clothColor: '#7F1D1D', hairColor: '#AABBCC' }));
    });

    it('flags an invalid hex and does not change the draft', async () => {
      const { user, openTab } = setup('NOVICE');
      await openTab(/^Cabelo/);
      const input = screen.getByLabelText('Hex do cabelo');
      await user.clear(input);
      await user.type(input, '#12345');
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeDisabled();
    });

    it('moves focus with arrows across presets and rares (roving tabindex)', async () => {
      const { user, openTab } = setup('NOVICE');
      await openTab(/^Traje/);
      const group = screen.getByRole('radiogroup', { name: 'Cor do tecido' });
      const radios = within(group).getAllByRole('radio');
      expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1, -1, -1, -1, -1, -1, -1, -1]);
      radios[0]!.focus();
      await user.keyboard('{End}');
      expect(radios[radios.length - 1]).toHaveFocus();
      await user.keyboard('{ArrowRight}');
      expect(radios[0]).toHaveFocus();
    });

    it('shows a hint instead of swatches when no rare color is unlocked', async () => {
      const { openTab } = setup('NOVICE');
      await openTab(/^Traje/);
      expect(screen.getByText('Raras: desbloqueie com a patente Estrategista')).toBeInTheDocument();
    });
  });

  it('shows the warning when the API catalog is empty and falls back to the local one', () => {
    render(<AvatarEditor initial={DEFAULT_AVATAR} rank="NOVICE" userName="Ana" catalog={[]} />);
    expect(screen.getByRole('status')).toHaveTextContent('Não foi possível carregar os itens novos.');
    expect(screen.getByRole('radio', { name: /Sereno/ })).toBeInTheDocument();
  });

  it('draws the leader crown inside the portrait card', () => {
    setup('NOVICE', { isLeader: true });
    expect(portrait().querySelector('[data-layer="crown"]')).not.toBeNull();
  });

  it('has no axe violations (default tab, color tab and a locked swatch focused)', async () => {
    const { container, openTab } = setup('NOVICE');
    expect(await axeViolations(container)).toEqual([]);
    await openTab(/^Cabelo/);
    screen.getByRole('radio', { name: 'Ouro' }).focus();
    expect(await screen.findByRole('tooltip')).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
    await openTab(/^Chapéus/);
    screen.getByRole('radio', { name: /Elmo alado/ }).focus();
    expect(await axeViolations(container)).toEqual([]);
   }, 30_000); // axe 3x sobre o SVG grande passa de 5s no CI
});
