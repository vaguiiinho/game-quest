'use client';
import { motion, useReducedMotion } from 'framer-motion';
import type { ReactNode } from 'react';
import { DURATION, EASE_OUT } from '@/lib/motion';

/** A1: fade + y 8px -> 0 na troca de página; com reduced motion só um fade curto. */
export function PageTransition({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0.1 : DURATION.base, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}
