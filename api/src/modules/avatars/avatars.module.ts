import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../identity/application/ports/user.repository';
import { GetAvatarCatalogUseCase } from './application/use-cases/get-avatar-catalog.use-case';
import { UpdateAvatarUseCase } from './application/use-cases/update-avatar.use-case';
import { AvatarsController } from './presentation/avatars.controller';

@Module({
  imports: [IdentityModule],
  controllers: [AvatarsController],
  providers: [
    {
      provide: GetAvatarCatalogUseCase,
      useFactory: (users: UserRepository) => new GetAvatarCatalogUseCase(users),
      inject: [USER_REPOSITORY],
    },
    {
      provide: UpdateAvatarUseCase,
      useFactory: (users: UserRepository) => new UpdateAvatarUseCase(users),
      inject: [USER_REPOSITORY],
    },
  ],
})
export class AvatarsModule {}
