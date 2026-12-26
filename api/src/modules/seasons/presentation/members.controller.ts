import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { IsOptional, IsUUID } from 'class-validator';
import type { AuthenticatedUser } from '../../../shared/application/ports/token-verifier.port';
import {
  AllowDemo,
  CurrentUser,
  Roles,
} from '../../../shared/presentation/decorators/auth.decorators';
import { SeasonScopeGuard } from '../../../shared/presentation/guards/season-scope.guard';
import {
  EnrollMemberOutput,
  EnrollMemberUseCase,
} from '../application/use-cases/enroll-member.use-case';
import {
  ListMembersOutput,
  ListMembersUseCase,
} from '../application/use-cases/list-members.use-case';
import {
  RemoveMemberOutput,
  RemoveMemberUseCase,
} from '../application/use-cases/remove-member.use-case';
import { EnrollMemberDto } from './seasons.dto';

class ListMembersQuery {
  @IsOptional() @IsUUID('4') clanId?: string;
}

@Controller()
export class MembersController {
  constructor(
    private readonly listMembers: ListMembersUseCase,
    private readonly enrollMember: EnrollMemberUseCase,
    private readonly removeMember: RemoveMemberUseCase,
  ) {}

  @AllowDemo()
  @Get('seasons/:seasonId/members')
  @UseGuards(SeasonScopeGuard)
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seasonId', ParseUUIDPipe) seasonId: string,
    @Query() query: ListMembersQuery,
  ): Promise<ListMembersOutput> {
    return this.listMembers.execute({ actorId: user.userId, seasonId, clanId: query.clanId });
  }

  @AllowDemo()
  @Post('seasons/:seasonId/members')
  @Roles('ORGANIZER')
  @UseGuards(SeasonScopeGuard)
  enroll(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seasonId', ParseUUIDPipe) seasonId: string,
    @Body() body: EnrollMemberDto,
  ): Promise<EnrollMemberOutput> {
    return this.enrollMember.execute({ ...body, actorId: user.userId, seasonId });
  }

  @AllowDemo()
  @Delete('members/:memberId')
  @Roles('ORGANIZER')
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('memberId', ParseUUIDPipe) memberId: string,
  ): Promise<RemoveMemberOutput> {
    return this.removeMember.execute({ actorId: user.userId, memberId });
  }
}
