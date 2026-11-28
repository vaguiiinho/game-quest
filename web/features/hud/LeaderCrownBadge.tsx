type Props = { size?: 'sm' | 'md'; label?: string; className?: string };

/** Coroa + fita "LÍDER" (SC; o flutuar é CSS `motion-safe`). O texto fica sempre visível. */
export function LeaderCrownBadge({ size = 'md', label = 'LÍDER', className = '' }: Props) {
  const w = size === 'sm' ? 36 : 64;
  return (
    <span role="img" aria-label="Líder da semana" className={`inline-flex flex-col items-center ${className}`}>
      <svg viewBox="0 0 64 44" width={w} height={(w * 44) / 64} aria-hidden="true" focusable="false" className="motion-safe:animate-float drop-shadow-[0_0_6px_rgba(251,191,36,.6)]">
        <path d="M8 36l-4-24 14 12 14-20 14 20 14-12-4 24z" fill="#FACC15" stroke="#CA8A04" strokeWidth="2.5" strokeLinejoin="round" />
        <rect x="8" y="34" width="48" height="7" rx="2" fill="#FACC15" stroke="#CA8A04" strokeWidth="2.5" />
        <path d="M32 24l4 5-4 5-4-5z" fill="#38BDF8" stroke="#0369A1" strokeWidth="1.5" />
        <circle cx="16" cy="37.5" r="1.8" fill="#CA8A04" />
        <circle cx="48" cy="37.5" r="1.8" fill="#CA8A04" />
      </svg>
      <span
        aria-hidden="true"
        className={`-mt-1 rounded-sm border border-gold-400 bg-ink-900 px-2 font-display font-bold tracking-widest text-gold-300 ${size === 'sm' ? 'text-[9px]' : 'text-xs'}`}
      >
        {label}
      </span>
    </span>
  );
}
