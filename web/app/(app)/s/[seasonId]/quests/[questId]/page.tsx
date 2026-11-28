import Link from 'next/link';
import { SubmissionForm } from '@/features/quests/SubmissionForm';
import { Alert } from '@/components/ui-rpg/Field';
import { GamePanel } from '@/components/ui-rpg/GamePanel';
import { StatusBadge } from '@/components/ui-rpg/PageHeader';
import { Reveal } from '@/components/ui-rpg/Reveal';
import { RibbonTag } from '@/components/ui-rpg/RibbonTag';
import { XpRibbon } from '@/components/ui-rpg/XpRibbon';
import { pillFor, StatusPill } from '@/components/ui-rpg/StatusPill';
import { Countdown } from '@/features/hud/Countdown';
import { StateBlock } from '@/components/ui-rpg/StateBlock';
import { formatDateTime } from '@/lib/format';
import { isFuture } from '@/lib/time';
import { messageForCode } from '@/lib/errors/messages';
import { getQuest, getSeason, getSubmission } from '@/lib/api/reads';
import { redirectOrganizerToPanel } from '@/lib/guards';

export default async function QuestPage({ params }: { params: Promise<{ seasonId: string; questId: string }> }) {
  await redirectOrganizerToPanel();
  const { seasonId, questId } = await params;
  const [{ data: quest, code }, season] = await Promise.all([getQuest(questId), getSeason(seasonId)]);
  if (!quest) return <StateBlock kind="error" title={messageForCode(code)} action={{ href: `/s/${seasonId}`, label: 'Voltar ao HUD' }} />;

  const submissionId = quest.mySubmissionId ?? null;
  const submission = submissionId ? (await getSubmission(submissionId)).data : null;
  const blockMessage = quest.blockReason === 'DEADLINE_PASSED' ? 'O prazo desta missão já passou.' : quest.blockReason ? messageForCode(quest.blockReason) : null;

  const clanScope = quest.scope !== 'INDIVIDUAL_GLOBAL';
  const clanColor = clanScope ? season.clans.find((c) => c.clanId === season.myClanId)?.colorHex : undefined;
  const open = isFuture(quest.deadline);
  const pill = pillFor(submission?.status ?? null, !open);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href={`/s/${seasonId}`} className="inline-block rounded-sm text-sm text-indigo-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400">← Voltar ao HUD</Link>

      <Reveal>
        <article aria-labelledby="quest-title" className="group/card panel-rpg ornament-corners relative overflow-hidden bg-gradient-to-b from-ink-800 to-ink-900 p-5 pr-20 sm:p-6 sm:pr-24">
          <XpRibbon xp={quest.baseXp} scope={clanScope ? 'CLAN' : 'GLOBAL'} clanColor={clanColor} />
          <div className="flex flex-wrap items-center gap-2">
            <RibbonTag tone={clanScope ? 'indigo' : 'rose'}>{clanScope ? 'Missão do clã' : 'Missão global'}</RibbonTag>
            <StatusPill status={pill} />
            {quest.requiresEvidence ? <span className="rounded-full border border-slate-500 px-2 py-0.5 text-xs text-slate-300">Exige evidência</span> : null}
          </div>
          <h1 id="quest-title" className="panel-rpg-title mt-3 text-2xl font-bold text-gold-300">{quest.title}</h1>
          <p className="mt-3 whitespace-pre-wrap text-slate-200">{quest.description}</p>
          <dl className="mt-4 grid gap-2 border-t border-slate-700 pt-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-400">Prazo</dt>
              <dd><time dateTime={quest.deadline}>{formatDateTime(quest.deadline)}</time></dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-400">Tempo restante</dt>
              <dd className="font-mono text-gold-300">{open ? <Countdown target={quest.deadline} label="" variant="ribbon" /> : 'Encerrado'}</dd>
            </div>
          </dl>
          {quest.allowLate ? <p className="mt-3 text-sm text-amber-200">Atraso aceito: -{season.rules.latePenaltyPercent}% no XP base.</p> : null}
        </article>
      </Reveal>

      {submission ? (
        <Reveal delay={0.08}>
          <GamePanel aria-label="Seu envio" className="space-y-2">
            <h2 className="panel-rpg-title flex flex-wrap items-center gap-2 font-bold text-gold-300">Seu envio <StatusBadge status={submission.status} /></h2>
            {submission.status === 'PENDING' ? <p className="text-sm">Pendente de avaliação.</p> : null}
            {submission.isLate ? <p className="text-sm text-amber-200">Entrega tardia: -{season.rules.latePenaltyPercent}% no XP base.</p> : null}
            {submission.feedback ? <p className="rounded-md border-l-4 border-gold-500 bg-slate-800/60 px-3 py-2 text-sm">Feedback do juiz: {submission.feedback}</p> : null}
            {submission.status === 'APPROVED' ? (
              <p className="font-mono text-sm text-emerald-300">XP base {submission.baseXpAwarded}{submission.bonusXpAwarded > 0 ? ` + bônus ${submission.bonusXpAwarded}` : ''}{submission.bonusJustification ? ` (${submission.bonusJustification})` : ''}</p>
            ) : null}
            {submission.status === 'VOIDED_BY_CARD' ? <p className="text-sm text-yellow-200">Anulada por cartão amarelo: 0 XP.</p> : null}
          </GamePanel>
        </Reveal>
      ) : null}

      {quest.canSubmit && season.status === 'ACTIVE' ? (
        <Reveal delay={0.12}>
          <GamePanel title="Enviar entrega" aria-label="Enviar entrega">
            <SubmissionForm seasonId={seasonId} questId={questId} requiresEvidence={quest.requiresEvidence} />
          </GamePanel>
        </Reveal>
      ) : !submission || quest.blockReason ? (
        <Reveal delay={0.1}>
          <Alert tone="warn">{blockMessage ?? (season.status !== 'ACTIVE' ? messageForCode('SEASON_NOT_ACTIVE') : 'Envio indisponível.')}</Alert>
        </Reveal>
      ) : null}
    </div>
  );
}
