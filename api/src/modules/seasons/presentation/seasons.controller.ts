import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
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
  ActivateSeasonOutput,
  ActivateSeasonUseCase,
} from '../application/use-cases/activate-season.use-case';
import {
  CloseSeasonOutput,
  CloseSeasonUseCase,
} from '../application/use-cases/close-season.use-case';
import {
  CreateSeasonOutput,
  CreateSeasonUseCase,
} from '../application/use-cases/create-season.use-case';
import {
  GetSeasonResultsOutput,
  GetSeasonResultsUseCase,
} from '../application/use-cases/get-season-results.use-case';
import { GetSeasonOutput, GetSeasonUseCase } from '../application/use-cases/get-season.use-case';
import {
  ListSeasonsOutput,
  ListSeasonsUseCase,
} from '../application/use-cases/list-seasons.use-case';
import {
  UpdateSeasonOutput,
  UpdateSeasonUseCase,
} from '../application/use-cases/update-season.use-case';
import { CreateSeasonDto, UpdateSeasonDto } from './seasons.dto';

@Controller('seasons')
export class SeasonsController {
  constructor(
    private readonly listSeasons: ListSeasonsUseCase,
    private readonly createSeason: CreateSeasonUseCase,
    private readonly getSeason: GetSeasonUseCase,
    private readonly updateSeason: UpdateSeasonUseCase,
    private readonly activateSeason: ActivateSeasonUseCase,
    private readonly closeSeason: CloseSeasonUseCase,
    private readonly getResults: GetSeasonResultsUseCase,
  ) {}

  @AllowDemo()
  @Get()
  list(@CurrentUser() user: AuthenticatedUser): Promise<ListSeasonsOutput> {
    return this.listSeasons.execute({ actorId: user.userId });
  }

  @AllowDemo()
  @Post()
  @Roles('ORGANIZER')
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateSeasonDto,
  ): Promise<CreateSeasonOutput> {
    return this.createSeason.execute({ ...body, actorId: user.userId });
  }

  @AllowDemo()
  @Get(':seasonId')
  @UseGuards(SeasonScopeGuard)
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seasonId', ParseUUIDPipe) seasonId: string,
  ): Promise<GetSeasonOutput> {
    return this.getSeason.execute({ actorId: user.userId, seasonId });
  }

  @AllowDemo()
  @Patch(':seasonId')
  @Roles('ORGANIZER')
  @UseGuards(SeasonScopeGuard)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seasonId', ParseUUIDPipe) seasonId: string,
    @Body() body: UpdateSeasonDto,
  ): Promise<UpdateSeasonOutput> {
    return this.updateSeason.execute({ ...body, actorId: user.userId, seasonId });
  }

  @AllowDemo()
  @Post(':seasonId/activate')
  @HttpCode(200)
  @Roles('ORGANIZER')
  @UseGuards(SeasonScopeGuard)
  activate(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seasonId', ParseUUIDPipe) seasonId: string,
  ): Promise<ActivateSeasonOutput> {
    return this.activateSeason.execute({ actorId: user.userId, seasonId });
  }

  @AllowDemo()
  @Post(':seasonId/close')
  @HttpCode(200)
  @Roles('ORGANIZER')
  @UseGuards(SeasonScopeGuard)
  close(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seasonId', ParseUUIDPipe) seasonId: string,
  ): Promise<CloseSeasonOutput> {
    return this.closeSeason.execute({ actorId: user.userId, seasonId });
  }

  @AllowDemo()
  @Get(':seasonId/results')
  @UseGuards(SeasonScopeGuard)
  results(
    @CurrentUser() user: AuthenticatedUser,
    @Param('seasonId', ParseUUIDPipe) seasonId: string,
  ): Promise<GetSeasonResultsOutput> {
    return this.getResults.execute({ actorId: user.userId, seasonId });
  }
}
