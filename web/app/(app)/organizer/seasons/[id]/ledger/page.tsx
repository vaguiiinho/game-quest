import { AdjustXpDialog } from '@/features/ledger/AdjustXpDialog';
import { LedgerTable } from '@/components/hud/LedgerTable';
import { GamePanel } from '@/components/ui-rpg/GamePanel';
import { btnGhost, inputCls } from '@/components/ui-rpg/styles';
import { OrganizerSeasonHeader } from '@/components/hud/OrganizerNav';
import { getLedger, getSeason, listMembers } from '@/lib/api/reads';

export default async function OrganizerLedgerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ cursor?: string; memberId?: string; clanId?: string }> }) {
  const [{ id }, q] = await Promise.all([params, searchParams]);
  const [season, members, page] = await Promise.all([getSeason(id), listMembers(id), getLedger(id, q)]);
  const qs = new URLSearchParams();
  if (q.memberId) qs.set('memberId', q.memberId);
  if (q.clanId) qs.set('clanId', q.clanId);
  if (page.nextCursor) qs.set('cursor', page.nextCursor);
  return (
    <>
      <OrganizerSeasonHeader id={id} name={season.name} status={season.status} current="ledger" />
      <GamePanel as="div" className="mb-4 flex flex-wrap items-center justify-between gap-3 !p-3">
        <form method="get" className="flex flex-wrap items-end gap-2 text-sm">
          <label>Membro
            <select name="memberId" defaultValue={q.memberId ?? ''} className={`${inputCls} ml-2 !w-auto`}>
              <option value="">Todos</option>
              {members.map((m) => <option key={m.memberId} value={m.memberId}>{m.name}</option>)}
            </select>
          </label>
          <label>Clã
            <select name="clanId" defaultValue={q.clanId ?? ''} className={`${inputCls} ml-2 !w-auto`}>
              <option value="">Todos</option>
              {season.clans.map((c) => <option key={c.clanId} value={c.clanId}>{c.name}</option>)}
            </select>
          </label>
          <button type="submit" className={btnGhost}>Filtrar</button>
        </form>
        {season.status === 'ACTIVE' ? <AdjustXpDialog seasonId={id} members={members.map((m) => ({ id: m.memberId, name: m.name }))} clans={season.clans.map((c) => ({ id: c.clanId, name: c.name }))} /> : null}
      </GamePanel>
      <LedgerTable showActor items={page.items} nextHref={page.nextCursor ? `/organizer/seasons/${id}/ledger?${qs.toString()}` : null} />
    </>
  );
}
