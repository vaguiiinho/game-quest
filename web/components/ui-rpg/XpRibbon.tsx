import { darken, readableOn } from '@/lib/color';
import { formatXp } from '@/lib/format';

type Props = { xp: number; scope: 'GLOBAL' | 'CLAN'; clanColor?: string };

/** Fita de XP no canto do card de missão: vermelha (global) ou na cor do clã, com overlay para contraste. */
export function XpRibbon({ xp, scope, clanColor }: Props) {
  const clan = scope === 'CLAN' && clanColor ? clanColor : null;
  // O overlay black/25 escurece a cor do clã; o texto é escolhido sobre a cor já escurecida.
  const text = clan ? readableOn(darken(clan, 0.25)) : '#fff';
  return (
    <span
      data-scope={scope}
      style={clan ? { backgroundColor: clan } : undefined}
      className={`ribbon-xp absolute -top-1 right-3 z-10 flex h-16 w-14 flex-col items-center justify-start overflow-hidden pt-2 font-mono ${clan ? '' : 'bg-ribbon-global'}`}
    >
      <span className="sr-only">{xp} XP</span>
      {clan ? <span aria-hidden="true" className="absolute inset-0 bg-black/25" /> : null}
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1/3 bg-white/40 opacity-0 group-hover/card:opacity-100 group-focus-visible/card:opacity-100 motion-safe:group-hover/card:animate-shine motion-safe:group-focus-visible/card:animate-shine motion-reduce:hidden" />
      <span aria-hidden="true" className="relative text-sm font-bold leading-tight" style={{ color: text }}>
        {formatXp(xp)}
      </span>
      <span aria-hidden="true" className="relative text-[10px] font-semibold leading-none" style={{ color: text }}>
        XP
      </span>
    </span>
  );
}
