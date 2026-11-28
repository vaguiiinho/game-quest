import type { QuestScopeName } from '../../quests/domain/quest-scope.vo';
import { XpBuckets } from './xp-buckets.vo';

/** R6: missao individual credita os 4 contadores; missao de cla credita apenas `Clan.totalXp`. */
export function bucketsFor(scope: QuestScopeName): XpBuckets {
  return scope === 'INDIVIDUAL_GLOBAL'
    ? XpBuckets.create(['SEASON', 'WEEKLY', 'CLAN', 'HISTORICAL'])
    : XpBuckets.create(['CLAN']);
}
