'use client';
import { StateBlock } from '@/components/ui-rpg/StateBlock';

export default function UsersError({ reset }: { error: Error; reset: () => void }) {
  return <StateBlock kind="error" title="Não foi possível carregar os usuários." onRetry={reset} />;
}
