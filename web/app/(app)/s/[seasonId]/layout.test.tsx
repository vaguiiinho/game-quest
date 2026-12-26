import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { getMe } from '@/lib/api/reads';
import SeasonLayout from './layout';

vi.mock('@/lib/api/reads', () => ({ getMe: vi.fn() }));
vi.mock('@/features/hud/SocketProvider', () => ({
  SocketProvider: ({ children }: { children: React.ReactNode }) => <div data-testid="socket">{children}</div>,
}));

const renderAs = async (role: string) => {
  vi.mocked(getMe).mockResolvedValue({ role } as never);
  render(await SeasonLayout({ children: <p>conteúdo</p>, params: Promise.resolve({ seasonId: 's1' }) }));
};

describe('SeasonLayout', () => {
  it('never mounts the socket provider for DEMO', async () => {
    await renderAs('DEMO');
    expect(screen.getByText('conteúdo')).toBeInTheDocument();
    expect(screen.queryByTestId('socket')).toBeNull();
  });
  it('keeps the socket provider for other roles', async () => {
    await renderAs('PARTICIPANT');
    expect(screen.getByTestId('socket')).toHaveTextContent('conteúdo');
  });
});
