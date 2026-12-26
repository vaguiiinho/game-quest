import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../../shared/application/ports/token-verifier.port';
import {
  AllowDemo,
  CurrentUser,
  Roles,
} from '../../../shared/presentation/decorators/auth.decorators';
import { SeasonScopeGuard } from '../../../shared/presentation/guards/season-scope.guard';
import { AdjustXpOutput, AdjustXpUseCase } from '../application/use-cases/adjust-xp.use-case';
import {
  AssignWeeklyLeaderOutput,
  AssignWeeklyLeaderUseCase,
} from '../application/use-cases/assign-weekly-leader.use-case';
import {
  GetLeaderboardOutput,
  GetLeaderboardUseCase,
} from '../application/use-cases/get-leaderboard.use-case';
import {
  GetPlayerProgressOutput,
  GetPlayerProgressUseCase,
} from '../application/use-cases/get-player-progress.use-case';
import {
  GetXpLedgerOutput,
  GetXpLedgerUseCase,
} from '../application/use-cases/get-xp-ledger.use-case';
import {
  GrantRecognitionTokenOutput,
  GrantRecognitionTokenUseCase,
} from '../application/use-cases/grant-recognition-token.use-case';
import {
  AdjustXpDto,
  AssignLeaderDto,
  LedgerQueryDto,
  RecognitionTokenDto,
} from './progression.dto';

@Controller('seasons/:seasonId')
@UseGuards(SeasonScopeGuard)
export class ProgressionController {
  constructor(
    private readonly getLeaderboard: GetLeaderboardUseCase,
    private readonly getProgress: GetPlayerProgressUseCase,
    private readonly getLedger: GetXpLedgerUseCase,
    private readonly adjustXp: AdjustXpUseCase,
    private readonly grantToken: GrantRecognitionTokenUseCase,
    private readonly assignLeader: AssignWeeklyLeaderUseCase,
  ) {}

  @AllowDemo()
  @Get('leaderboard')
  leaderboard(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seasonId', ParseUUIDPipe) seasonId: string,
  ): Promise<GetLeaderboardOutput> {
    return this.getLeaderboard.execute({ actorId: user.userId, seasonId });
  }

  @Get('me/progress')
  @Roles('PARTICIPANT')
  progress(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seasonId', ParseUUIDPipe) seasonId: string,
  ): Promise<GetPlayerProgressOutput> {
    return this.getProgress.execute({ actorId: user.userId, seasonId });
  }

  @AllowDemo()
  @Get('ledger')
  ledger(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seasonId', ParseUUIDPipe) seasonId: string,
    @Query() query: LedgerQueryDto,
  ): Promise<GetXpLedgerOutput> {
    return this.getLedger.execute({ actorId: user.userId, seasonId, ...query });
  }

  @AllowDemo()
  @Post('xp-adjustments')
  @Roles('ORGANIZER')
  adjust(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seasonId', ParseUUIDPipe) seasonId: string,
    @Body() body: AdjustXpDto,
  ): Promise<AdjustXpOutput> {
    return this.adjustXp.execute({ ...body, actorId: user.userId, seasonId });
  }

  @Post('recognition-tokens')
  @Roles('PARTICIPANT')
  recognitionToken(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seasonId', ParseUUIDPipe) seasonId: string,
    @Body() body: RecognitionTokenDto,
  ): Promise<GrantRecognitionTokenOutput> {
    return this.grantToken.execute({ ...body, actorId: user.userId, seasonId });
  }

  @AllowDemo()
  @Post('clans/:clanId/leader')
  @HttpCode(200)
  @Roles('ORGANIZER')
  leader(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seasonId', ParseUUIDPipe) seasonId: string,
    @Param('clanId', ParseUUIDPipe) clanId: string,
    @Body() body: AssignLeaderDto,
  ): Promise<AssignWeeklyLeaderOutput> {
    return this.assignLeader.execute({
      actorId: user.userId,
      seasonId,
      clanId,
      memberId: body.memberId,
    });
  }
}
