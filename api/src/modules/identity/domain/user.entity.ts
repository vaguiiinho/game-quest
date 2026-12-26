import { Entity } from '../../../shared/domain/entity';
import {
  ConflictError,
  ForbiddenError,
  ValidationError,
} from '../../../shared/domain/errors/domain-error';
import type { UserRole } from '../../../shared/domain/roles';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { AccountStatus } from './account-status.vo';
import type { AssignableRole } from './assignable-role.vo';
import { isDemoSandboxEmail } from './demo-sandbox-email';
import { Email } from './email.vo';
import { PasswordHash } from './password-hash.vo';
import { PersonName } from './person-name.vo';
import { PlayerRank } from './player-rank.vo';

export type AvatarConfigData = {
  body: string;
  hair: string;
  hairColor: string;
  outfit: string;
  accessories: string[];
  frame: string;
  /** V1.1 (R28): `face` sempre presente apos normalizacao; os demais aceitam `null`. */
  face: string;
  marking: string | null;
  headwear: string | null;
  cape: string | null;
  /** V1.3 (R28'): `#RRGGBB`, id raro `ec-*` (olhos). */
  eyeColor: string;
  /** V1.3: `'clan'`, `#RRGGBB` ou id raro `cc-*`. */
  clothColor: string;
};

/** Completa configs gravadas na V1 (6) / V1.1 (10) com os defaults (D11/R28/D7 V1.3). */
export function normalizeAvatarConfig(raw: Partial<AvatarConfigData>): AvatarConfigData {
  return {
    body: raw.body ?? DEFAULT_AVATAR_CONFIG.body,
    hair: raw.hair ?? DEFAULT_AVATAR_CONFIG.hair,
    hairColor: raw.hairColor ?? DEFAULT_AVATAR_CONFIG.hairColor,
    outfit: raw.outfit ?? DEFAULT_AVATAR_CONFIG.outfit,
    accessories: [...(raw.accessories ?? [])],
    frame: raw.frame ?? DEFAULT_AVATAR_CONFIG.frame,
    face: raw.face ?? DEFAULT_AVATAR_CONFIG.face,
    marking: raw.marking ?? null,
    headwear: raw.headwear ?? null,
    cape: raw.cape ?? null,
    eyeColor: raw.eyeColor ?? DEFAULT_AVATAR_CONFIG.eyeColor,
    clothColor: raw.clothColor ?? DEFAULT_AVATAR_CONFIG.clothColor,
  };
}

export const DEFAULT_AVATAR_CONFIG: Readonly<AvatarConfigData> = Object.freeze({
  body: 'body-01',
  hair: 'hair-01',
  hairColor: '#4A2C17',
  outfit: 'outfit-novice',
  accessories: [],
  frame: 'frame-iron',
  face: 'face-01',
  marking: null,
  headwear: null,
  cape: null,
  eyeColor: '#5B3A1A',
  clothColor: 'clan',
});

type UserProps = {
  name: PersonName;
  email: Email;
  passwordHash: PasswordHash;
  role: UserRole;
  historicalXp: number;
  rank: PlayerRank;
  avatarConfig: AvatarConfigData;
  createdAt: Date;
  status: AccountStatus;
  statusChangedAt: Date | null;
  statusChangedById: UniqueEntityId | null;
};

export type RankPromotion = { promoted: boolean; from: PlayerRank; to: PlayerRank };

export class User extends Entity<UserProps> {
  static create(input: {
    name: PersonName;
    email: Email;
    passwordHash: PasswordHash;
    role: UserRole;
    /** Cadastro publico => PENDING_APPROVAL; seed/fixtures => ACTIVE. */
    status: AccountStatus;
    now: Date;
  }): User {
    return new User(
      {
        name: input.name,
        email: input.email,
        passwordHash: input.passwordHash,
        role: input.role,
        historicalXp: 0,
        rank: PlayerRank.fromHistoricalXp(0),
        avatarConfig: { ...DEFAULT_AVATAR_CONFIG, accessories: [] },
        createdAt: input.now,
        status: input.status,
        statusChangedAt: null,
        statusChangedById: null,
      },
      UniqueEntityId.create(),
    );
  }

  /**
   * V1.4 (D6, ADR 0009): conta de demonstracao. Nasce ACTIVE, com XP no limiar de LEGEND
   * (libera todos os itens do avatar) e avatar default.
   */
  static createDemo(input: {
    name: PersonName;
    email: Email;
    passwordHash: PasswordHash;
    now: Date;
  }): User {
    const historicalXp = PlayerRank.thresholdOf('LEGEND');
    return new User(
      {
        name: input.name,
        email: input.email,
        passwordHash: input.passwordHash,
        role: 'DEMO',
        historicalXp,
        rank: PlayerRank.fromHistoricalXp(historicalXp),
        avatarConfig: { ...DEFAULT_AVATAR_CONFIG, accessories: [] },
        createdAt: input.now,
        status: AccountStatus.active(),
        statusChangedAt: null,
        statusChangedById: null,
      },
      UniqueEntityId.create(),
    );
  }

