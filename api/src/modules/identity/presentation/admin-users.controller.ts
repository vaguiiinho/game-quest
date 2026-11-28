import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../../shared/application/ports/token-verifier.port';
import { CurrentUser, Roles } from '../../../shared/presentation/decorators/auth.decorators';
import {
  ApproveUserOutput,
  ApproveUserUseCase,
} from '../application/use-cases/approve-user.use-case';
import {
  ChangeUserRoleOutput,
  ChangeUserRoleUseCase,
} from '../application/use-cases/change-user-role.use-case';
import {
  DeactivateUserOutput,
  DeactivateUserUseCase,
} from '../application/use-cases/deactivate-user.use-case';
import { ListUsersOutput, ListUsersUseCase } from '../application/use-cases/list-users.use-case';
import { ChangeUserRoleDto, ListUsersQueryDto } from './admin-users.dto';

/** Gestao de contas (V1.1): so `ADMIN` (R23/R24). */
@Roles('ADMIN')
@Controller('admin/users')
export class AdminUsersController {
  constructor(
    private readonly listUsers: ListUsersUseCase,
    private readonly approveUser: ApproveUserUseCase,
    private readonly deactivateUser: DeactivateUserUseCase,
    private readonly changeUserRole: ChangeUserRoleUseCase,
  ) {}

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListUsersQueryDto,
  ): Promise<ListUsersOutput> {
    return this.listUsers.execute({
      actorId: user.userId,
      status: query.status,
      role: query.role,
      query: query.q,
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  @Post(':userId/approve')
  @HttpCode(200)
  approve(
    @CurrentUser() user: AuthenticatedUser,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<ApproveUserOutput> {
    return this.approveUser.execute({ actorId: user.userId, userId });
  }

  @Post(':userId/deactivate')
  @HttpCode(200)
  deactivate(
    @CurrentUser() user: AuthenticatedUser,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<DeactivateUserOutput> {
    return this.deactivateUser.execute({ actorId: user.userId, userId });
  }

  @Patch(':userId/role')
  changeRole(
    @CurrentUser() user: AuthenticatedUser,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() body: ChangeUserRoleDto,
  ): Promise<ChangeUserRoleOutput> {
    return this.changeUserRole.execute({ actorId: user.userId, userId, role: body.role });
  }
}
