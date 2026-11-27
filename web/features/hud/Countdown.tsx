'use client';
import { useEffect, useState } from 'react';

export function describeRemaining(ms: number): string {
  if (ms <= 0) return 'encerrada';
  const m = Math.floor(ms / 60000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  if (d > 0) return `faltam ${d} ${d === 1 ? 'dia' : 'dias'} e ${h} h`;
  const mm = m % 60;
  return h > 0 ? `faltam ${h} h e ${mm} min` : `faltam ${mm} min`;
}

export function Countdown({ target, label = 'Fim da temporada' }: { target: string; label?: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  const end = new Date(target).getTime();
  const remaining = now == null ? null : end - now;
  const clock = (ms: number) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    const d = Math.floor(s / 86400);
    const hh = String(Math.floor((s % 86400) / 3600)).padStart(2, '0');
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${d}d ${hh}:${mm}:${ss}`;
  };
  return (
    <div className="text-xs text-slate-400">
      <span>{label}: </span>
      <time dateTime={target} aria-live="off" className="font-mono tabular-nums text-slate-100">
        {remaining == null ? '--' : clock(remaining)}
      </time>
      <span className="sr-only"> ({remaining == null ? '' : describeRemaining(remaining)})</span>
    </div>
  );
}
