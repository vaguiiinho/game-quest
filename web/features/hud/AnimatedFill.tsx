'use client';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { DURATION } from '@/lib/motion';

type Props = {
  /** Preenchimento total da barra (0..100). */
  to: number;
  /** XP histórico atual: usado só para o chip "+N XP". */
  xp: number;
  /** `xpbar:<seasonId>`: último valor visto na sessão. */
  storageKey: string;
  className?: string;
};

type Seen = { pct: number; xp: number };

function readSeen(key: string): Seen | null {
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<Seen>;
    return typeof v.pct === 'number' && typeof v.xp === 'number' ? { pct: v.pct, xp: v.xp } : null;
  } catch {
    return null;
  }
}

/**
 * A5/A6: anima a largura do último valor visto até o atual (CSS via Web Animations, sem estado) e mostra
 * o chip "+N XP" ao ganhar XP. Com reduced motion a largura é direta e o chip fica estático por 2 s.
 */
export function AnimatedFill({ to, xp, storageKey, className = '' }: Props) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [gain, setGain] = useState<number | null>(null);
  const pct = Math.max(0, Math.min(100, to));

  useEffect(() => {
    const seen = readSeen(storageKey);
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify({ pct, xp } satisfies Seen));
    } catch {
      /* sessionStorage indisponível */
    }
    const from = seen ? seen.pct : 0;
    const el = ref.current;
    if (!reduce && el && typeof el.animate === 'function' && from !== pct) {
      el.animate([{ width: `${from}%` }, { width: `${pct}%` }], { duration: DURATION.slow * 1000, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    }
    if (seen && xp > seen.xp) {
      const show = setTimeout(() => setGain(xp - seen.xp), 0);
      const hide = setTimeout(() => setGain(null), reduce ? 2000 : 800);
      return () => {
        clearTimeout(show);
        clearTimeout(hide);
      };
    }
  }, [pct, xp, storageKey, reduce]);

  return (
    <>
      <div ref={ref} className={className} style={{ width: `${pct}%` }} data-testid="xp-fill" />
      <AnimatePresence>
        {gain != null ? (
          <motion.span
            aria-hidden="true"
            data-testid="xp-gain"
            className="pointer-events-none absolute -top-1 right-0 rounded-sm bg-gold-400 px-1.5 py-0.5 font-mono text-xs font-bold text-slate-950"
            initial={reduce ? false : { opacity: 0, y: 0 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: -16 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -24 }}
            transition={{ duration: reduce ? 0 : 0.8 }}
          >
            +{gain} XP
          </motion.span>
        ) : null}
      </AnimatePresence>
    </>
  );
}
