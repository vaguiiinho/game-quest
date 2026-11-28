'use client';
import { motion, useReducedMotion } from 'framer-motion';
import type { ReactNode } from 'react';
import { SPRING } from '@/lib/motion';

/** A9: a coroa "cai" com spring quando passa a existir (novo líder). Sem movimento com reduced motion. */
export function CrownDrop({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className={className} initial={reduce ? false : { y: -28, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...SPRING, stiffness: 220, damping: 14 }}>
      {children}
    </motion.div>
  );
}
