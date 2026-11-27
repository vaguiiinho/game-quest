import { render, screen } from '@testing-library/react';
import { Countdown, describeRemaining } from './Countdown';

describe('Countdown', () => {
  it('describes remaining time textually', () => {
    expect(describeRemaining(-1)).toBe('encerrada');
    expect(describeRemaining(3 * 86400000 + 2 * 3600000)).toBe('faltam 3 dias e 2 h');
    expect(describeRemaining(5 * 60000)).toBe('faltam 5 min');
  });
  it('renders a <time> element with the target', () => {
    const target = new Date(Date.now() + 86400000).toISOString();
    const { container } = render(<Countdown target={target} />);
    expect(container.querySelector('time')).toHaveAttribute('datetime', target);
    expect(screen.getByText(/Fim da temporada/)).toBeInTheDocument();
  });
});
