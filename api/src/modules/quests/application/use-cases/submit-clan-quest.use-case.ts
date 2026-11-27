import {
  submitQuest,
  type SubmitQuestDeps,
  type SubmitQuestInput,
  type SubmitQuestOutput,
} from '../submit-quest';

export type SubmitClanQuestInput = SubmitQuestInput;
export type SubmitClanQuestOutput = SubmitQuestOutput;

/** Missao `CLAN_COLLECTIVE`: somente o lider semanal vigente (R13). */
export class SubmitClanQuestUseCase {
  constructor(private readonly deps: SubmitQuestDeps) {}

  execute(input: SubmitClanQuestInput): Promise<SubmitClanQuestOutput> {
    return submitQuest(this.deps, input, 'CLAN_COLLECTIVE');
  }
}
