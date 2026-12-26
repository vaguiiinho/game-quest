import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SocketContext, type SeasonSocket } from '@/features/hud/SocketProvider';
import type { Leaderboard } from '@/lib/api/types';
import { axeViolations } from '@/test/axe';
import { LAYOUTS, islandsOf } from './layout';
import { LiveClanMap } from './LiveClanMap';
import { Terrain } from './Terrain';

const clan = (i: number, totalXp: number, position: number): Leaderboard['clans'][number] => ({
  clanId: `c${i}`, name: `Clã ${i}`, colorHex: '#3B82F6', crestUrl: null, memberCount: 2, totalXp, position,
});
const board = (clans: Leaderboard['clans']): Leaderboard => ({ clans, members: [] });
const two = board([clan(1, 1000, 1), clan(2, 780, 2)]);

function setup(initial = two) {
  const handlers = new Map<string, (p: unknown) => void>();
  const socket: SeasonSocket = { on: (e, h) => handlers.set(e, h), off: (e) => handlers.delete(e) };
  const terrains = islandsOf(initial.clans).map((c, i) => ({
    wide: <Terrain layout={LAYOUTS.wide} count={c.length} uid={`t${i}`} />,
    tall: <Terrain layout={LAYOUTS.tall} count={c.length} uid={`t${i}`} />,
  }));
  const ui = (data: Leaderboard) => (
    <SocketContext value={{ socket, connected: true }}>
      <LiveClanMap seasonId="s1" initial={data} myClanId="c2" leaders={{ c1: 'Ana', c2: null }} terrains={terrains} />
    </SocketContext>
  );
  const view = render(ui(initial));
  return {
    ...view,
    refresh: (data: Leaderboard) => view.rerender(ui(data)),
    update: (clans: { clanId: string; totalXp: number }[]) => act(() => handlers.get('leaderboard:updated')?.({ seasonId: 's1', clans, members: [] })),
  };
}
const wide = () => within(screen.getAllByTestId('island-wide')[0]!);
const levelOf = (id: string) => wide().getByTestId(`castle-${id}`).querySelector('[data-castle-level]')!.getAttribute('data-castle-level');

describe('LiveClanMap', () => {
  it('começa no meu clã e mostra o que falta para o próximo nível', () => {
    setup();
    const detail = screen.getByRole('region', { name: 'Clã selecionado' });
    expect(within(detail).getByRole('heading')).toHaveTextContent('Clã 2');
    expect(detail).toHaveTextContent('Sem líder');
    expect(detail).toHaveTextContent('Faltam 20 XP do clã para virar Forte.');
  });

  it('seleciona pelo teclado no mapa e pela lista', async () => {
    const user = userEvent.setup();
    setup();
    const castle = wide().getByRole('button', { name: 'Clã 1: Forte, 1.000 XP, 1º lugar' });
    act(() => (castle as unknown as SVGElement).focus());
    await user.keyboard('{Enter}');
    expect(castle).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('region', { name: 'Clã selecionado' })).toHaveTextContent('Ana');
    await user.click(within(screen.getByRole('list')).getByRole('button', { name: /Clã 2/ }));
    expect(castle).toHaveAttribute('aria-pressed', 'false');
  });

  it('evento que cruza o limite troca o castelo e anuncia uma única vez', () => {
    const view = setup();
    expect(levelOf('c2')).toBe('1');
    view.update([{ clanId: 'c2', totalXp: 800 }]);
    expect(levelOf('c2')).toBe('2');
    expect(screen.getByRole('status')).toHaveTextContent(/^Clã 2 subiu para Forte!$/);
    // a recarga com os mesmos números não anuncia de novo nem troca a mensagem
    view.refresh(board([clan(1, 5000, 1), clan(2, 810, 2)]));
    expect(screen.getByRole('status')).toHaveTextContent(/^Clã 1 subiu para Cidadela!$/);
  });

  it('queda de nível só redesenha, sem anúncio', () => {
    const view = setup();
    view.update([{ clanId: 'c1', totalXp: 100 }]);
    expect(levelOf('c1')).toBe('0');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('mudança no ranking move a coroa, não os castelos', () => {
    const view = setup();
    const place = () => wide().getByTestId('castle-c2').getAttribute('transform');
    const crowned = (id: string) => wide().getByTestId(`plate-${id}`).querySelector('[data-part="crown"]') !== null;
    const before = place();
    expect([crowned('c1'), crowned('c2')]).toEqual([true, false]);
    view.update([{ clanId: 'c2', totalXp: 1001 }]);
    expect([crowned('c1'), crowned('c2')]).toEqual([false, true]);
    expect(place()).toBe(before);
  });

  it('do 9º clã em diante abre outra ilha', () => {
    setup(board(Array.from({ length: 9 }, (_, i) => clan(i + 1, 900 - i, i + 1))));
    const islands = screen.getAllByTestId('island-wide');
    expect(islands.map((el) => within(el).getAllByRole('button').length)).toEqual([8, 1]);
  });

  it('não tem violações de acessibilidade', async () => {
    const { container } = setup();
    expect(await axeViolations(container)).toEqual([]);
  });
});
