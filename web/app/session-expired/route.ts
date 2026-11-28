import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE } from '@/lib/session';

/** Limpa o cookie de uma sessão revogada (conta desativada) e volta ao login. Cookies só mudam aqui, não em RSC. */
export function GET(request: NextRequest) {
  const reason = request.nextUrl.searchParams.get('reason');
  const target = new URL(reason === 'inactive' ? '/login?reason=inactive' : '/login', request.url);
  const res = NextResponse.redirect(target);
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
