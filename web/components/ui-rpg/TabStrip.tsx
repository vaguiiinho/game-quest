'use client';
import { motion, useReducedMotion } from 'framer-motion';
import Link from 'next/link';
import { DURATION, EASE_OUT, SPRING } from '@/lib/motion';

export type TabItem = { key: string; label: string; href: string };

type Props = { items: readonly TabItem[]; current: string; label: string; layoutId?: string };

/** Faixa de abas de jogo: aba ativa com `aria-current="page"`, brilho dourado e indicador animado (layoutId). */
export function TabStrip({ items, current, label, layoutId = 'tab-indicator' }: Props) {
  const reduce = useReducedMotion();
  return (
    <nav aria-label={label} className="mb-5 flex flex-wrap gap-1 border-b border-slate-700">
      {items.map((t) => {
        const active = t.key === current;
        return (
          <Link
            key={t.key}
            href={t.href}
            aria-current={active ? 'page' : undefined}
            className={`relative inline-flex min-h-11 items-center px-4 font-display text-sm tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold-400 motion-reduce:transition-none ${
              active ? 'bg-gradient-to-t from-gold-400/15 to-transparent text-gold-300' : 'text-slate-300 hover:bg-slate-800/60 hover:text-slate-100'
            }`}
          >
            {t.label}
            {active ? (
              <motion.span
                layoutId={layoutId}
                data-testid="tab-indicator"
                aria-hidden="true"
                initial={reduce ? false : { opacity: 0, scaleX: 0.4 }}
                animate={{ opacity: 1, scaleX: 1 }}
                transition={reduce ? { duration: 0 } : { ...SPRING, opacity: { duration: DURATION.base, ease: EASE_OUT } }}
                className="glow-gold absolute inset-x-0 -bottom-px h-0.5 bg-gold-400"
              />
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
