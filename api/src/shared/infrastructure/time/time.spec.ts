import { DateFnsWeekCalendar } from './date-fns-week-calendar';
import { SystemClock } from './system-clock';

describe('SystemClock', () => {
  it('returns the current instant', () => {
    const before = Date.now();
    const now = new SystemClock().now().getTime();
    expect(now).toBeGreaterThanOrEqual(before);
    expect(now).toBeLessThanOrEqual(Date.now());
  });
});

describe('DateFnsWeekCalendar', () => {
  const calendar = new DateFnsWeekCalendar();
  const sp = 'America/Sao_Paulo'; // UTC-3, sem horario de verao desde 2019

  it.each([
    // quarta 15:00 local -> segunda 00:00 local (03:00Z)
    ['2026-01-07T18:00:00.000Z', sp, '2026-01-05T03:00:00.000Z'],
    // segunda 00:00 local exata -> ela mesma
    ['2026-01-05T03:00:00.000Z', sp, '2026-01-05T03:00:00.000Z'],
    // domingo 23:59 local (segunda 02:59Z) -> semana anterior
    ['2026-01-05T02:59:59.000Z', sp, '2025-12-29T03:00:00.000Z'],
    ['2026-01-07T18:00:00.000Z', 'UTC', '2026-01-05T00:00:00.000Z'],
    // fuso com DST (Europe/Lisbon, verao UTC+1)
    ['2026-07-08T12:00:00.000Z', 'Europe/Lisbon', '2026-07-05T23:00:00.000Z'],
  ])('weekStartOf(%s, %s) = %s', (instant, tz, expected) => {
    expect(calendar.weekStartOf(new Date(instant), tz).toISOString()).toBe(expected);
  });

  it('validates IANA time zones', () => {
    expect(calendar.isValidTimeZone(sp)).toBe(true);
    expect(calendar.isValidTimeZone('UTC')).toBe(true);
    expect(calendar.isValidTimeZone('Mars/Olympus')).toBe(false);
    expect(calendar.isValidTimeZone('')).toBe(false);
  });
});
