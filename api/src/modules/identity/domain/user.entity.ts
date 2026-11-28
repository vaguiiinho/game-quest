import { Entity } from '../../../shared/domain/entity';
import { ValidationError } from '../../../shared/domain/errors/domain-error';
import type { UserRole } from '../../../shared/domain/roles';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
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
};

export const DEFAULT_AVATAR_CONFIG: Readonly<AvatarConfigData> = Object.freeze({
  body: 'body-01',
  hair: 'hair-01',
  hairColor: '#4A2C17',
  outfit: 'outfit-novice',
  accessories: [],
  frame: 'frame-iron',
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
};

export type RankPromotion = { promoted: boolean; from: PlayerRank; to: PlayerRank };

export class User extends Entity<UserProps> {
  static create(input: {
    name: PersonName;
    email: Email;
    passwordHash: PasswordHash;
    role: UserRole;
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
      },
      UniqueEntityId.create(),
    );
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
    return { ...this.props.avatarConfig, accessories: [...this.props.avatarConfig.accessories] };
  }
  get createdAt(): Date {
    return this.props.createdAt;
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
