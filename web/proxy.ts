import { NextResponse, type NextRequest } from 'next/server';
import { decodeJwtClaims } from '@/lib/jwt';

const PUBLIC_PATHS = ['/login', '/register'];

export function resolveRedirect(pathname: string, token: string | undefined): string | null {
  const claims = decodeJwtClaims(token);
  const home = claims?.role === 'ORGANIZER' ? '/organizer/seasons' : '/seasons';
  const isPublic = PUBLIC_PATHS.includes(pathname);

  if (!claims) return isPublic ? null : '/login';
  if (isPublic || pathname === '/') return home;
  if (pathname.startsWith('/organizer') && claims.role !== 'ORGANIZER') return '/seasons';
  if (claims.role === 'ORGANIZER' && (pathname === '/seasons' || pathname.startsWith('/s/'))) return '/organizer/seasons';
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
