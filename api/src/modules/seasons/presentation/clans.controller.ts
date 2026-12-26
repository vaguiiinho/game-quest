import { Body, Controller, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import type { AuthenticatedUser } from '../../../shared/application/ports/token-verifier.port';
import {
  AllowDemo,
  CurrentUser,
  Roles,
} from '../../../shared/presentation/decorators/auth.decorators';
import { SeasonScopeGuard } from '../../../shared/presentation/guards/season-scope.guard';
import { CreateClanOutput, CreateClanUseCase } from '../application/use-cases/create-clan.use-case';
import { UpdateClanOutput, UpdateClanUseCase } from '../application/use-cases/update-clan.use-case';
import {
  RequestCrestUploadOutput,
  RequestCrestUploadUseCase,
} from '../application/use-cases/request-crest-upload.use-case';
import { CreateClanDto, CrestUploadDto, UpdateClanDto } from './seasons.dto';

@Controller()
@Roles('ORGANIZER')
export class ClansController {
  constructor(
    private readonly createClan: CreateClanUseCase,
    private readonly updateClan: UpdateClanUseCase,
    private readonly requestCrestUpload: RequestCrestUploadUseCase,
  ) {}

  @AllowDemo()
  @Post('seasons/:seasonId/clans')
  @UseGuards(SeasonScopeGuard)
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seasonId', ParseUUIDPipe) seasonId: string,
    @Body() body: CreateClanDto,
  ): Promise<CreateClanOutput> {
    return this.createClan.execute({ ...body, actorId: user.userId, seasonId });
  }

  @Post('seasons/:seasonId/crest-uploads')
  @UseGuards(SeasonScopeGuard)
  crestUpload(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seasonId', ParseUUIDPipe) seasonId: string,
    @Body() body: CrestUploadDto,
  ): Promise<RequestCrestUploadOutput> {
    return this.requestCrestUpload.execute({ ...body, actorId: user.userId, seasonId });
  }

  @AllowDemo()
  @Patch('clans/:clanId')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('clanId', ParseUUIDPipe) clanId: string,
    @Body() body: UpdateClanDto,
  ): Promise<UpdateClanOutput> {
    return this.updateClan.execute({ ...body, actorId: user.userId, clanId });
  }
}
