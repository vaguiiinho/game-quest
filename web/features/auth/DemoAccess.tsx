/**
 * Credenciais públicas da conta demo (V1.4, ADR 0009). Devem ser iguais aos secrets
 * SEED_DEMO_EMAIL / SEED_DEMO_PASSWORD do environment `production` (workflow reset-demo.yml).
 */
export const DEMO_ACCOUNT = { email: 'demo@gamequest.kangaroo-tech.net', password: 'demo2026' } as const;

/** Mesmo horário do cron do reset-demo.yml (06:00 UTC). */
export const DEMO_RESET_TIME = '03:00 (horário de Brasília)';

/** Instruções da conta demo na tela de login (Server Component). */
export function DemoAccess() {
  return (
    <section aria-labelledby="demo-access-title" className="mt-6 rounded-md border-2 border-indigo-400 bg-indigo-400/10 px-3 py-3 text-sm text-indigo-100">
      <h2 id="demo-access-title" className="flex items-center gap-2 font-semibold">
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false" className="shrink-0">
          <path d="M8 7v4.5M8 4.5v.1M8 1.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
        Quer só testar? Use a conta demo
      </h2>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt className="text-indigo-200">E-mail</dt>
        <dd className="min-w-0 break-all font-mono select-all">{DEMO_ACCOUNT.email}</dd>
        <dt className="text-indigo-200">Senha</dt>
        <dd className="font-mono select-all">{DEMO_ACCOUNT.password}</dd>
      </dl>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-indigo-100/90">
        <li>
          Teste o painel do organizador com participantes fictícios: temporadas, clãs, missões, avaliações e XP. O editor de
          avatar vem com todos os itens liberados.
        </li>
        <li>
          Os dados da conta demo são apagados todo dia às {DEMO_RESET_TIME} e a conta volta ao estado inicial. Quem estiver
          conectado precisa entrar de novo.
        </li>
      </ul>
    </section>
  );
}
