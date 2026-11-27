import type { Clock } from '../application/ports/clock.port';

/** Clock de teste controlavel. */
export class FixedClock implements Clock {
  private current: Date;

  constructor(initial: Date | string = '2026-01-05T12:00:00.000Z') {
    this.current = new Date(initial);
  }

  now(): Date {
    return new Date(this.current.getTime());
  }

  set(instant: Date | string): void {
    this.current = new Date(instant);
  }

  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}
