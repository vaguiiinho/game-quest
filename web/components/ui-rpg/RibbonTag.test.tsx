import { render, screen } from '@testing-library/react';
import { RibbonTag, SeasonRibbon } from './RibbonTag';
import { GamePanel } from './GamePanel';

describe('ui-rpg primitives', () => {
  it('SeasonRibbon shows a text label per status', () => {
    const { rerender } = render(<SeasonRibbon status="DRAFT" />);
    expect(screen.getByText('Rascunho')).toHaveAttribute('data-tone', 'slate');
    rerender(<SeasonRibbon status="ACTIVE" />);
    expect(screen.getByText('Ativa')).toHaveAttribute('data-tone', 'emerald');
    rerender(<SeasonRibbon status="CLOSED" />);
    expect(screen.getByText('Encerrada')).toHaveAttribute('data-tone', 'rose');
  });
  it('RibbonTag renders children', () => {
    render(<RibbonTag tone="gold">Global</RibbonTag>);
    expect(screen.getByText('Global')).toBeInTheDocument();
  });
  it('GamePanel renders title heading and warn tone', () => {
    render(<GamePanel title="Dados" tone="warn" aria-label="x">conteúdo</GamePanel>);
    expect(screen.getByRole('heading', { name: 'Dados' })).toBeInTheDocument();
    expect(screen.getByLabelText('x')).toHaveAttribute('data-tone', 'warn');
  });
});
