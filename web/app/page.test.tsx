import { render, screen } from '@testing-library/react';
import HomePage from './page';

describe('HomePage', () => {
  it('renders the product title', () => {
    render(<HomePage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Game Quest' })).toBeInTheDocument();
  });
});
