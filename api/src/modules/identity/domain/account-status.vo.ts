import { ValidationError } from '../../../shared/domain/errors/domain-error';
import type { AccountStatusName } from '../../../shared/domain/roles';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

const STATUSES: readonly AccountStatusName[] = ['PENDING_APPROVAL', 'ACTIVE', 'DEACTIVATED'];

/** Transicoes validas (R23): aprovar/reativar => ACTIVE; desativar/recusar => DEACTIVATED. */
const TRANSITIONS: Readonly<Record<AccountStatusName, readonly AccountStatusName[]>> = {
  PENDING_APPROVAL: ['ACTIVE', 'DEACTIVATED'],
  ACTIVE: ['DEACTIVATED'],
  DEACTIVATED: ['ACTIVE'],
};

export class AccountStatus extends ValueObject<{ value: AccountStatusName }> {
  private constructor(value: AccountStatusName) {
    super({ value });
  }

  static create(raw: string): AccountStatus {
    if (!STATUSES.includes(raw as AccountStatusName)) {
      throw new ValidationError(
        `Unknown account status "${String(raw)}"`,
        'INVALID_ACCOUNT_STATUS_VALUE',
      );
    }
    return new AccountStatus(raw as AccountStatusName);
  }

  static pending(): AccountStatus {
    return new AccountStatus('PENDING_APPROVAL');
  }

  static active(): AccountStatus {
    return new AccountStatus('ACTIVE');
  }

  static deactivated(): AccountStatus {
    return new AccountStatus('DEACTIVATED');
  }

  get value(): AccountStatusName {
    return this.props.value;
  }

  isActive(): boolean {
    return this.props.value === 'ACTIVE';
  }

  canTransitionTo(next: AccountStatus): boolean {
    return TRANSITIONS[this.props.value].includes(next.value);
  }
}
