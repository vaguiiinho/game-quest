/** Fonte de tempo injetavel (prazos, cartoes, semana). Nunca use `new Date()` em domain/application. */
export interface Clock {
  now(): Date;
}

export const CLOCK = Symbol('Clock');
