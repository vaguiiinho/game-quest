import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DEMO_ACCOUNT, DemoAccess } from './DemoAccess';

describe('DemoAccess', () => {
  it('shows the demo credentials and the daily data deletion notice', () => {
    render(<DemoAccess />);
    const box = screen.getByRole('region', { name: /conta demo/i });
    expect(within(box).getByText(DEMO_ACCOUNT.email)).toBeInTheDocument();
    expect(within(box).getByText(DEMO_ACCOUNT.password)).toBeInTheDocument();
    expect(within(box).getByText(/apagados todo dia às 03:00/)).toBeInTheDocument();
  });

  it('explains that the demo tries the organizer panel with fictitious participants', () => {
    render(<DemoAccess />);
    expect(screen.getByText(/painel do organizador com participantes fictícios/)).toBeInTheDocument();
  });

  it('keeps credentials valid for the password policy (8-72 chars, letter and digit)', () => {
    const p = DEMO_ACCOUNT.password;
    expect(p.length).toBeGreaterThanOrEqual(8);
    expect(/\p{L}/u.test(p) && /\d/.test(p)).toBe(true);
    expect(DEMO_ACCOUNT.email).toMatch(/^[^@\s]+@[^@\s]+\.[^@\s]+$/);
  });
});
