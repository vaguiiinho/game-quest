import { RankBadge } from '@/components/ui-rpg/RankBadge';
import { RpgAvatar } from '@/features/avatar/RpgAvatar';
import { parseAvatarJson } from '@/features/avatar/catalog';
import type { Highlight } from '@/lib/api/types';
import { FlipIn } from './podium-motion';

type Props = { title: string; unit: string; highlight: Highlight; delay: number };

/** Card de destaque: o avatar já é uma carta 4:5 (96x120) com moldura e selo da patente. Entra com flip (A19). */
export function HighlightCard({ title, unit, highlight: h, delay }: Props) {
  return (
    <FlipIn delay={delay}>
      <article className="panel-rpg flex flex-col items-center gap-2 p-4 text-center" aria-label={`${title}: ${h.name}`}>
        <h3 className="font-display text-gold-300">{title}</h3>
        <RpgAvatar config={parseAvatarJson(h.avatarConfigJson)} rank={h.rank} size={96} idPrefix={`hl-${h.badge}`} title={`Avatar de ${h.name}`} />
        <p className="font-semibold">{h.name}</p>
        <RankBadge rank={h.rank} />
        <p className="font-mono tabular-nums">{h.value} {unit}</p>
      </article>
    </FlipIn>
  );
}
