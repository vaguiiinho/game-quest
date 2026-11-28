import Link from 'next/link';

type Props = { clans: { clanId: string; name: string }[]; seasonStatus: 'DRAFT' | 'ACTIVE'; href: string };

/** Banner da página do organizador: clãs sem líder (DRAFT = necessário para ativar; ACTIVE = missões de clã bloqueadas). */
export function ClanLeaderWarning({ clans, seasonStatus, href }: Props) {
  if (clans.length === 0) return null;
  const names = clans.map((c, i) => (
    <span key={c.clanId}>
      {i > 0 ? ', ' : ''}
      <strong>{c.name}</strong>
    </span>
  ));
  const draft = seasonStatus === 'DRAFT';
  return (
    <div
      role="alert"
      className={`mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md border-2 px-3 py-2 text-sm ${
        draft ? 'border-amber-300 bg-amber-300/10 text-amber-100' : 'border-rose-400 bg-rose-400/10 text-rose-100'
      }`}
    >
      <p>
        {draft ? (
          <>Defina o líder de: {names} — necessário para ativar.</>
        ) : (
          <>{clans.length === 1 ? 'Clã' : 'Clãs'} {names} sem líder: missões de clã bloqueadas.</>
        )}
      </p>
      <Link href={href} className="font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400">
        Definir líder
      </Link>
    </div>
  );
}

export function ClanLeaderChip({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-300/10 px-2 py-0.5 text-xs font-medium text-amber-200">
      <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">
        <path d="M8 2l6.5 11.5h-13zM8 6.5v3.2M8 11.5v.1" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {count} {count === 1 ? 'clã sem líder' : 'clãs sem líder'}
    </span>
  );
}
