'use client';
import { useEffect } from 'react';
import { fireConfetti } from '@/lib/confetti';

/** Folha sem UI: dispara uma única rajada dupla de confetti ao montar (ignorada com reduced motion). */
export function PodiumCelebration({ seasonId, colors }: { seasonId: string; colors: string[] }) {
  const key = colors.join(',');
  useEffect(() => {
    const t = setTimeout(() => void fireConfetti(`podium:${seasonId}`, key.split(','), { twin: true, particleCount: 90 }), 1000);
    return () => clearTimeout(t);
  }, [seasonId, key]);
  return null;
}