  /**
   * V1.5 (R35, ADR 0010): participante ficticio do sandbox demo. Papel DEMO (mesmas protecoes),
   * ACTIVE, sem XP, e-mail obrigatoriamente no dominio reservado.
   */
  static createDemoParticipant(input: {
    name: PersonName;
    email: Email;
    passwordHash: PasswordHash;
    now: Date;
  }): User {
    if (!isDemoSandboxEmail(input.email.value)) {
      throw new ValidationError(
        'Demo participants must use the reserved e-mail domain',
        'INVALID_DEMO_PARTICIPANT_EMAIL',
      );
    }
    return User.create({ ...input, role: 'DEMO', status: AccountStatus.active() });
  }

  static restore(id: UniqueEntityId, props: UserProps): User {
    return new User(props, id);
  }

  get name(): PersonName {
    return this.props.name;
  }
  get email(): Email {
    return this.props.email;
  }
  get passwordHash(): PasswordHash {
    return this.props.passwordHash;
  }
  get role(): UserRole {
    return this.props.role;
  }
  get historicalXp(): number {
    return this.props.historicalXp;
  }
  get rank(): PlayerRank {
    return this.props.rank;
  }
  get avatarConfig(): AvatarConfigData {
    return normalizeAvatarConfig(this.props.avatarConfig);
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get status(): AccountStatus {
    return this.props.status;
  }
  get statusChangedAt(): Date | null {
    return this.props.statusChangedAt;
  }
  get statusChangedById(): UniqueEntityId | null {
    return this.props.statusChangedById;
  }

  isActive(): boolean {
    return this.props.status.isActive();
  }

  /** R23: PENDING_APPROVAL|DEACTIVATED => ACTIVE. */
  approve(actorId: UniqueEntityId, now: Date): void {
    this.transitionTo(AccountStatus.active(), actorId, now);
  }

  /** R23: PENDING_APPROVAL|ACTIVE => DEACTIVATED. */
  deactivate(actorId: UniqueEntityId, now: Date): void {
    this.transitionTo(AccountStatus.deactivated(), actorId, now);
  }

  /** R24: PARTICIPANT <-> ORGANIZER. Conta ADMIN nunca muda (D6). */
  changeRole(role: AssignableRole): void {
    if (this.props.role === 'ADMIN') {
      throw new ForbiddenError('CANNOT_MODIFY_ADMIN', 'Admin accounts cannot be modified');
    }
    if (this.props.role === 'DEMO') {
      throw new ForbiddenError('CANNOT_MODIFY_DEMO', 'The demo account cannot be modified');
    }
    if (this.props.role === role.value) {
      throw new ConflictError('ROLE_UNCHANGED', `User already has role ${role.value}`);
    }
    this.props.role = role.value;
  }

  /** Somente o seed (D4): ORGANIZER => ADMIN. */
  promoteToAdmin(): void {
    if (this.props.role !== 'ORGANIZER') {
      throw new ConflictError('ROLE_UNCHANGED', 'Only organizers can be promoted to admin');
    }
    this.props.role = 'ADMIN';
  }

  /** Seed: garante conta ativa sem registrar ator (bootstrap). */
  ensureActive(now: Date): boolean {
    if (this.props.status.isActive()) return false;
    this.props.status = AccountStatus.active();
    this.props.statusChangedAt = now;
    this.props.statusChangedById = null;
    return true;
  }

  private transitionTo(next: AccountStatus, actorId: UniqueEntityId, now: Date): void {
    if (!this.props.status.canTransitionTo(next)) {
      throw new ConflictError(
        'INVALID_ACCOUNT_STATUS',
        `Cannot change account from ${this.props.status.value} to ${next.value}`,
      );
    }
    this.props.status = next;
    this.props.statusChangedAt = now;
    this.props.statusChangedById = actorId;
  }

  /** Troca a configuracao do avatar (validada pelo VO `AvatarConfig` do modulo avatars). */
  changeAvatar(config: AvatarConfigData): void {
    this.props.avatarConfig = { ...config, accessories: [...config.accessories] };
  }

  /** historicalXp nunca decresce; recalcula patente (R15) e informa promocao. */
  addHistoricalXp(amount: number): RankPromotion {
    if (!Number.isInteger(amount) || amount < 0) {
      throw new ValidationError(
        'Historical XP increment must be an integer >= 0',
        'INVALID_XP_AMOUNT',
      );
    }
    const from = this.props.rank;
    this.props.historicalXp += amount;
    const to = PlayerRank.fromHistoricalXp(this.props.historicalXp);
    this.props.rank = to;
    return { promoted: to.isHigherThan(from), from, to };
  }
}
