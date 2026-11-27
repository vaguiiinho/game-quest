'use client';
import { useToast } from '@/components/ui-rpg/Toast';
import { formatDateTime } from '@/lib/format';
import { useSeasonEvent } from './SocketProvider';

type Issued = { memberId: string; userId: string; type: 'YELLOW' | 'RED'; suspendedUntil: string | null; reason?: string };
type Expired = { memberId: string; userId: string; cardId: string };

export function CardAlertToast({ myUserId }: { myUserId: string }) {
  const toast = useToast();
  useSeasonEvent<Issued>('card:issued', (p) => {
    if (p.userId !== myUserId) return;
    toast(
      p.type === 'YELLOW'
        ? `Cartão amarelo recebido${p.reason ? `: ${p.reason}` : ''}. Sua próxima missão individual valerá 0 XP.`
        : `Cartão vermelho recebido${p.suspendedUntil ? `: suspenso até ${formatDateTime(p.suspendedUntil)}` : ''}${p.reason ? `. Motivo: ${p.reason}` : ''}`,
      'error',
    );
  });
  useSeasonEvent<Expired>('card:expired', (p) => {
    if (p.userId === myUserId) toast('Sua suspensão terminou. Você já pode enviar missões.', 'success');
  });
  return null;
}
