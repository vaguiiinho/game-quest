import Link from 'next/link';
import { SubmissionForm } from '@/features/quests/SubmissionForm';
import { Alert } from '@/components/ui-rpg/Field';
import { PageHeader, StatusBadge } from '@/components/ui-rpg/PageHeader';
import { StateBlock } from '@/components/ui-rpg/StateBlock';
import { formatDateTime, formatXp } from '@/lib/format';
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

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href={`/s/${seasonId}`} className="text-sm text-indigo-400 hover:underline">← Voltar ao HUD</Link>
      <PageHeader
        title={quest.title}
        subtitle={`${quest.scope === 'INDIVIDUAL_GLOBAL' ? 'Missão global' : 'Missão do clã'} · ${formatXp(quest.baseXp)} XP · prazo ${formatDateTime(quest.deadline)}${quest.requiresEvidence ? ' · exige evidência' : ''}`}
      />
      <p className="whitespace-pre-wrap text-slate-200">{quest.description}</p>
      {quest.allowLate ? <p className="text-sm text-slate-400">Atraso: -{season.rules.latePenaltyPercent}% no XP base.</p> : null}

      {submission ? (
        <section aria-label="Seu envio" className="space-y-2 rounded-md border-2 border-slate-600 bg-slate-900 p-4">
          <h2 className="font-semibold">Seu envio <StatusBadge status={submission.status} /></h2>
          {submission.status === 'PENDING' ? <p className="text-sm">Pendente de avaliação.</p> : null}
          {submission.isLate ? <p className="text-sm text-amber-200">Entrega tardia: -{season.rules.latePenaltyPercent}% no XP base.</p> : null}
          {submission.feedback ? <p className="text-sm">Feedback do juiz: {submission.feedback}</p> : null}
          {submission.status === 'APPROVED' ? (
            <p className="font-mono text-sm">XP base {submission.baseXpAwarded}{submission.bonusXpAwarded > 0 ? ` + bônus ${submission.bonusXpAwarded}` : ''}{submission.bonusJustification ? ` (${submission.bonusJustification})` : ''}</p>
          ) : null}
          {submission.status === 'VOIDED_BY_CARD' ? <p className="text-sm text-yellow-200">Anulada por cartão amarelo: 0 XP.</p> : null}
        </section>
      ) : null}

      {quest.canSubmit && season.status === 'ACTIVE' ? (
        <SubmissionForm seasonId={seasonId} questId={questId} requiresEvidence={quest.requiresEvidence} />
      ) : !submission || quest.blockReason ? (
        <Alert tone="warn">{blockMessage ?? (season.status !== 'ACTIVE' ? messageForCode('SEASON_NOT_ACTIVE') : 'Envio indisponível.')}</Alert>
      ) : null}
    </div>
  );
}
