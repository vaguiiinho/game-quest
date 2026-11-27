import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import { SEASON_ACCESS, type SeasonAccess } from '../../application/ports/season-access.port';
import { ForbiddenError, NotFoundError } from '../../domain/errors/domain-error';
import { UniqueEntityId } from '../../domain/value-objects/unique-entity-id.vo';
import type { RequestWithAuth } from '../decorators/auth.decorators';

/** Resolve o `SeasonRole` por `:seasonId` (R2). 404 se nao existe, 403 se sem escopo. */
@Injectable()
export class SeasonScopeGuard implements CanActivate {
  constructor(@Inject(SEASON_ACCESS) private readonly access: SeasonAccess) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithAuth>();
    const seasonId = (request.params as Record<string, string | undefined>).seasonId;
    if (!UniqueEntityId.isValid(seasonId))
      throw new BadRequestException('seasonId must be a UUID v4');
    const user = request.user;
    if (!user)
      throw new ForbiddenError('FORBIDDEN_SEASON_SCOPE', 'Not authenticated for this season');

    const { exists, role } = await this.access.resolve(user.userId, seasonId.toLowerCase());
    if (!exists) throw new NotFoundError('SEASON_NOT_FOUND', 'Season not found');
    if (!role)
      throw new ForbiddenError('FORBIDDEN_SEASON_SCOPE', 'You have no access to this season');
    request.seasonRole = role;
    return true;
  }
}
