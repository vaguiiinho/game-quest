import { ValidationError } from '../../../shared/domain/errors/domain-error';
import { Percentage } from '../../../shared/domain/value-objects/percentage.vo';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';
import { XpAmount } from '../../../shared/domain/value-objects/xp-amount.vo';

export type SeasonRulesInput = {
  latePenaltyPercent?: number;
  maxBonusPercent?: number;
  maxBonusXp?: number | null;
  clanFullBonusXp?: number;
  recognitionTokenXp?: number;
  timezone?: string;
};

export type SeasonRulesPrimitives = {
  latePenaltyPercent: number;
  maxBonusPercent: number;
  maxBonusXp: number | null;
  clanFullBonusXp: number;
  recognitionTokenXp: number;
  timezone: string;
};

type Props = {
  latePenaltyPercent: Percentage;
  maxBonusPercent: Percentage;
  maxBonusXp: XpAmount | null;
  clanFullBonusXp: XpAmount;
  recognitionTokenXp: XpAmount;
  timezone: string;
};

export const DEFAULT_TIMEZONE = 'America/Sao_Paulo';

function assertTimezone(tz: string): string {
  try {
    if (typeof tz !== 'string' || tz.length === 0) throw new Error('empty');
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz;
  } catch {
    throw new ValidationError(`Invalid IANA time zone "${String(tz)}"`, 'INVALID_TIMEZONE');
  }
}

/** Regras configuraveis da temporada (R8, R9, R12, R19, ADR 0002). */
export class SeasonRules extends ValueObject<Props> {
  private constructor(props: Props) {
    super(props);
  }

  static create(input: SeasonRulesInput = {}): SeasonRules {
    return new SeasonRules({
      latePenaltyPercent: Percentage.create(input.latePenaltyPercent ?? 20),
      maxBonusPercent: Percentage.create(input.maxBonusPercent ?? 50),
      maxBonusXp:
        input.maxBonusXp === undefined || input.maxBonusXp === null
          ? null
          : XpAmount.create(input.maxBonusXp),
      clanFullBonusXp: XpAmount.create(input.clanFullBonusXp ?? 100),
      recognitionTokenXp: XpAmount.create(input.recognitionTokenXp ?? 25),
      timezone: assertTimezone(input.timezone ?? DEFAULT_TIMEZONE),
    });
  }

  /** Nova instancia com os campos informados sobrescritos (`maxBonusXp: null` remove o teto). */
  with(patch: SeasonRulesInput): SeasonRules {
    const current = this.toPrimitives();
    const merged: SeasonRulesInput = { ...current };
    for (const key of Object.keys(patch) as (keyof SeasonRulesInput)[]) {
      if (patch[key] !== undefined) (merged as Record<string, unknown>)[key] = patch[key];
    }
    return SeasonRules.create(merged);
  }

  get latePenaltyPercent(): Percentage {
    return this.props.latePenaltyPercent;
  }
  get maxBonusPercent(): Percentage {
    return this.props.maxBonusPercent;
  }
  get maxBonusXp(): XpAmount | null {
    return this.props.maxBonusXp;
  }
  get clanFullBonusXp(): XpAmount {
    return this.props.clanFullBonusXp;
  }
  get recognitionTokenXp(): XpAmount {
    return this.props.recognitionTokenXp;
  }
  get timezone(): string {
    return this.props.timezone;
  }

  toPrimitives(): SeasonRulesPrimitives {
    return {
      latePenaltyPercent: this.props.latePenaltyPercent.value,
      maxBonusPercent: this.props.maxBonusPercent.value,
      maxBonusXp: this.props.maxBonusXp?.value ?? null,
      clanFullBonusXp: this.props.clanFullBonusXp.value,
      recognitionTokenXp: this.props.recognitionTokenXp.value,
      timezone: this.props.timezone,
    };
  }
}
