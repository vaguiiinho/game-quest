import { Global, Module } from '@nestjs/common';
import { CLOCK } from './application/ports/clock.port';
import { UNIT_OF_WORK } from './application/ports/unit-of-work.port';
import { WEEK_CALENDAR } from './application/ports/week-calendar.port';
import { PrismaService } from './infrastructure/prisma/prisma.service';
import { PrismaTransactionHost } from './infrastructure/prisma/prisma-transaction-host';
import { PrismaUnitOfWork } from './infrastructure/prisma/prisma-unit-of-work';
import { DateFnsWeekCalendar } from './infrastructure/time/date-fns-week-calendar';
import { SystemClock } from './infrastructure/time/system-clock';
import { HealthController } from './presentation/health.controller';

/**
 * Infra compartilhada (global). REALTIME_NOTIFIER e fornecido pelo modulo realtime.
 * Use cases sao instanciados nos modulos via `useFactory` + `inject: [TOKENS...]`.
 */
@Global()
@Module({
  controllers: [HealthController],
  providers: [
    PrismaService,
    PrismaTransactionHost,
    PrismaUnitOfWork,
    { provide: UNIT_OF_WORK, useExisting: PrismaUnitOfWork },
    { provide: CLOCK, useClass: SystemClock },
    { provide: WEEK_CALENDAR, useClass: DateFnsWeekCalendar },
  ],
  exports: [PrismaService, PrismaTransactionHost, UNIT_OF_WORK, CLOCK, WEEK_CALENDAR],
})
export class SharedModule {}
