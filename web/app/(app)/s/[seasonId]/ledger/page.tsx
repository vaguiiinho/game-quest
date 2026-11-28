import Link from 'next/link';
import { LedgerTable } from '@/components/hud/LedgerTable';
import { PageHeader } from '@/components/ui-rpg/PageHeader';
import { getLedger } from '@/lib/api/reads';
import { redirectOrganizerToPanel } from '@/lib/guards';

export default async function LedgerPage({ params, searchParams }: { params: Promise<{ seasonId: string }>; searchParams: Promise<{ cursor?: string }> }) {
  await redirectOrganizerToPanel();
  const [{ seasonId }, { cursor }] = await Promise.all([params, searchParams]);
  const page = await getLedger(seasonId, { cursor });
  return (
    <>
      <Link href={`/s/${seasonId}`} className="text-sm text-indigo-400 hover:underline">← Voltar ao HUD</Link>
      <div className="mt-3"><PageHeader title="Extrato de XP" /></div>
      <LedgerTable items={page.items} nextHref={page.nextCursor ? `/s/${seasonId}/ledger?cursor=${encodeURIComponent(page.nextCursor)}` : null} />
    </>
  );
}
