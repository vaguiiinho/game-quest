import Link from 'next/link';

export type Chip = { key: string; label: string; href: string };

/** Filtro por links (escopo): chip ativo em dourado com `aria-current="true"`. */
export function FilterChips({ items, current, label }: { items: readonly Chip[]; current: string; label: string }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2 text-sm">
      {items.map((c) => {
        const active = c.key === current;
        return (
          <Link
            key={c.key}
            href={c.href}
            aria-current={active ? 'true' : undefined}
            className={`inline-flex min-h-9 items-center rounded-full border px-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 motion-reduce:transition-none ${
              active ? 'border-gold-400 bg-gold-400/10 text-gold-300' : 'border-slate-600 text-slate-300 hover:border-slate-400 hover:bg-slate-800'
            }`}
          >
            {c.label}
          </Link>
        );
      })}
    </nav>
  );
}
