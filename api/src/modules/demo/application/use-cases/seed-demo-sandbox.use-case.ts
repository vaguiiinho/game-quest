import type { Clock } from '../../../../shared/application/ports/clock.port';
import type { ApproveSubmissionUseCase } from '../../../arbitration/application/use-cases/approve-submission.use-case';
import type {
  DemoSandboxSeeder,
  SeedDemoSandboxInput,
  SeedDemoSandboxOutput,
} from '../../../identity/application/ports/demo-sandbox-seeder.port';
import type { UserRepository } from '../../../identity/application/ports/user.repository';
import { Email } from '../../../identity/domain/email.vo';
import { PasswordHash } from '../../../identity/domain/password-hash.vo';
import { PersonName } from '../../../identity/domain/person-name.vo';
import { User } from '../../../identity/domain/user.entity';
import type { AdjustXpUseCase } from '../../../progression/application/use-cases/adjust-xp.use-case';
import type { AssignWeeklyLeaderUseCase } from '../../../progression/application/use-cases/assign-weekly-leader.use-case';
import type { CreateQuestUseCase } from '../../../quests/application/use-cases/create-quest.use-case';
import type { PublishQuestUseCase } from '../../../quests/application/use-cases/publish-quest.use-case';
import type { SubmitClanQuestUseCase } from '../../../quests/application/use-cases/submit-clan-quest.use-case';
import type { SubmitIndividualQuestUseCase } from '../../../quests/application/use-cases/submit-individual-quest.use-case';
import type { ActivateSeasonUseCase } from '../../../seasons/application/use-cases/activate-season.use-case';
import type { CreateClanUseCase } from '../../../seasons/application/use-cases/create-clan.use-case';
import type { CreateSeasonUseCase } from '../../../seasons/application/use-cases/create-season.use-case';
import type { EnrollMemberUseCase } from '../../../seasons/application/use-cases/enroll-member.use-case';
import { DEMO_PARTICIPANTS } from '../../domain/demo-participants';

export type { SeedDemoSandboxInput, SeedDemoSandboxOutput };

export type SeedDemoSandboxDeps = {
  users: UserRepository;
  clock: Clock;
  createSeason: CreateSeasonUseCase;
  createClan: CreateClanUseCase;
  enrollMember: EnrollMemberUseCase;
  assignLeader: AssignWeeklyLeaderUseCase;
  activateSeason: ActivateSeasonUseCase;
  createQuest: CreateQuestUseCase;
  publishQuest: PublishQuestUseCase;
  submitIndividual: SubmitIndividualQuestUseCase;
  submitClan: SubmitClanQuestUseCase;
  approveSubmission: ApproveSubmissionUseCase;
  adjustXp: AdjustXpUseCase;
};

export const DEMO_SEASON_NAME = 'Gincana de Exemplo';

const DAY = 86_400_000;

type Player = { userId: string; memberId: string };
type Clan = { clanId: string; players: Player[] };

/**
 * Sandbox de exemplo do demo (spec V1.5 §4). Compoe os use cases existentes para o ledger bater
 * com os contadores; nada de XP e gravado direto. 2 participantes ficam livres para inscricao.
 */
export class SeedDemoSandboxUseCase implements DemoSandboxSeeder {
  constructor(private readonly deps: SeedDemoSandboxDeps) {}

  async execute(input: SeedDemoSandboxInput): Promise<SeedDemoSandboxOutput> {
    const actorId = input.organizerId;
    const users = await this.createParticipants(input.participantPasswordHash);
    const { seasonId } = await this.deps.createSeason.execute({
      actorId,
      name: DEMO_SEASON_NAME,
      startsAt: this.fromNow(-14),
      endsAt: this.fromNow(30),
    });
    const fenix = await this.createClan(actorId, seasonId, 'Fênix', '#E4572E', users.slice(0, 3));
    const grifo = await this.createClan(actorId, seasonId, 'Grifo', '#2E86AB', users.slice(3, 6));
    await this.deps.activateSeason.execute({ actorId, seasonId });
    const pendingSubmissions = await this.createActivity(actorId, seasonId, fenix, grifo);
    return { seasonId, participants: users.length, pendingSubmissions };
  }

