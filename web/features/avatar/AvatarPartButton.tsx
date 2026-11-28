'use client';
import { useReducedMotion } from 'framer-motion';
import type { ReactNode } from 'react';
import { RANK_INFO, type PlayerRank } from '@/lib/rank';

type Props = {
  label: string;
  selected: boolean;
  locked: boolean;
  requiredRank: PlayerRank;
  role: 'radio' | 'checkbox';
  onSelect: () => void;
  onLockedClick?: () => void;
  children: ReactNode;
  descId: string;
  wide?: boolean;
};

/** Botão-card de peça (88px): selecionada = borda dourada + check; bloqueada = silhueta + cadeado + `aria-disabled`. */
export function AvatarPartButton({ label, selected, locked, requiredRank, role, onSelect, onLockedClick, children, descId, wide = false }: Props) {
  const reduce = useReducedMotion();
  const req = RANK_INFO[requiredRank];
  return (
    <button
      type="button"
      role={role}
      aria-checked={selected}
      aria-disabled={locked}
      aria-describedby={locked ? descId : undefined}
      onClick={(e) => {
        if (!locked) return onSelect();
        // A29: shake horizontal 4px em 200ms (sem movimento com reduced motion; o texto "requer ..." já está visível).
        if (!reduce && typeof e.currentTarget.animate === 'function') {
          e.currentTarget.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], { duration: 200 });
        }
        onLockedClick?.();
      }}
      className={`relative flex ${wide ? 'min-h-14 w-full flex-row items-center justify-between px-3' : 'min-h-[88px] min-w-[88px] flex-col items-center gap-1 p-2'} rounded-md border-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold-400 ${
        selected ? 'border-gold-400 bg-gold-400/10' : 'border-slate-600 bg-slate-800'
      } ${locked ? 'cursor-not-allowed opacity-60' : ''}`}
    >
      <span className={locked ? 'grayscale brightness-[.6]' : ''}>{children}</span>
      <span className={wide ? 'text-sm font-medium' : 'text-center leading-tight'}>{label}</span>
      {selected ? (
        <span aria-hidden="true" className="absolute right-1 top-1 text-emerald-300">✓</span>
      ) : null}
      {locked ? (
        <span id={descId} className="text-amber-200">
          <span aria-hidden="true">🔒 </span>bloqueado: requer {req.label}
        </span>
      ) : null}
    </button>
  );
}
