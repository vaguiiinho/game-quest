import { RankBadge } from '@/components/ui-rpg/RankBadge';
import { RpgAvatar } from '@/features/avatar/RpgAvatar';
import { parseAvatarJson } from '@/features/avatar/catalog';
import type { Highlight } from '@/lib/api/types';
import { RANK_INFO } from '@/lib/rank';
import { FlipIn } from './podium-motion';

type Props = { title: string; unit: string; highlight: Highlight; delay: number };

/** Card de destaque em moldura de escudo (borda na cor da patente). Entra com flip (A19). */
export function HighlightCard({ title, unit, highlight: h, delay }: Props) {
  const info = RANK_INFO[h.rank];
  return (
    <FlipIn delay={delay}>
      <article className="panel-rpg flex flex-col items-center gap-2 p-4 text-center" aria-label={`${title}: ${h.name}`}>
        <h3 className="font-display text-gold-300">{title}</h3>
        <div className="shield-clip w-28 p-1" style={{ backgroundColor: info.border }}>
          <div className="shield-clip flex h-full w-full items-start justify-center bg-ink-900 pt-1">
            <RpgAvatar config={parseAvatarJson(h.avatarConfigJson)} rank={h.rank} size={96} idPrefix={`hl-${h.badge}`} title={`Avatar de ${h.name}`} />
          </div>
        </div>
        <p className="font-semibold">{h.name}</p>
        <RankBadge rank={h.rank} />
        <p className="font-mono tabular-nums">{h.value} {unit}</p>
      </article>
    </FlipIn>
  );
}
