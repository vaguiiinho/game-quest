import { TZDate } from '@date-fns/tz';
import { Injectable } from '@nestjs/common';
import { startOfWeek } from 'date-fns';
import type { WeekCalendar } from '../../application/ports/week-calendar.port';

/** Semana ISO (segunda 00:00) no fuso IANA da temporada (ADR 0002). */
@Injectable()
export class DateFnsWeekCalendar implements WeekCalendar {
  weekStartOf(instant: Date, timeZone: string): Date {
    const zoned = new TZDate(instant.getTime(), timeZone);
    const monday = startOfWeek(zoned, { weekStartsOn: 1 });
    return new Date(monday.getTime());
  }

  isValidTimeZone(timeZone: string): boolean {
    if (!timeZone) return false;
    try {
      new Intl.DateTimeFormat('en-US', { timeZone });
      return true;
    } catch {
      return false;
    }
  }
}
