import type { ReactNode, Ref } from 'react';

type Tone = 'pending' | 'deactivated' | 'info' | 'success';

const LOOK: Record<Tone, { cls: string; icon: ReactNode }> = {
  pending: {
    cls: 'border-amber-300 bg-amber-300/10 text-amber-100',
    icon: <path d="M8 3v5l3 2M8 1.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />,
  },
  deactivated: {
    cls: 'border-rose-400 bg-rose-400/10 text-rose-100',
    icon: <path d="M8 1.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM3.5 3.5l9 9" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />,
  },
  info: {
    cls: 'border-indigo-400 bg-indigo-400/10 text-indigo-100',
    icon: <path d="M8 7v4.5M8 4.5v.1M8 1.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />,
  },
  success: {
    cls: 'border-emerald-400 bg-emerald-400/10 text-emerald-100',
    icon: <path d="M3 3h8l2 2v8H5L3 11zM6 7h5M6 10h5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />,
  },
};

type Props = { tone: Tone; title: string; children?: ReactNode; titleRef?: Ref<HTMLParagraphElement>; noteRef?: Ref<HTMLDivElement> };

/** Aviso de conta: `role="alert"` só para conta desativada; os demais são `status`. Ícone + texto, nunca só cor. */
export function AuthNotice({ tone, title, children, titleRef, noteRef }: Props) {
  const l = LOOK[tone];
  return (
    <div ref={noteRef} role={tone === 'deactivated' ? 'alert' : 'status'} tabIndex={-1} className={`rounded-md border-2 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 ${l.cls}`}>
      <p ref={titleRef} tabIndex={-1} className="flex items-center gap-2 font-semibold focus-visible:outline-none">
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false" className="shrink-0">
          {l.icon}
        </svg>
        {title}
      </p>
      {children ? <div className="mt-1">{children}</div> : null}
    </div>
  );
}
