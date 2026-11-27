import type { Clock } from '../../../../shared/application/ports/clock.port';
import type { ObjectStorage } from '../../../../shared/application/ports/object-storage.port';
import { ForbiddenError, NotFoundError } from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import { EvidenceUpload } from '../../domain/evidence-upload.vo';
import type { QuestRepository } from '../ports/quest.repository';
import type { SeasonLookup } from '../ports/season-lookup.port';
import { loadQuest, loadSeasonInfo, resolveActorScope } from '../quest-access';

export const EVIDENCE_UPLOAD_TTL_SECONDS = 5 * 60;

export type RequestEvidenceUploadInput = {
  actorId: string;
  questId: string;
  contentType: string;
  size: number;
};
export type RequestEvidenceUploadOutput = {
  uploadUrl: string;
  objectKey: string;
  expiresAt: string;
};

export class RequestEvidenceUploadUseCase {
  constructor(
    private readonly quests: QuestRepository,
    private readonly seasons: SeasonLookup,
    private readonly storage: ObjectStorage,
    private readonly clock: Clock,
  ) {}

  async execute(input: RequestEvidenceUploadInput): Promise<RequestEvidenceUploadOutput> {
    const quest = await loadQuest(this.quests, input.questId);
    const season = await loadSeasonInfo(this.seasons, quest.seasonId.value);
    const actor = await resolveActorScope(this.seasons, season, input.actorId);
    if (actor.role !== 'PARTICIPANT') {
      throw new ForbiddenError('FORBIDDEN_ROLE', 'Only participants upload evidence');
    }
    if (!quest.isPublished) throw new NotFoundError('QUEST_NOT_FOUND', 'Quest not found');

    const upload = EvidenceUpload.create(input.contentType, input.size);
    const objectKey = `seasons/${season.id}/submissions/${input.actorId.toLowerCase()}/${UniqueEntityId.create().value}.${upload.extension}`;
    const uploadUrl = await this.storage.presignPut({
      key: objectKey,
      contentType: upload.contentType,
      size: upload.size,
      expiresInSeconds: EVIDENCE_UPLOAD_TTL_SECONDS,
    });
    const expiresAt = new Date(this.clock.now().getTime() + EVIDENCE_UPLOAD_TTL_SECONDS * 1000);
    return { uploadUrl, objectKey, expiresAt: expiresAt.toISOString() };
  }
}
