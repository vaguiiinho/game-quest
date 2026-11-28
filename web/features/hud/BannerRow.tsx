'use client';
import { motion, useReducedMotion } from 'framer-motion';
import { Children, type ReactNode } from 'react';
import { DURATION, EASE_OUT } from '@/lib/motion';

/**
 * Banners das equipes (A14): o estandarte "desenrola" (scaleY 0 -> 1, origem no topo, stagger 100ms).
 * Em telas pequenas a lista rola na horizontal com snap; a região é focável para rolar pelo teclado.
 */
export function BannerRow({ children, label = 'Banners das equipes' }: { children: ReactNode; label?: string }) {
  const reduce = useReducedMotion();
  return (
    <div
      role="group"
      aria-label={label}
      tabIndex={0}
      className="flex snap-x snap-mandatory gap-4 overflow-x-auto px-2 pb-2 pt-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
    >
      {Children.toArray(children).map((child, i) => (
        <motion.div
          key={(child as { key?: string }).key ?? i}
          className="shrink-0 snap-center"
          style={{ transformOrigin: 'top' }}
          initial={reduce ? false : { scaleY: 0, opacity: 0 }}
          animate={{ scaleY: 1, opacity: 1 }}
          transition={{ duration: DURATION.slow, ease: EASE_OUT, delay: i * 0.1 }}
        >
          {child}
        </motion.div>
      ))}
    </div>
  );
}
