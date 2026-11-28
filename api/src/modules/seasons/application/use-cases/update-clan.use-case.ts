import type { ObjectStorage } from '../../../../shared/application/ports/object-storage.port';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import { ClanName } from '../../domain/clan-name.vo';
import { ColorHex } from '../../domain/color-hex.vo';
import { CrestKey } from '../../domain/crest-key.vo';
import type { ClanRepository } from '../ports/clan.repository';
import type { SeasonRepository } from '../ports/season.repository';
import { assertOrganizer, loadSeason } from '../season-guards';

/** `crestKey: null` remove o brasao; `undefined` mantem. */
export type UpdateClanInput = {
  actorId: string;
  clanId: string;
  name?: string;
  colorHex?: string;
  crestKey?: string | null;
};
export type UpdateClanOutput = { clanId: string };

export class UpdateClanUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly clans: ClanRepository,
    private readonly storage: ObjectStorage,
  ) {}

  async execute(input: UpdateClanInput): Promise<UpdateClanOutput> {
    const clan = await this.clans.findById(UniqueEntityId.restore(input.clanId));
    if (!clan) throw new NotFoundError('CLAN_NOT_FOUND', 'Clan not found');
    const season = await loadSeason(this.seasons, clan.seasonId.value);
    assertOrganizer(season, input.actorId);
    season.assertNotClosed();

    if (input.name !== undefined) {
      const name = ClanName.create(input.name);
      const siblings = await this.clans.findBySeason(season.id);
      if (siblings.some((c) => !c.id.equals(clan.id) && c.name.key === name.key)) {
        throw new ConflictError(
          'CLAN_NAME_TAKEN',
          'A clan with this name already exists in the season',
        );
      }
      clan.rename(name);
    }
    if (input.colorHex !== undefined) clan.recolor(ColorHex.create(input.colorHex));
    if (input.crestKey !== undefined) {
      const crestKey =
        input.crestKey === null ? null : CrestKey.create(input.crestKey, season.id.value);
      if (crestKey && !(await this.storage.exists(crestKey.value))) {
        throw new ValidationError('The crest was not uploaded', 'CREST_NOT_UPLOADED');
      }
      clan.changeCrest(crestKey);
    }
    await this.clans.save(clan);
    return { clanId: clan.id.value };
  }
}
