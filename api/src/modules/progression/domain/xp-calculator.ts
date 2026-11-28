import { ValidationError } from '../../../shared/domain/errors/domain-error';
import { Percentage } from '../../../shared/domain/value-objects/percentage.vo';
import { XpAmount } from '../../../shared/domain/value-objects/xp-amount.vo';

export type XpCalculationInput = {
  baseXp: number;
  isLate: boolean;
  latePenaltyPercent: number;
  requestedBonus: number;
  /** Teto ja calculado (R9): `Quest.bonusCap(season.rules)`. */
  bonusCap: number;
  justification?: string | null;
  /** Cartao amarelo pendente consome esta aprovacao (R10). */
  yellowPending: boolean;
};

export type XpCalculation = {
  base: number;
  bonus: number;
  /** Justificativa normalizada (trim); `null` quando nao ha bonus. */
  justification: string | null;
  voided: boolean;
};

export const MIN_JUSTIFICATION_LENGTH = 10;

/** Calculo puro de XP de uma aprovacao (R8, R9, R10). */
export class XpCalculator {
  static calculate(input: XpCalculationInput): XpCalculation {
    const requested = XpAmount.create(input.requestedBonus).value;
    if (requested > input.bonusCap) {
      throw new ValidationError(
        `Bonus ${requested} exceeds the cap of ${input.bonusCap}`,
        'BONUS_EXCEEDS_CAP',
        { cap: input.bonusCap },
      );
    }
    const justification = input.justification?.trim() ?? '';
    if (requested > 0 && justification.length < MIN_JUSTIFICATION_LENGTH) {
      throw new ValidationError(
        `A justification of at least ${MIN_JUSTIFICATION_LENGTH} characters is required for a bonus`,
        'BONUS_JUSTIFICATION_REQUIRED',
      );
    }
    if (input.yellowPending) return { base: 0, bonus: 0, justification: null, voided: true };

    // R8: penalidade de atraso incide so sobre o base.
    const base = input.isLate
      ? Math.floor((input.baseXp * (100 - Percentage.create(input.latePenaltyPercent).value)) / 100)
      : input.baseXp;
    return {
      base,
      bonus: requested,
      justification: requested > 0 ? justification : null,
      voided: false,
    };
  }
}
