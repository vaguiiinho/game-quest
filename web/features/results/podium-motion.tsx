'use client';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useState, type ReactNode } from 'react';
import { formatXp } from '@/lib/format';
import { DURATION, EASE_OUT, SPRING } from '@/lib/motion';

/** A16: colunas sobem 3º -> 2º -> 1º. Render final direto com reduced motion. */
export function PodiumRise({ children, delay, className }: { children: ReactNode; delay: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { y: 60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: DURATION.slow, ease: EASE_OUT, delay }}
    >
      {children}
    </motion.div>
  );
}

/** A17: fita "Nº Lugar" cai com spring depois do pódio. */
export function RibbonDrop({ children, delay, className }: { children: ReactNode; delay: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { y: -40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ ...SPRING, delay }}
    >
      {children}
    </motion.div>
  );
}

/** A18: contagem do XP total 0 -> valor em 1 s. Valor final direto com reduced motion. */
export function CountUp({ value, delay = 0, className }: { value: number; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const controls = animate(0, value, { duration: 1, delay, ease: EASE_OUT, onUpdate: (v) => setShown(Math.round(v)) });
    return () => controls.stop();
  }, [value, delay, reduce]);
  return <span className={className}>{formatXp(reduce ? value : shown)}</span>;
}

/** A19: card de destaque entra com flip (rotateY 90° -> 0), stagger de 150ms. */
export function FlipIn({ children, delay, className }: { children: ReactNode; delay: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      style={{ transformPerspective: 800 }}
      initial={reduce ? false : { rotateY: 90, opacity: 0 }}
      animate={{ rotateY: 0, opacity: 1 }}
      transition={{ duration: DURATION.base, ease: EASE_OUT, delay }}
    >
      {children}
    </motion.div>
  );
}
