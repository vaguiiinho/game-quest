import { Module } from '@nestjs/common';
import { ArbitrationModule } from './modules/arbitration/arbitration.module';
import { AvatarsModule } from './modules/avatars/avatars.module';
import { IdentityModule } from './modules/identity/identity.module';
import { JobsModule } from './modules/jobs/jobs.module';
import { QueueModule } from './modules/jobs/queue.module';
import { ProgressionModule } from './modules/progression/progression.module';
import { QuestsModule } from './modules/quests/quests.module';
import { RealtimeModule } from './modules/realtime/realtime.module';
import { SeasonsModule } from './modules/seasons/seasons.module';
import { SharedModule } from './shared/shared.module';

@Module({
  imports: [
    SharedModule,
    QueueModule,
    RealtimeModule,
    IdentityModule,
    SeasonsModule,
    QuestsModule,
    ProgressionModule,
    ArbitrationModule,
    AvatarsModule,
    JobsModule,
  ],
})
export class AppModule {}
