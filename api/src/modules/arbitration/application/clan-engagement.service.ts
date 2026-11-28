import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import type { Quest } from '../../quests/domain/quest.entity';
import type { SubmissionRepository } from '../../quests/application/ports/submission.repository';
import type { ClanRepository } from '../../seasons/application/ports/clan.repository';
import type { SeasonMemberRepository } from '../../seasons/application/ports/season-member.repository';
import type { AwardRecord } from '../../progression/application/award-notifications';
import type { ClanQuestBonusRepository } from '../../progression/application/ports/clan-quest-bonus.repository';
import type { XpAwarder, AwardRequest } from '../../progression/application/xp-awarder';
import { isFullyEngaged } from '../../progression/domain/clan-engagement-policy';
import type { CardRepository } from './ports/card.repository';

export type EngagementOutcome = { amount: number; record: AwardRecord | null };

/**
 * R12: avalia, dentro da transacao de aprovacao/anulacao, o bonus de 100% de engajamento do cla.
 * Idempotente por (missao, cla). Serializa avaliacoes concorrentes do mesmo cla pelo lock da
 * linha do cla, evitando que duas ultimas aprovacoes simultaneas nao enxerguem uma a outra.
 */
export class ClanEngagementService {
  constructor(
    private readonly members: SeasonMemberRepository,
    private readonly clans: ClanRepository,
    private readonly cards: CardRepository,
    private readonly submissions: SubmissionRepository,
    private readonly bonuses: ClanQuestBonusRepository,
    private readonly awarder: XpAwarder,
  ) {}

  async evaluate(input: {
    quest: Quest;
    clanId: UniqueEntityId;
    clanFullBonusXp: number;
    actorId: string;
    now: Date;
  }): Promise<EngagementOutcome> {
    const { quest, clanId } = input;
    const none: EngagementOutcome = { amount: 0, record: null };
    if (quest.scope.isClan || input.clanFullBonusXp <= 0) return none;

    await this.clans.findByIdForUpdate(clanId);
    if (await this.bonuses.exists(quest.id.value, clanId.value)) return none;

    const deadline = quest.deadline.value.getTime();
    const clanMembers = (await this.members.findBySeason(quest.seasonId)).filter((m) =>
      m.clanId.equals(clanId),
    );
    // elegivel: entrou ate o prazo e sem RED com issuedAt <= deadline < suspendedUntil (tabela Card)
    const redCards = await this.cards.findRedByMembers(clanMembers.map((m) => m.id));
    const eligible = clanMembers.filter(
      (m) =>
        m.joinedAt.getTime() <= deadline &&
        !redCards.some(
          (c) =>
            c.memberId.equals(m.id) &&
            c.issuedAt.getTime() <= deadline &&
            (c.suspendedUntil?.getTime() ?? 0) > deadline,
        ),
    );
    const done = (await this.submissions.findByQuestAndClan(quest.id, clanId))
      .filter((s) => (s.status === 'APPROVED' || s.status === 'VOIDED_BY_CARD') && !s.isLate)
      .flatMap((s) => (s.memberId ? [s.memberId.value] : []));
    if (
      !isFullyEngaged(
        eligible.map((m) => m.id.value),
        done,
      )
    )
      return none;

    const request: AwardRequest = {
      seasonId: quest.seasonId.value,
      type: 'CLAN_FULL_ENGAGEMENT_BONUS',
      amount: input.clanFullBonusXp,
      buckets: ['CLAN'],
      clanId: clanId.value,
      actorId: input.actorId,
      reason: `Clan full engagement bonus: ${quest.title.value}`.slice(0, 1000),
      referenceType: 'QUEST',
      referenceId: quest.id.value,
      now: input.now,
    };
    const result = await this.awarder.award(request);
    await this.bonuses.add({
      questId: quest.id.value,
      clanId: clanId.value,
      ledgerEntryId: result.entryId,
    });
    return { amount: input.clanFullBonusXp, record: { request, result } };
  }
}
