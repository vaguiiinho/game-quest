import { ValidationError } from '../../../shared/domain/errors/domain-error';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

export const MAX_CREST_BYTES = 2 * 1024 * 1024;

const EXTENSIONS: Readonly<Record<string, string>> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

/** Pedido de upload de brasao (R27): png/jpeg/webp e tamanho entre 1 byte e 2 MB. */
export class CrestUpload extends ValueObject<{ contentType: string; size: number }> {
  private constructor(contentType: string, size: number) {
    super({ contentType, size });
  }

  static create(contentType: string, size: number): CrestUpload {
    if (typeof contentType !== 'string' || !Object.hasOwn(EXTENSIONS, contentType)) {
      throw new ValidationError(
        'Crest must be image/png, image/jpeg or image/webp',
        'INVALID_CREST_TYPE',
      );
    }
    if (!Number.isInteger(size) || size <= 0 || size > MAX_CREST_BYTES) {
      throw new ValidationError('Crest must be between 1 byte and 2 MB', 'CREST_TOO_LARGE');
    }
    return new CrestUpload(contentType, size);
  }

  get contentType(): string {
    return this.props.contentType;
  }
  get size(): number {
    return this.props.size;
  }
  get extension(): string {
    return EXTENSIONS[this.props.contentType] as string;
  }
}
