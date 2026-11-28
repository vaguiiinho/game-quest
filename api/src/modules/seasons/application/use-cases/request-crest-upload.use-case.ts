import type { Clock } from '../../../../shared/application/ports/clock.port';
import type { ObjectStorage } from '../../../../shared/application/ports/object-storage.port';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import { CrestUpload } from '../../domain/crest-upload.vo';
import type { SeasonRepository } from '../ports/season.repository';
import { assertOrganizer, loadSeason } from '../season-guards';

export const CREST_UPLOAD_TTL_SECONDS = 5 * 60;

export type RequestCrestUploadInput = {
  actorId: string;
  seasonId: string;
  contentType: string;
  size: number;
};
export type RequestCrestUploadOutput = {
  uploadUrl: string;
  objectKey: string;
  expiresAt: string;
};

/** R27: presigned PUT (5 min, tipo/tamanho fixos) para o brasao de um cla da temporada. */
export class RequestCrestUploadUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly storage: ObjectStorage,
    private readonly clock: Clock,
  ) {}

  async execute(input: RequestCrestUploadInput): Promise<RequestCrestUploadOutput> {
    const season = await loadSeason(this.seasons, input.seasonId);
    assertOrganizer(season, input.actorId);
    season.assertNotClosed();

    const upload = CrestUpload.create(input.contentType, input.size);
    const objectKey = `seasons/${season.id.value}/crests/${UniqueEntityId.create().value}.${upload.extension}`;
    const uploadUrl = await this.storage.presignPut({
      key: objectKey,
      contentType: upload.contentType,
      size: upload.size,
      expiresInSeconds: CREST_UPLOAD_TTL_SECONDS,
    });
    const expiresAt = new Date(this.clock.now().getTime() + CREST_UPLOAD_TTL_SECONDS * 1000);
    return { uploadUrl, objectKey, expiresAt: expiresAt.toISOString() };
  }
}
