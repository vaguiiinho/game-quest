import type { ReactNode } from 'react';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main id="conteudo" className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4 py-8">
      <div className="rounded-md border-2 border-slate-600 bg-slate-900 p-6">
        <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" className="mx-auto">
          <path d="M24 3 40 9v14c0 10-7 18-16 22C15 41 8 33 8 23V9z" fill="#1E293B" stroke="#FBBF24" strokeWidth="2.5" />
          <path d="M24 12v22M18 18h12" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" />
        </svg>
        <p className="mb-4 mt-2 text-center font-display text-2xl font-bold tracking-wide text-amber-300">Game Quest</p>
        {children}
      </div>
    </main>
  );
}
