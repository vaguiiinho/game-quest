'use client';
import { StateBlock } from '@/components/ui-rpg/StateBlock';
import { messageForCode } from '@/lib/errors/messages';

export default function AppError({ error, reset }: { error: Error & { code?: string }; reset: () => void }) {
  const code = (error as { code?: string }).code;
  return <StateBlock kind="error" title="Algo deu errado" description={code ? messageForCode(code) : 'Não foi possível carregar esta página.'} onRetry={reset} />;
}
