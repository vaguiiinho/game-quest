import type { AccountStatusName, UserRole } from '../shared/domain/roles';
import { UniqueEntityId } from '../shared/domain/value-objects/unique-entity-id.vo';
import { DateRange } from '../shared/domain/value-objects/date-range.vo';
import { Percentage } from '../shared/domain/value-objects/percentage.vo';
import { XpAmount } from '../shared/domain/value-objects/xp-amount.vo';
import { DateFnsWeekCalendar } from '../shared/infrastructure/time/date-fns-week-calendar';
import {
  FakeObjectStorage,
  FixedClock,
  PassthroughUnitOfWork,
  RecordingRealtimeNotifier,
} from '../shared/testing';
import { ClanEngagementService } from '../modules/arbitration/application/clan-engagement.service';
import { ApproveSubmissionUseCase } from '../modules/arbitration/application/use-cases/approve-submission.use-case';
import { ExpireRedCardUseCase } from '../modules/arbitration/application/use-cases/expire-red-card.use-case';
import { IssueRedCardUseCase } from '../modules/arbitration/application/use-cases/issue-red-card.use-case';
import { IssueYellowCardUseCase } from '../modules/arbitration/application/use-cases/issue-yellow-card.use-case';
import { ListMemberCardsUseCase } from '../modules/arbitration/application/use-cases/list-member-cards.use-case';
import { ListPendingSubmissionsUseCase } from '../modules/arbitration/application/use-cases/list-pending-submissions.use-case';
import { RejectSubmissionUseCase } from '../modules/arbitration/application/use-cases/reject-submission.use-case';
import {
  InMemoryCardRepository,
  RecordingRedCardExpiryScheduler,
} from '../modules/arbitration/infrastructure/in-memory/in-memory-card.repository';
import { GetAvatarCatalogUseCase } from '../modules/avatars/application/use-cases/get-avatar-catalog.use-case';
import { UpdateAvatarUseCase } from '../modules/avatars/application/use-cases/update-avatar.use-case';
import { ApproveUserUseCase } from '../modules/identity/application/use-cases/approve-user.use-case';
import { ChangeUserRoleUseCase } from '../modules/identity/application/use-cases/change-user-role.use-case';
import { DeactivateUserUseCase } from '../modules/identity/application/use-cases/deactivate-user.use-case';
import { ListUsersUseCase } from '../modules/identity/application/use-cases/list-users.use-case';
import { InMemoryAccountMembershipGateway } from '../modules/identity/infrastructure/in-memory/in-memory-account-membership.gateway';
import { AccountStatus } from '../modules/identity/domain/account-status.vo';
import { Email } from '../modules/identity/domain/email.vo';
import { PasswordHash } from '../modules/identity/domain/password-hash.vo';
import { PersonName } from '../modules/identity/domain/person-name.vo';
import { User } from '../modules/identity/domain/user.entity';
import { InMemoryUserRepository } from '../modules/identity/infrastructure/in-memory/in-memory-user.repository';
import { AdjustXpUseCase } from '../modules/progression/application/use-cases/adjust-xp.use-case';
import { AssignWeeklyLeaderUseCase } from '../modules/progression/application/use-cases/assign-weekly-leader.use-case';
import { GetLeaderboardUseCase } from '../modules/progression/application/use-cases/get-leaderboard.use-case';
import { GetPlayerProgressUseCase } from '../modules/progression/application/use-cases/get-player-progress.use-case';
import { GetXpLedgerUseCase } from '../modules/progression/application/use-cases/get-xp-ledger.use-case';
import { GrantRecognitionTokenUseCase } from '../modules/progression/application/use-cases/grant-recognition-token.use-case';
import { RolloverWeekUseCase } from '../modules/progression/application/use-cases/rollover-week.use-case';
import { XpAwarder } from '../modules/progression/application/xp-awarder';
import {
  InMemoryClanQuestBonusRepository,
  InMemoryWeeklyLeaderLogRepository,
  InMemoryXpCounterRepository,
  InMemoryXpLedgerRepository,
} from '../modules/progression/infrastructure/in-memory/in-memory-progression-repositories';
import { Deadline } from '../modules/quests/domain/deadline.vo';
import { QuestDescription } from '../modules/quests/domain/quest-description.vo';
import { QuestScope, type QuestScopeName } from '../modules/quests/domain/quest-scope.vo';
import { QuestTitle } from '../modules/quests/domain/quest-title.vo';
import { Quest } from '../modules/quests/domain/quest.entity';
import { Submission } from '../modules/quests/domain/submission.entity';
import {
  InMemoryQuestRepository,
  InMemorySubmissionRepository,
} from '../modules/quests/infrastructure/in-memory/in-memory-quest-repositories';
import { IdentityUserDirectory } from '../modules/seasons/infrastructure/user-directory.adapter';
import { ClanName } from '../modules/seasons/domain/clan-name.vo';
import { Clan } from '../modules/seasons/domain/clan.entity';
import { ColorHex } from '../modules/seasons/domain/color-hex.vo';
import { SeasonMember } from '../modules/seasons/domain/season-member.entity';
import { SeasonName } from '../modules/seasons/domain/season-name.vo';
import { SeasonRules, type SeasonRulesInput } from '../modules/seasons/domain/season-rules.vo';
import { Season } from '../modules/seasons/domain/season.entity';
import {
  InMemoryClanRepository,
  InMemorySeasonMemberRepository,
  InMemorySeasonRepository,
} from '../modules/seasons/infrastructure/in-memory/in-memory-repositories';

