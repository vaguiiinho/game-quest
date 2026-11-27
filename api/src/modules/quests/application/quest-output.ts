import type { Quest } from '../domain/quest.entity';

export type QuestOutputFields = {
  questId: string;
  seasonId: string;
  scope: string;
  title: string;
  description: string;
  baseXp: number;
  deadline: string;
  allowLate: boolean;
  requiresEvidence: boolean;
  maxBonusPercent: number | null;
  maxBonusXp: number | null;
  status: string;
  publishedAt: string | null;
};

export function toQuestFields(quest: Quest): QuestOutputFields {
  return {
    questId: quest.id.value,
    seasonId: quest.seasonId.value,
    scope: quest.scope.value,
    title: quest.title.value,
    description: quest.description.value,
    baseXp: quest.baseXp.value,
    deadline: quest.deadline.value.toISOString(),
    allowLate: quest.allowLate,
    requiresEvidence: quest.requiresEvidence,
    maxBonusPercent: quest.maxBonusPercent?.value ?? null,
    maxBonusXp: quest.maxBonusXp?.value ?? null,
    status: quest.status,
    publishedAt: quest.publishedAt?.toISOString() ?? null,
  };
}
