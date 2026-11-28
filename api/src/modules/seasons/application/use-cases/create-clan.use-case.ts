import type { ObjectStorage } from '../../../../shared/application/ports/object-storage.port';
import { ConflictError, ValidationError } from '../../../../shared/domain/errors/domain-error';
import { ClanName } from '../../domain/clan-name.vo';
import { Clan } from '../../domain/clan.entity';
import { ColorHex } from '../../domain/color-hex.vo';
import { CrestKey } from '../../domain/crest-key.vo';
import type { ClanRepository } from '../ports/clan.repository';
import type { SeasonRepository } from '../ports/season.repository';
import { assertOrganizer, loadSeason } from '../season-guards';

export type CreateClanInput = {
  actorId: string;
  seasonId: string;
  name: string;
  colorHex: string;
  crestKey?: string;
};
export type CreateClanOutput = { clanId: string };

export class CreateClanUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly clans: ClanRepository,
    private readonly storage: ObjectStorage,
  ) {}

  async execute(input: CreateClanInput): Promise<CreateClanOutput> {
    const season = await loadSeason(this.seasons, input.seasonId);
    assertOrganizer(season, input.actorId);
    season.assertNotClosed();

    const name = ClanName.create(input.name);
    const existing = await this.clans.findBySeason(season.id);
    if (existing.some((c) => c.name.key === name.key)) {
      throw new ConflictError(
        'CLAN_NAME_TAKEN',
        'A clan with this name already exists in the season',
      );
    }
    const crestKey = input.crestKey ? CrestKey.create(input.crestKey, input.seasonId) : null;
    if (crestKey && !(await this.storage.exists(crestKey.value))) {
      throw new ValidationError('The crest was not uploaded', 'CREST_NOT_UPLOADED');
    }
    const clan = Clan.create({
      seasonId: season.id,
      name,
      colorHex: ColorHex.create(input.colorHex),
      crestKey,
    });
    await this.clans.save(clan);
    return { clanId: clan.id.value };
  }
}
