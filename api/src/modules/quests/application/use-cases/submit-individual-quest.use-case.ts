import {
  submitQuest,
  type SubmitQuestDeps,
  type SubmitQuestInput,
  type SubmitQuestOutput,
} from '../submit-quest';

export type SubmitIndividualQuestInput = SubmitQuestInput;
export type SubmitIndividualQuestOutput = SubmitQuestOutput;

/** Missao `INDIVIDUAL_GLOBAL` (R8/R11/R14). */
export class SubmitIndividualQuestUseCase {
  constructor(private readonly deps: SubmitQuestDeps) {}

  execute(input: SubmitIndividualQuestInput): Promise<SubmitIndividualQuestOutput> {
    return submitQuest(this.deps, input, 'INDIVIDUAL_GLOBAL');
  }
}
