import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard, type ThrottlerRequest } from '@nestjs/throttler';
import type { RequestWithAuth } from '../decorators/auth.decorators';

/** Escritas por minuto, somando todos os visitantes da conta demo. */
export const DEMO_WRITES_PER_MINUTE = 30;

const READ_METHODS = ['GET', 'HEAD', 'OPTIONS'];

/**
 * Teto global de escrita da conta `DEMO` (ADR 0010). A senha e publica: sem isso, um script
 * acumularia linhas ate o reset diario estourar o timeout. Roda depois do `JwtAuthGuard`/`RolesGuard`.
 */
@Injectable()
export class DemoWriteThrottlerGuard extends ThrottlerGuard {
  override canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return Promise.resolve(true);
    const { user, method } = context.switchToHttp().getRequest<RequestWithAuth>();
    if (user?.role !== 'DEMO' || READ_METHODS.includes(method)) return Promise.resolve(true);
    return super.canActivate(context);
  }

  protected override handleRequest(request: ThrottlerRequest): Promise<boolean> {
    return super.handleRequest({ ...request, limit: DEMO_WRITES_PER_MINUTE });
  }

  /** Um unico contador para a conta, nao por rota nem por IP. */
  protected override generateKey(): string {
    return 'demo-writes';
  }
}
