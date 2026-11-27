import { UniqueEntityId } from './value-objects/unique-entity-id.vo';

/**
 * Base de entidades/agregados. Identidade por `UniqueEntityId`.
 * Subclasses expoem `static create(...)` (novo, valida invariantes) e
 * `static restore(...)` (reidratacao pelo repositorio), sem setters publicos.
 */
export abstract class Entity<Props extends object> {
  protected readonly _id: UniqueEntityId;
  protected props: Props;

  protected constructor(props: Props, id?: UniqueEntityId) {
    this._id = id ?? UniqueEntityId.create();
    this.props = props;
  }

  get id(): UniqueEntityId {
    return this._id;
  }

  equals(other?: Entity<Props> | null): boolean {
    if (other === null || other === undefined) return false;
    if (this === other) return true;
    if (other.constructor !== this.constructor) return false;
    return this._id.equals(other._id);
  }
}