const HASH = `$2a$12$${'a'.repeat(53)}`;

export type Player = { user: User; member: SeasonMember };

/**
 * Mundo em memoria para testes de arbitration/progression/avatars: temporada ACTIVE com os cla
 * Fenix (Ana, Caio) e Dragao (Bia, Davi), organizador, todos os repositorios e use cases.
 * `clock` comeca numa terca-feira (2026-03-10T12:00Z).
 */
export async function buildGame(rules: SeasonRulesInput = {}) {
  const clock = new FixedClock('2026-03-10T12:00:00.000Z');
  const uow = new PassthroughUnitOfWork();
  const notifier = new RecordingRealtimeNotifier();
  const calendar = new DateFnsWeekCalendar();
  const users = new InMemoryUserRepository();
  const seasons = new InMemorySeasonRepository();
  const clans = new InMemoryClanRepository();
  const members = new InMemorySeasonMemberRepository();
  const quests = new InMemoryQuestRepository();
  const submissions = new InMemorySubmissionRepository();
  const cards = new InMemoryCardRepository();
  const expiryScheduler = new RecordingRedCardExpiryScheduler();
  const ledger = new InMemoryXpLedgerRepository();
  const logs = new InMemoryWeeklyLeaderLogRepository();
  const bonuses = new InMemoryClanQuestBonusRepository();
  const counters = new InMemoryXpCounterRepository(members, clans, users);
  const directory = new IdentityUserDirectory(users);
  const membership = new InMemoryAccountMembershipGateway(seasons, members, calendar);
  const storage = new FakeObjectStorage();
  const awarder = new XpAwarder(counters, ledger, uow);
  const engagement = new ClanEngagementService(
    members,
    clans,
    cards,
    submissions,
    bonuses,
    awarder,
  );

  const addUser = async (
    name: string,
    role: UserRole = 'PARTICIPANT',
    status: AccountStatusName = 'ACTIVE',
  ) => {
    const user = User.create({
      name: PersonName.create(name),
      email: Email.create(`${name.toLowerCase()}@x.com`),
      passwordHash: PasswordHash.create(HASH),
      role,
      status: AccountStatus.create(status),
      now: clock.now(),
    });
    await users.save(user);
    return user;
  };

  const organizer = await addUser('Org', 'ORGANIZER');
  const season = Season.create({
    organizerId: organizer.id,
    name: SeasonName.create('Temporada 1'),
    period: DateRange.create(new Date('2026-03-01T00:00:00Z'), new Date('2026-06-01T00:00:00Z')),
    rules: SeasonRules.create(rules),
    now: clock.now(),
  });
  const fenix = Clan.create({
    seasonId: season.id,
    name: ClanName.create('Fênix'),
    colorHex: ColorHex.create('#FF0000'),
  });
  const dragao = Clan.create({
    seasonId: season.id,
    name: ClanName.create('Dragão'),
    colorHex: ColorHex.create('#00FF00'),
  });
  await clans.save(fenix);
  await clans.save(dragao);

  const addPlayer = async (
    name: string,
    clan: Clan,
    joinedAt = new Date('2026-03-02T00:00:00Z'),
  ) => {
    const user = await addUser(name);
    const member = SeasonMember.create({
      seasonId: season.id,
      userId: user.id,
      clanId: clan.id,
      now: joinedAt,
    });
    await members.add(member);
    return { user, member } satisfies Player;
  };

  const ana = await addPlayer('Ana', fenix);
  const caio = await addPlayer('Caio', fenix);
  const bia = await addPlayer('Bia', dragao);
  const davi = await addPlayer('Davi', dragao);
  season.activate(
    [
      { clanId: fenix.id.value, memberCount: 2, hasLeader: true },
      { clanId: dragao.id.value, memberCount: 2, hasLeader: true },
    ],
    clock.now(),
  );
  await seasons.save(season);

  const approve = new ApproveSubmissionUseCase(
    submissions,
    quests,
    seasons,
    members,
    cards,
    awarder,
    engagement,
    uow,
    notifier,
    clock,
  );

  const game = {
    clock,
    uow,
    notifier,
    calendar,
    users,
    directory,
    storage,
    seasons,
    clans,
    members,
    quests,
    submissions,
    cards,
    expiryScheduler,
    ledger,
    logs,
    bonuses,
    counters,
    awarder,
    organizer,
    season,
    seasonId: season.id.value,
    fenix,
    dragao,
    ana,
    caio,
    bia,
    davi,
    addUser,
    addPlayer,
    approve,
    reject: new RejectSubmissionUseCase(submissions, seasons, uow, clock),
    issueYellow: new IssueYellowCardUseCase(seasons, members, cards, uow, notifier, clock),
    issueRed: new IssueRedCardUseCase(
      seasons,
      members,
      cards,
      expiryScheduler,
      calendar,
      uow,
      notifier,
      clock,
    ),
    expireRed: new ExpireRedCardUseCase(cards, members, uow, notifier, clock),
    listCards: new ListMemberCardsUseCase(seasons, members, users, cards, clock),
    listPending: new ListPendingSubmissionsUseCase(
      seasons,
      submissions,
      quests,
      members,
      clans,
      users,
      clock,
    ),
    adjustXp: new AdjustXpUseCase(seasons, members, clans, awarder, uow, notifier, clock),
    grantToken: new GrantRecognitionTokenUseCase(
      seasons,
      members,
      logs,
      awarder,
      uow,
      notifier,
      clock,
    ),
    assignLeader: new AssignWeeklyLeaderUseCase(
      seasons,
      clans,
      members,
      directory,
      logs,
      calendar,
      uow,
      notifier,
      clock,
    ),
    rollover: new RolloverWeekUseCase(
      seasons,
      clans,
      members,
      directory,
      logs,
      counters,
      calendar,
      uow,
      notifier,
      clock,
    ),
    leaderboard: new GetLeaderboardUseCase(seasons, members, clans, users, storage),
    progress: new GetPlayerProgressUseCase(seasons, members, clans, users, logs, clock),
    getLedger: new GetXpLedgerUseCase(seasons, members, ledger, users),
    membership,
    approveUser: new ApproveUserUseCase(users, clock),
    deactivateUser: new DeactivateUserUseCase(users, membership, uow, notifier, clock),
    changeUserRole: new ChangeUserRoleUseCase(users, membership, uow),
    listUsers: new ListUsersUseCase(users),
    avatarCatalog: new GetAvatarCatalogUseCase(users),
    updateAvatar: new UpdateAvatarUseCase(users),

    /** Missao PUBLISHED (prazo padrao: +7 dias). */
    async newQuest(
      over: {
        scope?: QuestScopeName;
        baseXp?: number;
        deadline?: Date;
        maxBonusPercent?: number;
        maxBonusXp?: number;
        title?: string;
      } = {},
    ): Promise<Quest> {
      const now = clock.now();
      const quest = Quest.create({
        seasonId: season.id,
        scope: QuestScope.create(over.scope ?? 'INDIVIDUAL_GLOBAL'),
        title: QuestTitle.create(over.title ?? 'Missão'),
        description: QuestDescription.create('descricao'),
        baseXp: XpAmount.create(over.baseXp ?? 100),
        deadline: Deadline.create(over.deadline ?? new Date(now.getTime() + 7 * 86_400_000), now),
        allowLate: true,
        requiresEvidence: false,
        maxBonusPercent:
          over.maxBonusPercent === undefined ? null : Percentage.create(over.maxBonusPercent),
        maxBonusXp: over.maxBonusXp === undefined ? null : XpAmount.create(over.maxBonusXp),
        now,
      });
      quest.publish(now);
      await quests.save(quest);
      return quest;
    },

    /** Submissao PENDING do jogador (individual) ou do cla dele (coletiva). */
    async submit(
      player: Player,
      quest: Quest,
      opts: { isLate?: boolean } = {},
    ): Promise<Submission> {
      const submission = Submission.create({
        questId: quest.id,
        seasonId: season.id,
        scope: quest.scope.value,
        memberId: player.member.id,
        clanId: player.member.clanId,
        submittedByUserId: player.user.id,
        text: null,
        evidenceKeys: [],
        isLate: opts.isLate ?? false,
        now: clock.now(),
      });
      await submissions.save(submission);
      return submission;
    },

    approveAs: (
      submission: Submission,
      over: Partial<Parameters<ApproveSubmissionUseCase['execute']>[0]> = {},
    ) =>
      approve.execute({
        actorId: organizer.id.value,
        submissionId: submission.id.value,
        ...over,
      }),
    newId: (): string => UniqueEntityId.create().value,
  };
  return game;
}

export type Game = Awaited<ReturnType<typeof buildGame>>;
