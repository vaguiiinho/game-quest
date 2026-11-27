import type { CSSProperties } from 'react';

type Props = { name: string; colorHex: string; crestUrl?: string | null; highlighted?: boolean; extra?: string };

export function ClanBanner({ name, colorHex, crestUrl, highlighted = false, extra }: Props) {
  const style = { '--clan': colorHex } as CSSProperties;
  return (
    <span
      style={style}
      className={`inline-flex items-center gap-2 rounded-md border-2 bg-[var(--clan)]/15 px-2 py-1 text-sm ${
        highlighted ? 'border-[var(--clan)]' : 'border-slate-600'
      }`}
    >
      {crestUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={crestUrl} alt="" width={20} height={20} className="h-5 w-5 rounded-sm object-cover" />
      ) : (
        <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
          <path d="M8 1 14 3v5c0 3-2.5 5.5-6 7-3.5-1.5-6-4-6-7V3z" fill={colorHex} stroke="#0F172A" strokeWidth="1" />
        </svg>
      )}
      <span className="font-medium">{name}</span>
      {extra ? <span className="font-mono text-xs tabular-nums text-slate-300">{extra}</span> : null}
    </span>
  );
}
