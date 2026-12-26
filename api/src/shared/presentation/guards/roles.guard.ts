import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ForbiddenError } from '../../domain/errors/domain-error';
import { roleSatisfies, type UserRole } from '../../domain/roles';
import { ALLOW_DEMO_KEY, ROLES_KEY, type RequestWithAuth } from '../decorators/auth.decorators';

/**
 * RBAC global com hierarquia (R25): `@Roles('ORGANIZER')` tambem admite `ADMIN`.
 * Deny-by-default para `DEMO` (ADR 0009/0010): so passa em rota com `@AllowDemo()`, e ainda
 * precisa satisfazer `@Roles` (`DEMO` satisfaz `ORGANIZER`, nunca `ADMIN` nem `PARTICIPANT`).
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    const user = context.switchToHttp().getRequest<RequestWithAuth>().user;
    if (user?.role === 'DEMO') {
      const allowed = this.reflector.getAllAndOverride<boolean | undefined>(
        ALLOW_DEMO_KEY,
        targets,
      );
      if (allowed !== true) {
        throw new ForbiddenError(
          'DEMO_ACCOUNT_RESTRICTED',
          'This resource is not available to the demo account',
        );
      }
    }
    const roles = this.reflector.getAllAndOverride<UserRole[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles || roles.length === 0) return true;
    if (!user || !roles.some((required) => roleSatisfies(user.role, required))) {
      throw new ForbiddenError('FORBIDDEN_ROLE', 'Your role cannot perform this action');
    }
    return true;
  }
}
