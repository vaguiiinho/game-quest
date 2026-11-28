'use client';
import { motion, useReducedMotion } from 'framer-motion';
import { Children, type ReactNode } from 'react';
import { DURATION, EASE_OUT } from '@/lib/motion';

type ListProps = { children: ReactNode; className?: string; stagger?: number; max?: number; y?: number; label?: string };

/** Entrada em stagger (A2/A14); itens além de `max` entram sem atraso. Estático com reduced motion. */
export function MotionList({ children, className, stagger = 0.04, max = 8, y = 12, label }: ListProps) {
  const reduce = useReducedMotion();
  const items = Children.toArray(children);
  return (
    <ul className={className} aria-label={label}>
      {items.map((child, i) => (
        <motion.li
          key={(child as { key?: string }).key ?? i}
          initial={reduce ? false : { opacity: 0, y }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: DURATION.base, ease: EASE_OUT, delay: i < max ? i * stagger : 0 }}
        >
          {child}
        </motion.li>
      ))}
    </ul>
  );
}
