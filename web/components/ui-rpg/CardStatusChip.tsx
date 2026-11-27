import { formatDateTime } from '@/lib/format';

export function CardStatusChip({ type, until }: { type: 'YELLOW' | 'RED'; until?: string | null }) {
  if (type === 'YELLOW') {
    return (
      <span className="inline-flex items-center gap-2 rounded-md border-2 border-yellow-400 bg-yellow-400/15 px-2 py-1 text-xs text-yellow-200">
        <span aria-hidden="true" className="inline-block h-4 w-3 -rotate-6 rounded-sm bg-yellow-400" />
        Cartão amarelo: a próxima missão individual valerá 0 XP
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2 rounded-md border-2 border-red-500 bg-red-500/15 px-2 py-1 text-xs text-red-200">
      <span aria-hidden="true" className="inline-block h-4 w-3 -rotate-6 rounded-sm bg-red-500" />
      Cartão vermelho{until ? `: suspenso até ${formatDateTime(until)}` : ''}
    </span>
  );
}
