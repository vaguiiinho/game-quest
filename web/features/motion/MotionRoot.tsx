'use client';
import { MotionConfig } from 'framer-motion';
import type { ReactNode } from 'react';

/** Ponto único de liga/desliga do movimento (D14): respeita `prefers-reduced-motion` do usuário. */
export function MotionRoot({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
