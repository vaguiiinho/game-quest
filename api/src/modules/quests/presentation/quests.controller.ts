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
  CreateQuestOutput,
  CreateQuestUseCase,
} from '../application/use-cases/create-quest.use-case';
import { GetQuestOutput, GetQuestUseCase } from '../application/use-cases/get-quest.use-case';
import { ListQuestsOutput, ListQuestsUseCase } from '../application/use-cases/list-quests.use-case';
import {
  PublishQuestOutput,
  PublishQuestUseCase,
} from '../application/use-cases/publish-quest.use-case';
import {
  UpdateQuestOutput,
  UpdateQuestUseCase,
} from '../application/use-cases/update-quest.use-case';
import { CreateQuestDto, ListQuestsQuery, UpdateQuestDto } from './quests.dto';

@Controller()
export class QuestsController {
  constructor(
    private readonly listQuests: ListQuestsUseCase,
    private readonly createQuest: CreateQuestUseCase,
    private readonly getQuest: GetQuestUseCase,
    private readonly updateQuest: UpdateQuestUseCase,
    private readonly publishQuest: PublishQuestUseCase,
  ) {}

  @AllowDemo()
  @Get('seasons/:seasonId/quests')
  @UseGuards(SeasonScopeGuard)
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seasonId', ParseUUIDPipe) seasonId: string,
    @Query() query: ListQuestsQuery,
  ): Promise<ListQuestsOutput> {
    return this.listQuests.execute({ actorId: user.userId, seasonId, scope: query.scope });
  }

  @AllowDemo()
  @Post('seasons/:seasonId/quests')
  @Roles('ORGANIZER')
  @UseGuards(SeasonScopeGuard)
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seasonId', ParseUUIDPipe) seasonId: string,
    @Body() body: CreateQuestDto,
  ): Promise<CreateQuestOutput> {
    return this.createQuest.execute({ ...body, actorId: user.userId, seasonId });
  }

  @AllowDemo()
  @Get('quests/:questId')
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('questId', ParseUUIDPipe) questId: string,
  ): Promise<GetQuestOutput> {
    return this.getQuest.execute({ actorId: user.userId, questId });
  }

  @AllowDemo()
  @Patch('quests/:questId')
  @Roles('ORGANIZER')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('questId', ParseUUIDPipe) questId: string,
    @Body() body: UpdateQuestDto,
  ): Promise<UpdateQuestOutput> {
    return this.updateQuest.execute({ ...body, actorId: user.userId, questId });
  }

  @AllowDemo()
  @Post('quests/:questId/publish')
  @HttpCode(200)
  @Roles('ORGANIZER')
  publish(
    @CurrentUser() user: AuthenticatedUser,
    @Param('questId', ParseUUIDPipe) questId: string,
  ): Promise<PublishQuestOutput> {
    return this.publishQuest.execute({ actorId: user.userId, questId });
  }
}
