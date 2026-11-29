import { Body, Controller, Get, HttpCode, Put } from '@nestjs/common';
import type { AuthenticatedUser } from '../../../shared/application/ports/token-verifier.port';
import { AllowDemo, CurrentUser } from '../../../shared/presentation/decorators/auth.decorators';
import {
  GetAvatarCatalogOutput,
  GetAvatarCatalogUseCase,
} from '../application/use-cases/get-avatar-catalog.use-case';
import {
  UpdateAvatarOutput,
  UpdateAvatarUseCase,
} from '../application/use-cases/update-avatar.use-case';
import { UpdateAvatarDto } from './avatars.dto';

@Controller()
export class AvatarsController {
  constructor(
    private readonly getCatalog: GetAvatarCatalogUseCase,
    private readonly updateAvatar: UpdateAvatarUseCase,
  ) {}

  @Get('avatars/catalog')
  @AllowDemo()
  catalog(@CurrentUser() user: AuthenticatedUser): Promise<GetAvatarCatalogOutput> {
    return this.getCatalog.execute({ actorId: user.userId });
  }

  @Put('me/avatar')
  @AllowDemo()
  @HttpCode(200)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: UpdateAvatarDto,
  ): Promise<UpdateAvatarOutput> {
    return this.updateAvatar.execute({ ...body, actorId: user.userId });
  }
}
