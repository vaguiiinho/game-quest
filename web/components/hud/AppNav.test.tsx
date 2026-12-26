import { render, screen } from '@testing-library/react';
import { axeViolations } from '@/test/axe';
import { AppNav } from './AppNav';

const logout = async () => {};

describe('AppNav', () => {
  it('shows the organizer panel plus the demo badge and reset notice for DEMO', async () => {
    const { container } = render(<AppNav name="Conta Demo" role="DEMO" logoutAction={logout} />);
    expect(screen.queryByRole('link', { name: 'Temporadas' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Painel do organizador' })).toHaveAttribute('href', '/organizer/seasons');
    expect(screen.queryByRole('link', { name: /Usuários/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'Avatar' })).toHaveAttribute('href', '/avatar');
    expect(screen.getByRole('link', { name: 'Game Quest' })).toHaveAttribute('href', '/organizer/seasons');
    expect(screen.getByText('Conta demo')).toBeInTheDocument();
    expect(screen.getByText('Os dados desta conta são apagados todo dia às 03:00 (Brasília).')).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });
  it('keeps the regular navigation for other roles without the demo badge', () => {
    const { rerender } = render(<AppNav name="Ana" role="PARTICIPANT" logoutAction={logout} />);
    expect(screen.getByRole('link', { name: 'Temporadas' })).toHaveAttribute('href', '/seasons');
    expect(screen.queryByText('Conta demo')).toBeNull();
    rerender(<AppNav name="Adm" role="ADMIN" pending={2} logoutAction={logout} />);
    expect(screen.getByRole('link', { name: 'Painel do organizador' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Usuários, 2 pendentes' })).toBeInTheDocument();
  });
});
