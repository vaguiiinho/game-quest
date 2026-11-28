import type { ElementType, ReactNode } from 'react';

type Props = {
  children: ReactNode;
  /** Título ornamentado (fio dourado). Renderizado como `h2`. */
  title?: ReactNode;
  as?: ElementType;
  className?: string;
  'aria-label'?: string;
  /** `warn` troca a moldura por âmbar tracejado (ex.: clã sem líder). */
  tone?: 'default' | 'warn';
};

/** Painel "tinta escura" com cantos dourados — moldura comum das telas v1.1 (editor de avatar, HUD). */
export function GamePanel({ children, title, as, className = '', tone = 'default', ...rest }: Props) {
  const Tag = (as ?? 'section') as ElementType;
  return (
    <Tag
      {...rest}
      data-tone={tone}
      className={`panel-rpg ornament-corners p-4 ${tone === 'warn' ? '!border-dashed !border-amber-300' : ''} ${className}`}
    >
      {title ? <h2 className="panel-rpg-title mb-3 text-lg font-bold text-gold-300">{title}</h2> : null}
      {children}
    </Tag>
  );
}
