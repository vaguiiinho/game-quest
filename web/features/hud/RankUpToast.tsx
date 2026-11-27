'use client';
import { useReducedMotion, motion } from 'framer-motion';
import { useState } from 'react';
import { Modal } from '@/components/ui-rpg/Modal';
import { RankBadge } from '@/components/ui-rpg/RankBadge';
import { btnPrimary } from '@/components/ui-rpg/styles';
import { fireConfetti } from '@/lib/confetti';
import { RANK_INFO, isPlayerRank, type PlayerRank } from '@/lib/rank';
import { useSeasonEvent } from './SocketProvider';

type Promoted = { userId: string; from: PlayerRank; to: PlayerRank; historicalXp: number };

export function RankUpToast({ myUserId }: { myUserId: string }) {
  const reduce = useReducedMotion();
  const [promo, setPromo] = useState<Promoted | null>(null);
  useSeasonEvent<Promoted>('rank:promoted', (p) => {
    if (p.userId !== myUserId || !isPlayerRank(p.to)) return;
    setPromo(p);
    void fireConfetti(`rank:${myUserId}:${p.to}`, [RANK_INFO[p.to].color, RANK_INFO[p.to].border, '#FBBF24']);
  });
  return (
    <>
      <p className="sr-only" role="status" aria-live="polite">
        {promo ? `Nova patente: ${RANK_INFO[promo.to].label}` : ''}
      </p>
      <Modal open={!!promo} onClose={() => setPromo(null)} title="Nova patente!">
        {promo ? (
          <div className="flex flex-col items-center gap-4 text-center">
            <motion.div initial={reduce ? false : { scale: 0.8 }} animate={{ scale: 1 }}>
              <RankBadge rank={promo.to} className="text-base" />
            </motion.div>
            <p>Você subiu de {RANK_INFO[promo.from].label} para {RANK_INFO[promo.to].label}!</p>
            <button type="button" className={btnPrimary} onClick={() => setPromo(null)}>
              Continuar
            </button>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
