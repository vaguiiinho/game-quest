/** R12: idempotencia do bonus de engajamento por (missao, cla). */
export interface ClanQuestBonusRepository {
  exists(questId: string, clanId: string): Promise<boolean>;
  add(input: { questId: string; clanId: string; ledgerEntryId: string }): Promise<void>;
}

export const CLAN_QUEST_BONUS_REPOSITORY = Symbol('ClanQuestBonusRepository');
