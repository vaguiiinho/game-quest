import { Module } from '@nestjs/common';
import { ArbitrationModule } from '../arbitration/arbitration.module';
import { ProgressionModule } from '../progression/progression.module';
import { JobWorkers } from './infrastructure/job-workers';

/** Workers BullMQ (weekly-rollover, red-card-expiry); inertes com `JOBS_ENABLED=false`. */
@Module({
  imports: [ProgressionModule, ArbitrationModule],
  providers: [JobWorkers],
})
export class JobsModule {}
