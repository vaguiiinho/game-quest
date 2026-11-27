import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { TOKEN_VERIFIER, type TokenVerifier } from '../../application/ports/token-verifier.port';
import { UnauthorizedError } from '../../domain/errors/domain-error';
import { IS_PUBLIC_KEY, type RequestWithAuth } from '../decorators/auth.decorators';

/** Autentica via `Authorization: Bearer` (ADR 0003). Rotas `@Public()` passam direto. */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(TOKEN_VERIFIER) private readonly verifier: TokenVerifier,
  ) {}

  canActivate(context: ExecutionContext): boolean {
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
    const user = this.verifier.verify(token);
    if (!user) throw new UnauthorizedError('UNAUTHENTICATED', 'Invalid or expired token');
    request.user = user;
    return true;
  }
}
