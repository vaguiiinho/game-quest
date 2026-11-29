import { Controller, Get } from '@nestjs/common';
import type { AuthenticatedUser } from '../../../shared/application/ports/token-verifier.port';
import { AllowDemo, CurrentUser } from '../../../shared/presentation/decorators/auth.decorators';
import {
  GetCurrentUserOutput,
  GetCurrentUserUseCase,
} from '../application/use-cases/get-current-user.use-case';

@Controller('me')
export class MeController {
  constructor(private readonly getCurrentUser: GetCurrentUserUseCase) {}

  @Get()
  @AllowDemo()
  me(@CurrentUser() user: AuthenticatedUser): Promise<GetCurrentUserOutput> {
    return this.getCurrentUser.execute({ userId: user.userId });
  }
}
