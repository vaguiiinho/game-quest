import 'server-only';
import { redirect } from 'next/navigation';

/** Códigos 401 que indicam sessão revogada (conta inativa): o cookie precisa ser limpo. */
const REVOKED_CODES = ['ACCOUNT_INACTIVE', 'UNAUTHENTICATED'];

/**
 * 401 em Server Component/Action: Server Components não podem alterar cookies, então sessões revogadas
 * passam pela rota `/session-expired`, que limpa o cookie e vai para `/login?reason=inactive`
 * (sem isso o proxy mandaria o usuário de volta para `/home`, em loop).
 */
export function redirectUnauthorized(code?: string): never {
  if (code && REVOKED_CODES.includes(code)) redirect('/session-expired?reason=inactive');
  redirect('/login');
}
