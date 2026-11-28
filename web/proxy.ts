import { NextResponse, type NextRequest } from 'next/server';
import { decodeJwtClaims } from '@/lib/jwt';

const PUBLIC_PATHS = ['/login', '/register'];
/** Rota que limpa o cookie de sessão revogada (ver `app/session-expired/route.ts`). */
const SESSION_EXPIRED_PATH = '/session-expired';

/**
 * Só autenticação (D15): o roteamento por papel acontece nos layouts server via `getMe()`,
 * porque o claim `role` do JWT pode ficar desatualizado após promoção/rebaixamento.
 */
export function resolveRedirect(pathname: string, token: string | undefined): string | null {
  if (pathname === SESSION_EXPIRED_PATH) return null;
  const claims = decodeJwtClaims(token);
  const isPublic = PUBLIC_PATHS.includes(pathname);

  if (!claims) return isPublic ? null : '/login';
  if (isPublic || pathname === '/') return '/home';
  return null;
}

/** Apenas UX: a autorização real é da API (ADR 0003). */
export function proxy(request: NextRequest) {
  const target = resolveRedirect(request.nextUrl.pathname, request.cookies.get('gq_token')?.value);
  if (!target) return NextResponse.next();
  return NextResponse.redirect(new URL(target, request.url));
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/).*)'],
};
