import Link from 'next/link';
import type { SeasonStatus } from '@/lib/api/types';
import { Countdown } from './Countdown';

type Props = {
  seasonName: string;
  status: SeasonStatus;
  startsAt: string;
  endsAt: string;
  resultsHref?: string;
  /** Instante "agora" injetado (testes); por padrão, a hora do servidor no render. */
  now?: number;
};

const DAY = 86400000;
const nowMs = () => Date.now();

function Ornament({ flip = false }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false" className={`shrink-0 ${flip ? '-scale-x-100' : ''}`}>
      <path d="M2 12l6-6 4 6-4 6zM14 12l4-3v6z" fill="#FBBF24" stroke="#D4A017" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

/** Faixa dourada da temporada (SC + folha `Countdown`). < 24h para o fim muda para o tom rosa. */
export function SeasonCountdownRibbon({ seasonName, status, startsAt, endsAt, resultsHref, now }: Props) {
  const current = now ?? nowMs();
  const urgent = status === 'ACTIVE' && new Date(endsAt).getTime() - current < DAY;
  const tone = urgent
    ? 'border-rose-400 bg-rose-900 text-rose-50 motion-safe:animate-pulse-soft'
    : 'border-gold-400 bg-ink-900 text-gold-300 glow-gold';
  const name = seasonName.toUpperCase();
  return (
    <div className="flex justify-center px-2">
      <div
        data-testid="season-ribbon"
        data-urgent={urgent ? 'true' : undefined}
        className={`relative flex max-w-full items-center gap-3 overflow-hidden rounded-md border-2 px-4 py-2 text-center font-display text-sm font-bold tracking-wide sm:text-base ${tone}`}
      >
        <Ornament />
        <span className="min-w-0">
          {status === 'ACTIVE' ? (
            <Countdown target={endsAt} variant="ribbon" label={`TEMPORADA ${name}: FIM EM`} />
          ) : null}
          {status === 'DRAFT' ? <Countdown target={startsAt} variant="ribbon" label={`TEMPORADA ${name}: COMEÇA EM`} /> : null}
          {status === 'CLOSED' ? (
            <span>
              TEMPORADA {name}: ENCERRADA
              {resultsHref ? (
                <>
                  {' '}
                  <Link href={resultsHref} className="underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400">
                    Ver resultados
                  </Link>
                </>
              ) : null}
            </span>
          ) : null}
        </span>
        <Ornament flip />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent via-white/20 to-transparent motion-safe:animate-[shine_8s_var(--ease-game)_infinite] motion-reduce:hidden"
        />
      </div>
    </div>
  );
}
