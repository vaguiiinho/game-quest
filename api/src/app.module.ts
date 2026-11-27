import { Module } from '@nestjs/common';
import { IdentityModule } from './modules/identity/identity.module';
import { QuestsModule } from './modules/quests/quests.module';
import { SeasonsModule } from './modules/seasons/seasons.module';
import { SharedModule } from './shared/shared.module';

// Parte B: arbitration, progression, avatars, realtime.
@Module({
  imports: [SharedModule, IdentityModule, SeasonsModule, QuestsModule],
})
export class AppModule {}
