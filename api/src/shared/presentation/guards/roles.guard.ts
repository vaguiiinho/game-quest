import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ForbiddenError } from '../../domain/errors/domain-error';
import type { UserRole } from '../../domain/roles';
import { ROLES_KEY, type RequestWithAuth } from '../decorators/auth.decorators';

/** RBAC global: `@Roles('ORGANIZER')` restringe pelo papel do JWT. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<UserRole[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles || roles.length === 0) return true;
    const user = context.switchToHttp().getRequest<RequestWithAuth>().user;
    if (!user || !roles.includes(user.role)) {
      throw new ForbiddenError('FORBIDDEN_ROLE', 'Your role cannot perform this action');
    }
    return true;
  }
}
