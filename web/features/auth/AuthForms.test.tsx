import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { axeViolations } from '@/test/axe';

const state = vi.hoisted(() => ({ value: null as unknown }));
vi.mock('react', async (orig) => ({ ...(await orig<typeof import('react')>()), useActionState: () => [state.value, vi.fn()] }));
vi.mock('@/lib/actions/auth', () => ({ loginAction: vi.fn(), registerAction: vi.fn() }));

import { AuthNotice } from './AuthNotice';
import { LoginForm, RegisterForm } from './AuthForms';

describe('AuthNotice', () => {
  it('uses role=alert only for deactivated accounts', () => {
    const { rerender } = render(<AuthNotice tone="deactivated" title="Conta desativada" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Conta desativada');
    rerender(<AuthNotice tone="pending" title="Conta aguardando aprovação" />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    rerender(<AuthNotice tone="success" title="Cadastro enviado!" />);
    expect(screen.getByRole('status')).toBeInTheDocument();
  });
  it('has no axe violations', async () => {
    const { container } = render(<AuthNotice tone="info" title="Aviso">texto</AuthNotice>);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('LoginForm', () => {
  it('shows the amber pending notice', () => {
    state.value = { ok: false, code: 'ACCOUNT_PENDING_APPROVAL', message: 'x' };
    render(<LoginForm />);
    expect(screen.getByRole('status')).toHaveTextContent('Conta aguardando aprovação');
    expect(screen.getByRole('status')).toHaveTextContent('Um administrador precisa liberar seu acesso');
  });
  it('shows the rose deactivated notice', () => {
    state.value = { ok: false, code: 'ACCOUNT_DEACTIVATED', message: 'Conta desativada. Fale com o administrador.' };
    render(<LoginForm />);
    expect(screen.getByRole('alert')).toHaveTextContent('Conta desativada. Fale com o administrador.');
  });
  it('shows the generic invalid-credentials alert without revealing status', () => {
    state.value = { ok: false, code: 'INVALID_CREDENTIALS', message: 'E-mail ou senha inválidos.' };
    render(<LoginForm />);
    expect(screen.getByRole('alert')).toHaveTextContent('E-mail ou senha inválidos.');
  });
  it('shows the inactive-session banner for ?reason=inactive', () => {
    state.value = null;
    render(<LoginForm inactive />);
    expect(screen.getByRole('status')).toHaveTextContent('Sua sessão foi encerrada: conta inativa.');
  });
});

describe('RegisterForm', () => {
  it('replaces the form with the success panel (no auto-login)', () => {
    state.value = { ok: true };
    render(<RegisterForm />);
    expect(screen.getByText('Cadastro enviado!')).toBeInTheDocument();
    expect(screen.getByText(/aguarda aprovação de um administrador/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir para o login' })).toHaveAttribute('href', '/login');
    expect(screen.queryByLabelText('Senha')).toBeNull();
  });
});
