import Link from 'next/link';
import { formatDateTime } from '@/lib/format';
import type { LedgerItem } from '@/lib/api/types';

const TYPE_LABEL: Record<string, string> = {
  SUBMISSION_APPROVED: 'Entrega aprovada',
  SUBMISSION_EXCELLENCE_BONUS: 'Bônus de superação',
  CLAN_FULL_ENGAGEMENT_BONUS: 'Bônus de engajamento',
  CARD_VOID: 'Anulada por cartão',
  RECOGNITION_TOKEN: 'Token de reconhecimento',
  MANUAL_ADJUSTMENT: 'Ajuste manual',
};

export function LedgerTable({ items, nextHref, showActor }: { items: LedgerItem[]; nextHref: string | null; showActor?: boolean }) {
  if (items.length === 0) return <p className="rounded-md border-2 border-dashed border-slate-600 p-6 text-center text-slate-400">Nenhum movimento de XP ainda.</p>;
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Extrato de movimentos de XP</caption>
          <thead className="text-slate-400">
            <tr>
              <th scope="col" className="py-2 pr-3">Data</th>
              <th scope="col" className="pr-3">Tipo</th>
              <th scope="col" className="pr-3">Descrição</th>
              <th scope="col" className="pr-3">Contadores</th>
              {showActor ? <th scope="col" className="pr-3">Ator</th> : null}
              <th scope="col" className="text-right">XP</th>
            </tr>
          </thead>
          <tbody>
            {items.map((e) => (
              <tr key={e.entryId} className="border-t border-slate-700 align-top">
                <td className="py-2 pr-3 whitespace-nowrap">{formatDateTime(e.createdAt)}</td>
                <td className="pr-3"><span className="rounded-sm border border-slate-500 px-1.5 py-0.5 text-xs">{TYPE_LABEL[e.type] ?? e.type}</span></td>
                <td className="pr-3">{e.reason}</td>
                <td className="pr-3">{e.buckets.map((b) => <span key={b} className="mr-1 rounded-sm bg-slate-800 px-1.5 py-0.5 text-xs">{b}</span>)}</td>
                {showActor ? <td className="pr-3">{e.actorName}</td> : null}
                <td className={`text-right font-mono tabular-nums ${e.amount > 0 ? 'text-emerald-300' : e.amount < 0 ? 'text-rose-300' : 'text-slate-400'}`}>
                  {e.amount > 0 ? `+${e.amount}` : e.amount === 0 ? '0 (anulado)' : e.amount}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {nextHref ? <p className="mt-4 text-center"><Link href={nextHref} className="text-indigo-400 hover:underline">Carregar mais</Link></p> : null}
    </>
  );
}
