import { Entity } from './entity';
import { UniqueEntityId } from './value-objects/unique-entity-id.vo';

class Player extends Entity<{ name: string }> {
  static create(name: string, id?: UniqueEntityId): Player {
    return new Player({ name }, id);
  }
  get name(): string {
    return this.props.name;
  }
}

class Monster extends Entity<{ name: string }> {
  static create(name: string, id?: UniqueEntityId): Monster {
    return new Monster({ name }, id);
  }
}

describe('Entity', () => {
  it('generates an id when none is provided', () => {
    const player = Player.create('Ana');
    expect(UniqueEntityId.isValid(player.id.value)).toBe(true);
    expect(player.name).toBe('Ana');
  });

  it('is equal by id and type, not by props', () => {
    const id = UniqueEntityId.create();
    expect(Player.create('Ana', id).equals(Player.create('Bia', id))).toBe(true);
    expect(Player.create('Ana').equals(Player.create('Ana'))).toBe(false);
    expect(Player.create('Ana', id).equals(Monster.create('Ana', id))).toBe(false);
  });

  it('handles self, null and undefined', () => {
    const player = Player.create('Ana');
    expect(player.equals(player)).toBe(true);
    expect(player.equals(null)).toBe(false);
    expect(player.equals(undefined)).toBe(false);
  });
});