  private fromNow(days: number): string {
    return new Date(this.deps.clock.now().getTime() + days * DAY).toISOString();
  }

  private async createParticipants(passwordHash: string): Promise<User[]> {
    const users: User[] = [];
    for (const participant of DEMO_PARTICIPANTS) {
      const user = User.createDemoParticipant({
        name: PersonName.create(participant.name),
        email: Email.create(participant.email),
        passwordHash: PasswordHash.create(passwordHash),
        now: this.deps.clock.now(),
      });
      await this.deps.users.save(user);
      users.push(user);
    }
    return users;
  }

  /** Cla com os membros inscritos; o primeiro e o lider da semana. */
  private async createClan(
    actorId: string,
    seasonId: string,
    name: string,
    colorHex: string,
    users: User[],
  ): Promise<Clan> {
    const { clanId } = await this.deps.createClan.execute({ actorId, seasonId, name, colorHex });
    const players: Player[] = [];
    for (const user of users) {
      const { memberId } = await this.deps.enrollMember.execute({
        actorId,
        seasonId,
        clanId,
        participantEmail: user.email.value,
      });
      players.push({ userId: user.id.value, memberId });
    }
    await this.deps.assignLeader.execute({
      actorId,
      seasonId,
      clanId,
      memberId: players[0]!.memberId,
    });
    return { clanId, players };
  }

  /** 4 missoes (1 rascunho), 2 entregas aprovadas, as pendentes e 1 ajuste. Devolve as pendentes. */
  private async createActivity(
    actorId: string,
    seasonId: string,
    fenix: Clan,
    grifo: Clan,
  ): Promise<number> {
    const [lia, caio, nina] = fenix.players as [Player, Player, Player];
    const [theo, maya, ravi] = grifo.players as [Player, Player, Player];
    const quest = (
      title: string,
      description: string,
      baseXp: number,
      days: number,
      scope = 'INDIVIDUAL_GLOBAL',
    ) =>
      this.deps.createQuest.execute({
        actorId,
        seasonId,
        scope,
        title,
        description,
        baseXp,
        deadline: this.fromNow(days),
        allowLate: true,
        requiresEvidence: false,
      });
    const publish = async (created: Promise<{ questId: string }>): Promise<string> => {
      const { questId } = await created;
      await this.deps.publishQuest.execute({ actorId, questId });
      return questId;
    };

    const diary = await publish(
      quest('Diário de bordo', 'Conte o que você aprendeu nesta semana.', 100, 7),
    );
    const helper = await publish(
      quest('Mão amiga', 'Ajude um colega e descreva como foi.', 80, 10),
    );
    const anthem = await publish(
      quest('Grito de guerra', 'O líder envia o grito do clã.', 150, 14, 'CLAN_COLLECTIVE'),
    );
    await quest('Desafio surpresa', 'Rascunho: publique quando quiser.', 120, 20);

    const submit = (player: Player, questId: string, text: string) =>
      this.deps.submitIndividual.execute({
        actorId: player.userId,
        questId,
        text,
        evidenceKeys: [],
      });
    const first = await submit(lia, diary, 'Aprendi a dividir as tarefas em etapas.');
    const second = await submit(theo, diary, 'Revisei a matéria com o meu clã.');
    await submit(caio, diary, 'Anotei as dúvidas e levei para a aula.');
    await submit(nina, helper, 'Expliquei o exercício para a Lia.');
    await submit(maya, helper, 'Organizei o material do grupo.');
    await this.deps.submitClan.execute({
      actorId: theo.userId,
      questId: anthem,
      text: 'Voa alto, Grifo!',
      evidenceKeys: [],
    });

    await this.deps.approveSubmission.execute({
      actorId,
      submissionId: first.submissionId,
      bonusXp: 20,
      bonusJustification: 'Relato claro e com exemplos.',
    });
    await this.deps.approveSubmission.execute({ actorId, submissionId: second.submissionId });
    await this.deps.adjustXp.execute({
      actorId,
      seasonId,
      target: 'MEMBER',
      targetId: ravi.memberId,
      delta: 15,
      reason: 'Ajudou a arrumar a sala.',
    });
    return 4;
  }
}
