import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import type { AuthenticatedUser } from '../../../shared/application/ports/token-verifier.port';
import {
  AllowDemo,
  CurrentUser,
  Roles,
} from '../../../shared/presentation/decorators/auth.decorators';
import { GetQuestUseCase } from '../application/use-cases/get-quest.use-case';
import {
  GetSubmissionOutput,
  GetSubmissionUseCase,
} from '../application/use-cases/get-submission.use-case';
import {
  RequestEvidenceUploadOutput,
  RequestEvidenceUploadUseCase,
} from '../application/use-cases/request-evidence-upload.use-case';
import { SubmitClanQuestUseCase } from '../application/use-cases/submit-clan-quest.use-case';
import { SubmitIndividualQuestUseCase } from '../application/use-cases/submit-individual-quest.use-case';
import type { SubmitQuestOutput } from '../application/submit-quest';
import { EvidenceUploadDto, SubmitQuestDto } from './quests.dto';

@Controller()
export class SubmissionsController {
  constructor(
    private readonly getQuest: GetQuestUseCase,
    private readonly submitIndividual: SubmitIndividualQuestUseCase,
    private readonly submitClan: SubmitClanQuestUseCase,
    private readonly getSubmission: GetSubmissionUseCase,
    private readonly requestUpload: RequestEvidenceUploadUseCase,
  ) {}

  @Post('quests/:questId/evidence-uploads')
  @Roles('PARTICIPANT')
  requestEvidenceUpload(
    @CurrentUser() user: AuthenticatedUser,
    @Param('questId', ParseUUIDPipe) questId: string,
    @Body() body: EvidenceUploadDto,
  ): Promise<RequestEvidenceUploadOutput> {
    return this.requestUpload.execute({ ...body, actorId: user.userId, questId });
  }

  /** O controller escolhe o use case pelo `scope` da missao. */
  @Post('quests/:questId/submissions')
  @Roles('PARTICIPANT')
  async submit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('questId', ParseUUIDPipe) questId: string,
    @Body() body: SubmitQuestDto,
  ): Promise<SubmitQuestOutput> {
    const quest = await this.getQuest.execute({ actorId: user.userId, questId });
    const input = { ...body, actorId: user.userId, questId };
    return quest.scope === 'CLAN_COLLECTIVE'
      ? this.submitClan.execute(input)
      : this.submitIndividual.execute(input);
  }

  @AllowDemo()
  @Get('submissions/:submissionId')
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
  ): Promise<GetSubmissionOutput> {
    return this.getSubmission.execute({ actorId: user.userId, submissionId });
  }
}
