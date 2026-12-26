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
import {
  ApproveSubmissionOutput,
  ApproveSubmissionUseCase,
} from '../application/use-cases/approve-submission.use-case';
import {
  IssueRedCardOutput,
  IssueRedCardUseCase,
} from '../application/use-cases/issue-red-card.use-case';
import {
  IssueYellowCardOutput,
  IssueYellowCardUseCase,
} from '../application/use-cases/issue-yellow-card.use-case';
import {
  ListMemberCardsOutput,
  ListMemberCardsUseCase,
} from '../application/use-cases/list-member-cards.use-case';
import {
  ListPendingSubmissionsOutput,
  ListPendingSubmissionsUseCase,
} from '../application/use-cases/list-pending-submissions.use-case';
import {
  RejectSubmissionOutput,
  RejectSubmissionUseCase,
} from '../application/use-cases/reject-submission.use-case';
import {
  ApproveSubmissionDto,
  CardsQuery,
  IssueCardDto,
  PendingQuery,
  RejectSubmissionDto,
} from './arbitration.dto';

@Controller()
export class ArbitrationController {
  constructor(
    private readonly listPending: ListPendingSubmissionsUseCase,
    private readonly approve: ApproveSubmissionUseCase,
    private readonly reject: RejectSubmissionUseCase,
    private readonly issueYellow: IssueYellowCardUseCase,
    private readonly issueRed: IssueRedCardUseCase,
    private readonly listCards: ListMemberCardsUseCase,
  ) {}

  @AllowDemo()
  @Get('seasons/:seasonId/submissions/pending')
  @Roles('ORGANIZER')
  @UseGuards(SeasonScopeGuard)
  pending(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seasonId', ParseUUIDPipe) seasonId: string,
    @Query() query: PendingQuery,
  ): Promise<ListPendingSubmissionsOutput> {
    return this.listPending.execute({ actorId: user.userId, seasonId, ...query });
  }

  @AllowDemo()
  @Post('submissions/:submissionId/approve')
  @HttpCode(200)
  @Roles('ORGANIZER')
  approveSubmission(
    @CurrentUser() user: AuthenticatedUser,
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @Body() body: ApproveSubmissionDto,
  ): Promise<ApproveSubmissionOutput> {
    return this.approve.execute({ ...body, actorId: user.userId, submissionId });
  }

  @AllowDemo()
  @Post('submissions/:submissionId/reject')
  @HttpCode(200)
  @Roles('ORGANIZER')
  rejectSubmission(
    @CurrentUser() user: AuthenticatedUser,
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @Body() body: RejectSubmissionDto,
  ): Promise<RejectSubmissionOutput> {
    return this.reject.execute({ ...body, actorId: user.userId, submissionId });
  }

  @AllowDemo()
  @Post('seasons/:seasonId/cards')
  @Roles('ORGANIZER')
  @UseGuards(SeasonScopeGuard)
  issueCard(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seasonId', ParseUUIDPipe) seasonId: string,
    @Body() body: IssueCardDto,
  ): Promise<IssueYellowCardOutput | IssueRedCardOutput> {
    const base = { actorId: user.userId, seasonId, memberId: body.memberId, reason: body.reason };
    return body.type === 'YELLOW'
      ? this.issueYellow.execute(base)
      : this.issueRed.execute({ ...base, suspendedUntil: body.suspendedUntil ?? '' });
  }

  @AllowDemo()
  @Get('seasons/:seasonId/cards')
  @UseGuards(SeasonScopeGuard)
  cards(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seasonId', ParseUUIDPipe) seasonId: string,
    @Query() query: CardsQuery,
  ): Promise<ListMemberCardsOutput> {
    return this.listCards.execute({ actorId: user.userId, seasonId, memberId: query.memberId });
  }
}
