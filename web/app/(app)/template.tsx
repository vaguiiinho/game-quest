import type { ReactNode } from 'react';
import { PageTransition } from '@/features/motion/PageTransition';

/** `template` remonta a cada navegação, o que dispara a transição de página (A1). */
export default function AppTemplate({ children }: { children: ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
