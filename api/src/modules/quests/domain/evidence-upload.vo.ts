import { ValidationError } from '../../../shared/domain/errors/domain-error';
import { ValueObject } from '../../../shared/domain/value-objects/value-object';

export const MAX_EVIDENCE_BYTES = 10 * 1024 * 1024;

const EXTENSIONS: Readonly<Record<string, string>> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

/** Pedido de upload de evidencia: tipo permitido e tamanho <= 10 MB. */
export class EvidenceUpload extends ValueObject<{ contentType: string; size: number }> {
  private constructor(contentType: string, size: number) {
    super({ contentType, size });
  }

  static create(contentType: string, size: number): EvidenceUpload {
    if (typeof contentType !== 'string' || !(contentType in EXTENSIONS)) {
      throw new ValidationError('Unsupported evidence content type', 'INVALID_EVIDENCE_TYPE');
    }
    if (!Number.isInteger(size) || size <= 0 || size > MAX_EVIDENCE_BYTES) {
      throw new ValidationError('Evidence must be between 1 byte and 10 MB', 'EVIDENCE_TOO_LARGE');
    }
    return new EvidenceUpload(contentType, size);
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
