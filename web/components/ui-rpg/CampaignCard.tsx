import Link from 'next/link';
import type { ReactNode } from 'react';
import { SeasonRibbon } from './RibbonTag';

type Props = {
  href: string;
  name: string;
  status: string;
  /** Linha de datas / contagem regressiva. */
  meta?: ReactNode;
  /** Escudos dos clãs e chips. */
  body?: ReactNode;
  /** Rodapé: CTA visual (o card inteiro é um único link, foco visível no card). */
  cta: string;
  ctaLabel?: string;
};

/** Card de "campanha" (temporada): moldura dourada, fita de status, hover com elevação e brilho. */
export function CampaignCard({ href, name, status, meta, body, cta, ctaLabel }: Props) {
  return (
    <Link
      href={href}
      aria-label={ctaLabel}
      className="group/card panel-rpg ornament-corners relative flex h-full min-h-[190px] flex-col gap-3 p-4 transition duration-[var(--duration-fast)] ease-game hover:-translate-y-0.5 hover:border-gold-500 hover:glow-gold focus-visible:glow-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <div className="-ml-4 flex"><SeasonRibbon status={status} /></div>
      <h2 className="font-display text-lg font-bold text-gold-300">{name}</h2>
      {meta ? <div className="text-sm text-slate-300">{meta}</div> : null}
      {body ? <div className="flex flex-wrap items-center gap-2">{body}</div> : null}
      <span className="mt-auto inline-flex min-h-10 items-center justify-center self-start rounded-md bg-amber-400 px-4 text-sm font-semibold text-slate-950 transition group-hover/card:bg-amber-300">
        {cta}
      </span>
    </Link>
  );
}
