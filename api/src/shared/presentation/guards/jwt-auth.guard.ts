import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ACCOUNT_ACCESS, type AccountAccess } from '../../application/ports/account-access.port';
import { TOKEN_VERIFIER, type TokenVerifier } from '../../application/ports/token-verifier.port';
import { UnauthorizedError } from '../../domain/errors/domain-error';
import { IS_PUBLIC_KEY, type RequestWithAuth } from '../decorators/auth.decorators';

/**
 * Autentica via `Authorization: Bearer` (ADR 0003) e confere a conta no banco a cada request
 * (ADR 0007): conta inexistente/nao ativa => 401 `ACCOUNT_INACTIVE`; o papel vem do banco.
 * Rotas `@Public()` passam direto.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(TOKEN_VERIFIER) private readonly verifier: TokenVerifier,
    @Inject(ACCOUNT_ACCESS) private readonly accounts: AccountAccess,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<RequestWithAuth>();
    const header = request.headers.authorization;
    const [scheme, token] = header?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedError('UNAUTHENTICATED', 'Missing bearer token');
    }
    const claims = this.verifier.verify(token);
    if (!claims) throw new UnauthorizedError('UNAUTHENTICATED', 'Invalid or expired token');
    const account = await this.accounts.resolve(claims.userId);
    if (account?.status !== 'ACTIVE') {
      throw new UnauthorizedError('ACCOUNT_INACTIVE', 'Account is not active');
    }
    request.user = { userId: claims.userId, role: account.role };
    return true;
  }
}
