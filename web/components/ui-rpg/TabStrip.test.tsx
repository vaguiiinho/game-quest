import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { TabStrip } from './TabStrip';

const items = [
  { key: 'a', label: 'Temporada', href: '/a' },
  { key: 'b', label: 'Missões', href: '/b' },
];

describe('TabStrip', () => {
  it('marks only the active tab with aria-current and renders one indicator', () => {
    render(<TabStrip items={items} current="b" label="Seções" />);
    expect(screen.getByRole('navigation', { name: 'Seções' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Missões' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Temporada' })).not.toHaveAttribute('aria-current');
    expect(screen.getAllByTestId('tab-indicator')).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Missões' })).toContainElement(screen.getByTestId('tab-indicator'));
  });

  it('renders the indicator without entrance transform under prefers-reduced-motion', () => {
    const original = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((q: string) => ({
      matches: q.includes('reduce'), media: q, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn(), onchange: null, dispatchEvent: vi.fn(),
    })) as unknown as typeof window.matchMedia;
    try {
      render(<TabStrip items={items} current="a" label="Seções" />);
      const el = screen.getByTestId('tab-indicator');
      expect(el.style.transform).not.toContain('scaleX(0.4)');
      expect(el.style.opacity).not.toBe('0');
    } finally {
      window.matchMedia = original;
    }
  });
});
