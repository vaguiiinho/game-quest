import type { ReactNode } from 'react';

export type RibbonTone = 'slate' | 'emerald' | 'rose' | 'gold' | 'indigo';

const TONE: Record<RibbonTone, string> = {
  slate: 'border-slate-400 bg-slate-700 text-slate-100',
  emerald: 'border-emerald-300 bg-emerald-800 text-emerald-50',
  rose: 'border-rose-300 bg-rose-800 text-rose-50',
  gold: 'border-gold-300 bg-gold-700 text-gold-300',
  indigo: 'border-indigo-300 bg-indigo-800 text-indigo-50',
};

/** Faixa/fita com recorte em "V" na ponta: rótulo de status em cards de campanha. Sempre texto, nunca só cor. */
export function RibbonTag({ children, tone = 'slate', className = '' }: { children: ReactNode; tone?: RibbonTone; className?: string }) {
  return (
    <span
      data-tone={tone}
      className={`inline-flex items-center border-y px-3 py-0.5 pr-5 text-xs font-bold uppercase tracking-wider [clip-path:polygon(0_0,100%_0,calc(100%-10px)_50%,100%_100%,0_100%)] ${TONE[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

const SEASON: Record<string, [string, RibbonTone]> = {
  DRAFT: ['Rascunho', 'slate'],
  ACTIVE: ['Ativa', 'emerald'],
  CLOSED: ['Encerrada', 'rose'],
};

export function SeasonRibbon({ status }: { status: string }) {
  const [label, tone] = SEASON[status] ?? [status, 'slate' as RibbonTone];
  return <RibbonTag tone={tone}>{label}</RibbonTag>;
}
