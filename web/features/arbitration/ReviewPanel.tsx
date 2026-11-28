'use client';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { approveSubmissionAction, rejectSubmissionAction } from '@/lib/actions/gameplay';
import type { CardItem, Submission } from '@/lib/api/types';
import { Alert, Field } from '@/components/ui-rpg/Field';
import { CardStatusChip } from '@/components/ui-rpg/CardStatusChip';
import { useToast } from '@/components/ui-rpg/Toast';
import { btnDanger, inputCls } from '@/components/ui-rpg/styles';
import { formatDateTime } from '@/lib/format';
import { messageForCode } from '@/lib/errors/messages';
import { rankLabel, isPlayerRank } from '@/lib/rank';
import type { FieldErrors } from '@/lib/schemas';
import { CardDialog } from './CardDialog';
import { EvidenceViewer } from './EvidenceViewer';

type Props = {
  seasonId: string;
  submission: Submission;
  baseXp: number;
  effectiveBaseXp: number;
  bonusCap: number;
  bonusPercent: number;
  authorMemberId: string | null;
  authorSuspended: boolean;
  yellowPending: boolean;
  activeCards: CardItem[];
  nextHref: string;
  listHref: string;
};

export function ReviewPanel(props: Props) {
  const { seasonId, submission: s, baseXp, effectiveBaseXp, bonusCap, bonusPercent, authorMemberId, authorSuspended, yellowPending, activeCards, nextHref, listHref } = props;
  const router = useRouter();
  const toast = useToast();
  const [withBonus, setWithBonus] = useState(false);
  const [bonus, setBonus] = useState('0');
  const [justification, setJustification] = useState('');
  const [feedback, setFeedback] = useState('');
  const [rejectFeedback, setRejectFeedback] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [alert, setAlert] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const bonusNum = withBonus ? Number(bonus) || 0 : 0;
  const readOnly = s.status !== 'PENDING';

  function approve() {
    setErrors({});
    setAlert(null);
    if (bonusNum > bonusCap) return setErrors({ bonusXp: `${messageForCode('BONUS_EXCEEDS_CAP')} (máx. ${bonusCap} XP)` });
    start(async () => {
      const res = await approveSubmissionAction({
        seasonId,
        submissionId: s.submissionId,
        bonusXp: bonusNum,
        bonusJustification: bonusNum > 0 ? justification : undefined,
        feedback,
      });
      if (!res.ok) {
        if (res.fieldErrors) setErrors(res.fieldErrors);
        else if (res.code === 'BONUS_EXCEEDS_CAP') setErrors({ bonusXp: res.message ?? '' });
        else if (res.code === 'BONUS_JUSTIFICATION_REQUIRED') setErrors({ bonusJustification: res.message ?? '' });
        else {
          setAlert(res.message ?? messageForCode(res.code));
          if (res.code === 'SUBMISSION_NOT_PENDING') router.push(nextHref);
        }
        return;
      }
      const d = res.data!;
      const parts: string[] =
        d.status === 'VOIDED_BY_CARD'
          ? ['Anulada por cartão amarelo']
          : [`Aprovada: +${d.baseXpAwarded + d.bonusXpAwarded} XP`];
      if (d.clanBonusAwarded > 0) parts.push(`Clã ganhou bônus de engajamento +${d.clanBonusAwarded} XP`);
      if (d.promotedTo) parts.push(`Jogador promovido a ${isPlayerRank(d.promotedTo) ? rankLabel(d.promotedTo) : d.promotedTo}`);
      toast(parts.join('. '), 'success');
      router.push(nextHref);
    });
  }

  function reject() {
    setErrors({});
    setAlert(null);
    start(async () => {
      const res = await rejectSubmissionAction({ seasonId, submissionId: s.submissionId, feedback: rejectFeedback });
      if (!res.ok) {
        if (res.fieldErrors) setErrors({ rejectFeedback: res.fieldErrors.feedback ?? '' });
        else {
          setAlert(res.message ?? messageForCode(res.code));
          if (res.code === 'SUBMISSION_NOT_PENDING') router.push(nextHref);
        }
        return;
      }
      toast('Entrega rejeitada', 'success');
      router.push(nextHref);
    });
  }

  return (
    <article className="panel-rpg ornament-corners space-y-5 p-4" aria-label={`Avaliação de ${s.questTitle}`}>
      <a href={listHref} className="text-sm text-indigo-400 lg:hidden">← Voltar para a fila</a>
      <header>
        <h2 className="panel-rpg-title mb-1 text-xl font-bold text-gold-300">{s.questTitle}</h2>
        <p className="text-sm text-slate-300">
          {s.authorName} · {s.clanName} · enviada em {formatDateTime(s.submittedAt)}
        </p>
        <p className="mt-1 font-mono text-sm tabular-nums">
          XP base: {baseXp}
          {s.isLate ? ` (tardia: ${effectiveBaseXp} XP efetivos)` : ''}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {s.isLate ? <Alert tone="warn">Entrega tardia: penalidade aplicada ao XP base.</Alert> : null}
          {yellowPending ? <Alert tone="warn">Esta aprovação será anulada pelo cartão amarelo.</Alert> : null}
        </div>
      </header>

      {s.text ? <p className="whitespace-pre-wrap rounded-md bg-slate-800 p-3 text-sm">{s.text}</p> : <p className="text-sm text-slate-400">Sem texto.</p>}

      <EvidenceViewer urls={s.evidenceUrls} author={s.authorName} />

      {readOnly ? (
        <Alert tone="info">Esta entrega já foi avaliada ({s.status}).</Alert>
      ) : (
        <>
          <fieldset className="space-y-3 rounded-md border border-slate-600 bg-ink-950/50 p-3" disabled={pending}>
            <legend className="px-1 text-sm font-semibold">Aprovar</legend>
            <label className="flex min-h-10 items-center gap-2 text-sm">
              <input type="checkbox" checked={withBonus} onChange={(e) => setWithBonus(e.target.checked)} />
              Adicionar bônus de superação
            </label>
            {withBonus ? (
              <>
                <Field id="bonus" label="Bônus (XP)" error={errors.bonusXp} help={`Teto: ${bonusCap} XP (${bonusPercent}% de ${baseXp})`}>
                  {(p) => <input {...p} type="number" min={0} max={bonusCap} className={inputCls} value={bonus} onChange={(e) => setBonus(e.target.value)} />}
                </Field>
                <Field id="justification" label="Justificativa do bônus (10 a 1000 caracteres)" error={errors.bonusJustification} help={`${justification.length}/1000`}>
                  {(p) => <textarea {...p} rows={3} maxLength={1000} className={inputCls} value={justification} onChange={(e) => setJustification(e.target.value)} />}
                </Field>
                <p className="font-mono text-sm">Total: {effectiveBaseXp} + {bonusNum} = {effectiveBaseXp + bonusNum} XP</p>
              </>
            ) : null}
            <Field id="feedback" label="Comentário (opcional)">
              {(p) => <textarea {...p} rows={2} maxLength={1000} className={inputCls} value={feedback} onChange={(e) => setFeedback(e.target.value)} />}
            </Field>
            <button type="button" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 disabled:opacity-50" onClick={approve} disabled={pending || authorSuspended}>
              <span aria-hidden="true">✔</span> Aprovar
            </button>
            {authorSuspended ? <p className="text-sm text-rose-300">{messageForCode('MEMBER_SUSPENDED')} (autor suspenso: aprovação bloqueada, rejeição permitida)</p> : null}
          </fieldset>

          <fieldset className="space-y-3 rounded-md border border-slate-600 bg-ink-950/50 p-3" disabled={pending}>
            <legend className="px-1 text-sm font-semibold">Rejeitar</legend>
            <Field id="reject-feedback" label="Feedback para o autor (mín. 10 caracteres)" error={errors.rejectFeedback}>
              {(p) => <textarea {...p} rows={3} maxLength={1000} className={inputCls} value={rejectFeedback} onChange={(e) => setRejectFeedback(e.target.value)} />}
            </Field>
            <button type="button" className={`${btnDanger} bg-rose-700 !text-white hover:bg-rose-600`} onClick={reject}>
              <span aria-hidden="true">✖</span> Rejeitar
            </button>
          </fieldset>
        </>
      )}

      {alert ? <Alert>{alert}</Alert> : null}

      <section aria-label="Arbitragem" className="space-y-2 rounded-md border border-slate-600 bg-ink-950/50 p-3">
        <h3 className="text-sm font-semibold">Arbitragem</h3>
        {activeCards.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {activeCards.map((c) => (
              <CardStatusChip key={c.cardId} type={c.type} until={c.suspendedUntil} />
            ))}
          </div>
        ) : null}
        {authorMemberId ? (
          <div className="flex flex-wrap gap-2">
            <CardDialog seasonId={seasonId} memberId={authorMemberId} memberName={s.authorName} type="YELLOW" />
            <CardDialog seasonId={seasonId} memberId={authorMemberId} memberName={s.authorName} type="RED" />
          </div>
        ) : (
          <p className="text-sm text-slate-400">Membro autor não identificado: cartões indisponíveis.</p>
        )}
      </section>
    </article>
  );
}
