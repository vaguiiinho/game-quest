'use client';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import Link from 'next/link';
import { ClanBanner } from '@/components/ui-rpg/ClanBanner';
import { StatusPill } from '@/components/ui-rpg/StatusPill';
import { formatDateTime } from '@/lib/format';
import { DURATION, EASE_OUT } from '@/lib/motion';
import type { PendingItem } from '@/lib/api/types';

type Props = {
  items: PendingItem[];
  selectedId: string | null;
  clanColors: Record<string, string>;
  /** href por submissionId (preserva o filtro de escopo). */
  hrefFor: (submissionId: string) => string;
};

/** Fila de avaliações: o item aprovado/rejeitado sai da fila colapsando (A21); remoção direta com reduced motion. */
export function ArbitrationQueue({ items, selectedId, clanColors, hrefFor }: Props) {
  const reduce = useReducedMotion();
  return (
    <ul className="space-y-2">
      <AnimatePresence initial={false}>
        {items.map((i) => (
          <motion.li
            key={i.submissionId}
            layout={false}
            exit={reduce ? undefined : { height: 0, opacity: 0, marginTop: 0 }}
            transition={{ duration: DURATION.base, ease: EASE_OUT }}
            className="overflow-hidden"
          >
            <Link
              href={hrefFor(i.submissionId)}
              aria-current={i.submissionId === selectedId ? 'true' : undefined}
              className={`block rounded-md border-2 p-3 text-sm transition duration-[var(--duration-fast)] ease-game hover:border-gold-500/70 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold-400 ${i.submissionId === selectedId ? 'border-gold-400 bg-slate-800 glow-gold' : 'border-slate-600 bg-slate-900'}`}
            >
              <span className="font-semibold">{i.questTitle}</span>
              <span className="mt-1 flex flex-wrap items-center gap-2 text-slate-300">
                {i.authorName}
                <ClanBanner name={i.clanName} colorHex={clanColors[i.clanName] ?? '#64748B'} />
              </span>
              <span className="block text-xs text-slate-400">{formatDateTime(i.submittedAt)} · {i.evidenceCount} evidência(s)</span>
              <span className="mt-1 flex flex-wrap gap-1 text-xs">
                <StatusPill status={i.submissionId === selectedId ? 'IN_REVIEW' : 'NEW'} />
                {i.isLate ? <span className="rounded-sm border border-amber-300 px-1">Tardia</span> : null}
                {i.authorSuspended ? <span className="rounded-sm border border-red-500 px-1">Suspenso</span> : null}
              </span>
            </Link>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
