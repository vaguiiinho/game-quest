'use client';
import { useState } from 'react';
import { seasonLifecycleAction } from '@/lib/actions/organizer';
import type { SeasonStatus } from '@/lib/api/types';
import { Alert, Field } from '@/components/ui-rpg/Field';
import { Modal } from '@/components/ui-rpg/Modal';
import { useToast } from '@/components/ui-rpg/Toast';
import { btnDanger, btnGhost, btnPrimary, inputCls } from '@/components/ui-rpg/styles';
import { useRunAction } from '@/lib/hooks/useRunAction';

export function SeasonLifecycleButtons({ seasonId, seasonName, status, canActivate, missing = [], clanNames = {} }: { seasonId: string; seasonName: string; status: SeasonStatus; canActivate: boolean; missing?: string[]; clanNames?: Record<string, string> }) {
  const [mode, setMode] = useState<'activate' | 'close' | null>(null);
  const [typed, setTyped] = useState('');
  const { run, pending, formError, errorCode, details } = useRunAction();
  const toast = useToast();
  const close = () => { setMode(null); setTyped(''); };
  return (
    <div className="flex flex-wrap gap-3">
      {status === 'DRAFT' ? (
        <>
          <button type="button" className={btnPrimary} disabled={!canActivate} aria-describedby={!canActivate ? 'activate-missing' : undefined} onClick={() => setMode('activate')}>Ativar temporada</button>
          {!canActivate && missing.length ? <p id="activate-missing" className="basis-full text-sm text-amber-200">Faltam: {missing.join('; ')}.</p> : null}
        </>
      ) : null}
      {status === 'ACTIVE' ? <button type="button" className={btnDanger} onClick={() => setMode('close')}>Encerrar temporada</button> : null}
      <Modal open={mode != null} onClose={close} title={mode === 'activate' ? 'Ativar temporada' : 'Encerrar temporada'}>
        {mode === 'activate' ? <p className="text-sm">A ativação inicia submissões e a virada semanal. O líder da primeira semana deve ser designado manualmente.</p> : null}
        {mode === 'close' ? (
          <div className="space-y-3">
            <Alert tone="warn">Ação irreversível: gera o pódio e bloqueia novas entregas e avaliações.</Alert>
            <Field id="confirm-name" label={`Digite "${seasonName}" para confirmar`}>{(p) => <input {...p} className={inputCls} value={typed} onChange={(e) => setTyped(e.target.value)} />}</Field>
          </div>
        ) : null}
        {formError ? (
          <div className="mt-3">
            <Alert>
              {errorCode === 'CLAN_WITHOUT_LEADER'
                ? `Defina o líder de: ${((details as { clanIds?: string[] } | null)?.clanIds ?? []).map((id) => clanNames[id] ?? id).join(', ') || 'todos os clãs'}.`
                : formError}
            </Alert>
          </div>
        ) : null}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={close}>Cancelar</button>
          <button
            type="button"
            className={mode === 'close' ? btnDanger : btnPrimary}
            disabled={pending || (mode === 'close' && typed !== seasonName)}
            onClick={() => mode && run(() => seasonLifecycleAction({ seasonId, action: mode }), () => { toast(mode === 'activate' ? 'Temporada ativada' : 'Temporada encerrada', 'success'); close(); })}
          >
            Confirmar
          </button>
        </div>
      </Modal>
    </div>
  );
}
