import type { CSSProperties, ReactNode } from 'react';
import { darken, readableOn } from '@/lib/color';
import { Emblem, emblemIndex, hashName, initialsOf } from './clan-emblems';

type Variant = 'chip' | 'shield';
type Size = 'sm' | 'md' | 'lg';
type Props = {
  name: string;
  colorHex: string;
  crestUrl?: string | null;
  variant?: Variant;
  size?: Size;
  highlighted?: boolean;
  extra?: string;
};

const WIDTH: Record<Size, number> = { sm: 40, md: 72, lg: 120 };
const SHIELD = 'M20 16H100V100L60 140L20 100Z';
const GOLD = '#D4A017';
const GOLD_LIGHT = '#FDE68A';

/** Escudo (com ou sem haste/flâmulas). `pennant=false` desenha só o escudo (chip). */
function Shield({ name, colorHex, crestUrl, size, pennant }: { name: string; colorHex: string; crestUrl?: string | null; size: Size; pennant: boolean }) {
  const uid = `cb${hashName(`${name}|${colorHex}`).toString(36)}`;
  const idx = emblemIndex(name);
  const dark = darken(colorHex, 0.3);
  return (
    <>
      <defs>
        <linearGradient id={`${uid}-g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={colorHex} />
          <stop offset="100%" stopColor={dark} />
        </linearGradient>
        <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={GOLD_LIGHT} />
          <stop offset="100%" stopColor={GOLD} />
        </linearGradient>
        <clipPath id={`${uid}-c`}>
          <path d={SHIELD} />
        </clipPath>
      </defs>
      {pennant ? (
        <g data-part="pennant">
          <rect x="10" y="6" width="100" height="6" rx="3" fill={`url(#${uid}-gold)`} />
          <circle cx="10" cy="9" r="5" fill={GOLD} />
          <circle cx="110" cy="9" r="5" fill={GOLD} />
          <path d="M18 12h8v60l-4-6-4 6z" fill={colorHex} stroke="#000" strokeOpacity=".3" />
          <path d="M94 12h8v60l-4-6-4 6z" fill={colorHex} stroke="#000" strokeOpacity=".3" />
        </g>
      ) : null}
      {crestUrl ? (
        <g clipPath={`url(#${uid}-c)`} data-part="crest">
          <image href={crestUrl} x="20" y="16" width="80" height="124" preserveAspectRatio="xMidYMid slice" />
        </g>
      ) : (
        <g data-part="fallback">
          <path d={SHIELD} fill={`url(#${uid}-g)`} />
          <g transform="translate(36 34) scale(1.5)">
            <Emblem index={idx} />
          </g>
          {size === 'lg' ? (
            <text x="60" y="124" textAnchor="middle" fontFamily="Cinzel, Georgia, serif" fontWeight="700" fontSize="16" fill={readableOn(colorHex)}>
              {initialsOf(name)}
            </text>
          ) : null}
        </g>
      )}
      <path d={SHIELD} fill="none" stroke={`url(#${uid}-gold)`} strokeWidth="4" strokeLinejoin="round" />
      <path d="M24 20H96V98L60 134L24 98Z" fill="none" stroke="#000" strokeOpacity=".3" strokeWidth="1.5" />
    </>
  );
}

export function ClanBanner({ name, colorHex, crestUrl, variant = 'chip', size = 'md', highlighted = false, extra }: Props) {
  const style = { '--clan': colorHex } as CSSProperties;

  if (variant === 'chip') {
    const text = size === 'lg' ? 'text-base' : 'text-sm';
    return (
      <span
        style={style}
        data-clan-banner="chip"
        className={`inline-flex min-h-7 items-center gap-2 rounded-full border-2 bg-[var(--clan)]/15 py-0.5 pl-1 pr-3 ${text} ${
          highlighted ? 'border-[var(--clan)]' : 'border-slate-600'
        }`}
      >
        <svg viewBox="16 12 88 132" width="18" height="27" aria-hidden="true" focusable="false">
          <Shield name={name} colorHex={colorHex} crestUrl={crestUrl} size="sm" pennant={false} />
        </svg>
        <span className="font-medium">{name}</span>
        {extra ? <span className="font-mono text-xs tabular-nums text-slate-300">{extra}</span> : null}
      </span>
    );
  }

  const w = WIDTH[size];
  const label: ReactNode = <span className={size === 'sm' ? 'sr-only' : `max-w-full truncate text-center font-display ${size === 'lg' ? 'text-base' : 'text-xs'} text-slate-100`}>{name}</span>;
  return (
    <span
      style={style}
      data-clan-banner="shield"
      data-highlighted={highlighted ? 'true' : undefined}
      className={`inline-flex flex-col items-center gap-1 transition-transform duration-[var(--duration-base)] ease-game motion-reduce:transition-none ${
        highlighted ? 'glow-clan z-10 scale-[1.08] rounded-md ring-2 ring-gold-400 motion-reduce:scale-100' : ''
      }`}
    >
      <svg viewBox="0 0 120 150" width={w} height={(w * 150) / 120} aria-hidden="true" focusable="false">
        <Shield name={name} colorHex={colorHex} crestUrl={crestUrl} size={size} pennant />
      </svg>
      {label}
      {extra ? <span className="font-mono text-xs tabular-nums text-slate-300">{extra}</span> : null}
    </span>
  );
}
