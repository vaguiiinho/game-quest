'use client';
import { useId, useState } from 'react';
import { assignLeaderAction } from '@/lib/actions/organizer';
import { useToast } from '@/components/ui-rpg/Toast';
import { btnRpg, inputCls } from '@/components/ui-rpg/styles';
import { useRunAction } from '@/lib/hooks/useRunAction';

type Props = {
  seasonId: string;
  clanId: string;
  members: { memberId: string; name: string }[];
  currentLeaderId?: string | null;
};

export function ClanLeaderPicker({ seasonId, clanId, members, currentLeaderId }: Props) {
  const id = useId();
  const [value, setValue] = useState(currentLeaderId ?? '');
  const { run, pending, formError } = useRunAction();
  const toast = useToast();
  if (members.length === 0) return <p className="text-xs text-slate-400">Inscreva membros primeiro.</p>;
  const name = members.find((m) => m.memberId === value)?.name ?? '';
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={id} className="sr-only">Líder do clã</label>
        <select id={id} className={`${inputCls} w-auto min-w-40`} value={value} onChange={(e) => setValue(e.target.value)}>
          <option value="">Selecione o líder...</option>
          {members.map((m) => (
            <option key={m.memberId} value={m.memberId}>{m.name}</option>
          ))}
        </select>
        <button
          type="button"
          className={btnRpg}
          disabled={pending || !value || value === currentLeaderId}
          onClick={() => run(() => assignLeaderAction({ seasonId, clanId, memberId: value }), () => toast(`${name} é o novo líder`, 'success'))}
        >
          {pending ? 'Salvando...' : 'Definir líder'}
        </button>
      </div>
      {formError ? <p role="alert" className="text-sm text-rose-300">{formError}</p> : null}
    </div>
  );
}
