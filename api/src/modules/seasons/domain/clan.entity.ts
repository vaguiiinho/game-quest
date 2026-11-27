import { Entity } from '../../../shared/domain/entity';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { ClanName } from './clan-name.vo';
import { ColorHex } from './color-hex.vo';
import { CrestKey } from './crest-key.vo';

type ClanProps = {
  seasonId: UniqueEntityId;
  name: ClanName;
  colorHex: ColorHex;
  crestKey: CrestKey | null;
  totalXp: number;
};

export class Clan extends Entity<ClanProps> {
  static create(input: {
    seasonId: UniqueEntityId;
    name: ClanName;
    colorHex: ColorHex;
    crestKey?: CrestKey | null;
  }): Clan {
    return new Clan({
      seasonId: input.seasonId,
      name: input.name,
      colorHex: input.colorHex,
      crestKey: input.crestKey ?? null,
      totalXp: 0,
    });
  }

  static restore(id: UniqueEntityId, props: ClanProps): Clan {
    return new Clan(props, id);
  }

  get seasonId(): UniqueEntityId {
    return this.props.seasonId;
  }
  get name(): ClanName {
    return this.props.name;
  }
  get colorHex(): ColorHex {
    return this.props.colorHex;
  }
  get crestKey(): CrestKey | null {
    return this.props.crestKey;
  }
  get totalXp(): number {
    return this.props.totalXp;
  }

  rename(name: ClanName): void {
    this.props.name = name;
  }

  recolor(color: ColorHex): void {
    this.props.colorHex = color;
  }

  changeCrest(crest: CrestKey | null): void {
    this.props.crestKey = crest;
  }

  /** Piso zero (R7). Persistencia real e via UPDATE atomico (parte B); aqui apenas o calculo de dominio. */
  applyXp(delta: number): number {
    const next = Math.max(this.props.totalXp + delta, 0);
    const applied = next - this.props.totalXp;
    this.props.totalXp = next;
    return applied;
  }
}
