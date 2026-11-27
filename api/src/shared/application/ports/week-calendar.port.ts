/**
 * Calculo de semana com fuso (ADR 0002). Implementado na infraestrutura;
 * o dominio recebe `weekStart` pronto (instante UTC da segunda 00:00 no fuso da temporada).
 */
export interface WeekCalendar {
  /** Segunda-feira 00:00 (no `timeZone` IANA) da semana que contem `instant`, como instante UTC. */
  weekStartOf(instant: Date, timeZone: string): Date;
  /** `true` se `timeZone` e um identificador IANA suportado pelo runtime. */
  isValidTimeZone(timeZone: string): boolean;
}

export const WEEK_CALENDAR = Symbol('WeekCalendar');
