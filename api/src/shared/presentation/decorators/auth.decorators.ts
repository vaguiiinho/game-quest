import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../../application/ports/token-verifier.port';
import type { SeasonRole, UserRole } from '../../domain/roles';

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES_KEY = 'roles';
export const ALLOW_DEMO_KEY = 'allowDemo';

export type RequestWithAuth = Request & { user?: AuthenticatedUser; seasonRole?: SeasonRole };

/** Rota sem autenticacao. */
export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(IS_PUBLIC_KEY, true);

/**
 * Libera a rota para a conta `DEMO` (V1.4, ADR 0009). Sem este decorator, toda rota autenticada
 * recusa `DEMO` (deny-by-default). Allowlist fechada e travada por teste de inventario.
 */
export const AllowDemo = (): MethodDecorator & ClassDecorator => SetMetadata(ALLOW_DEMO_KEY, true);

/** Restringe a rota a papeis globais (RolesGuard). */
export const Roles = (...roles: UserRole[]): MethodDecorator & ClassDecorator =>
  SetMetadata(ROLES_KEY, roles);

/** Usuario autenticado injetado pelo JwtAuthGuard. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const request = ctx.switchToHttp().getRequest<RequestWithAuth>();
    return request.user as AuthenticatedUser;
  },
);
