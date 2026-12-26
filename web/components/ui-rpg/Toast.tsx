'use client';
import { createContext, use, useCallback, useRef, useState, type ReactNode } from 'react';

type Toast = { id: number; text: string; tone: 'success' | 'error' | 'info' };
const ToastContext = createContext<(text: string, tone?: Toast['tone']) => void>(() => {});

export function useToast() {
  return use(ToastContext);
}

/** Toasts empilhados: role=status (sucesso/info) e role=alert (erro); permanecem 7s, pausam no hover/foco. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const seq = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const remove = useCallback((id: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setItems((l) => l.filter((t) => t.id !== id));
  }, []);
  const arm = useCallback((id: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.set(id, setTimeout(() => remove(id), 7000));
  }, [remove]);
  const push = useCallback(
    (text: string, tone: Toast['tone'] = 'info') => {
      const id = ++seq.current;
      setItems((l) => [...l.slice(-3), { id, text, tone }]);
      arm(id);
    },
    [arm],
  );
  const tones = { success: 'border-emerald-400', error: 'border-rose-500', info: 'border-indigo-400' } as const;

  return (
    <ToastContext value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
        {items.map((t) => (
          <div
            key={t.id}
            role={t.tone === 'error' ? 'alert' : 'status'}
            onMouseEnter={() => clearTimeout(timers.current.get(t.id))}
            onMouseLeave={() => arm(t.id)}
            onFocus={() => clearTimeout(timers.current.get(t.id))}
            onBlur={() => arm(t.id)}
            className={`pointer-events-auto flex items-start justify-between gap-2 rounded-md border-2 bg-slate-900 px-3 py-2 text-sm shadow-lg ${tones[t.tone]}`}
          >
            <span>{t.text}</span>
            <button type="button" aria-label="Dispensar" onClick={() => remove(t.id)} className="min-h-6 min-w-6 text-slate-400 hover:text-slate-100">
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext>
  );
}
