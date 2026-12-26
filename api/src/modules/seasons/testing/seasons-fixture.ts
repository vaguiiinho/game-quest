import { FakeObjectStorage, FixedClock, PassthroughUnitOfWork } from '../../../shared/testing';
import type { AccountStatusName, UserRole } from '../../../shared/domain/roles';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { ActivateSeasonUseCase } from '../application/use-cases/activate-season.use-case';
import { CloseSeasonUseCase } from '../application/use-cases/close-season.use-case';
import { CreateClanUseCase } from '../application/use-cases/create-clan.use-case';
import { CreateSeasonUseCase } from '../application/use-cases/create-season.use-case';
import { EnrollMemberUseCase } from '../application/use-cases/enroll-member.use-case';
import { GetSeasonResultsUseCase } from '../application/use-cases/get-season-results.use-case';
import { GetSeasonUseCase } from '../application/use-cases/get-season.use-case';
import { ListMembersUseCase } from '../application/use-cases/list-members.use-case';
import { ListSeasonsUseCase } from '../application/use-cases/list-seasons.use-case';
import { RequestCrestUploadUseCase } from '../application/use-cases/request-crest-upload.use-case';
import { RemoveMemberUseCase } from '../application/use-cases/remove-member.use-case';
import { UpdateClanUseCase } from '../application/use-cases/update-clan.use-case';
import { UpdateSeasonUseCase } from '../application/use-cases/update-season.use-case';
import { SeasonAccessService } from '../application/season-access.service';
import {
  InMemoryClanRepository,
  InMemorySeasonMemberRepository,
  InMemorySeasonRepository,
  InMemorySeasonResultRepository,
  InMemoryUserDirectory,
  RecordingSeasonJobScheduler,
  StubSeasonHighlightsSource,
} from '../infrastructure/in-memory/in-memory-repositories';

export function buildSeasonsFixture() {
  const clock = new FixedClock('2026-03-01T12:00:00.000Z');
  const seasons = new InMemorySeasonRepository();
  const clans = new InMemoryClanRepository();
  const members = new InMemorySeasonMemberRepository();
  const results = new InMemorySeasonResultRepository();
  const users = new InMemoryUserDirectory();
  const highlights = new StubSeasonHighlightsSource();
  const scheduler = new RecordingSeasonJobScheduler();
  const storage = new FakeObjectStorage();
  const uow = new PassthroughUnitOfWork();

  const addUser = (
    role: UserRole,
    name: string,
    status: AccountStatusName = 'ACTIVE',
  ): { id: string; email: string } => {
    const id = UniqueEntityId.create().value;
    const email = `${name.toLowerCase()}@x.com`;
    users.add({ id, name, email, role, status, rank: 'NOVICE', avatarConfigJson: '{}' });
    return { id, email };
  };

  return {
    clock,
    seasons,
    clans,
    members,
    results,
    users,
    highlights,
    scheduler,
    storage,
    uow,
    addUser,
    createSeason: new CreateSeasonUseCase(seasons, users, clock, uow),
    updateSeason: new UpdateSeasonUseCase(seasons, scheduler, uow),
    activateSeason: new ActivateSeasonUseCase(seasons, clans, members, scheduler, uow, clock),
    closeSeason: new CloseSeasonUseCase(seasons, clans, results, highlights, scheduler, uow, clock),
    listSeasons: new ListSeasonsUseCase(seasons, clans, members, users),
    getSeason: new GetSeasonUseCase(seasons, clans, members, storage, users),
    createClan: new CreateClanUseCase(seasons, clans, storage),
    updateClan: new UpdateClanUseCase(seasons, clans, storage),
    enrollMember: new EnrollMemberUseCase(seasons, clans, members, users, clock),
    removeMember: new RemoveMemberUseCase(seasons, members),
    listMembers: new ListMembersUseCase(seasons, members, users),
    getResults: new GetSeasonResultsUseCase(seasons, members, results, clans, storage),
    requestCrestUpload: new RequestCrestUploadUseCase(seasons, storage, clock),
    access: new SeasonAccessService(seasons, members),
  };
}

export type SeasonsFixture = ReturnType<typeof buildSeasonsFixture>;

/** Cenario pronto: organizador, temporada DRAFT, 2 clas e 1 participante em cada (lideres por padrao, R18'). */
export async function seedDraftSeason(f: SeasonsFixture, opts: { leaders?: boolean } = {}) {
  const organizer = f.addUser('ORGANIZER', 'Org');
  const ana = f.addUser('PARTICIPANT', 'Ana');
  const bia = f.addUser('PARTICIPANT', 'Bia');
  const { seasonId } = await f.createSeason.execute({
    actorId: organizer.id,
    name: 'Temporada 1',
    startsAt: '2026-03-01T00:00:00Z',
    endsAt: '2026-06-01T00:00:00Z',
  });
  const { clanId: fenix } = await f.createClan.execute({
    actorId: organizer.id,
    seasonId,
    name: 'Fênix',
    colorHex: '#ff0000',
  });
  const { clanId: dragao } = await f.createClan.execute({
    actorId: organizer.id,
    seasonId,
    name: 'Dragão',
    colorHex: '#00ff00',
  });
  const a = await f.enrollMember.execute({
    actorId: organizer.id,
    seasonId,
    clanId: fenix,
    participantEmail: ana.email,
  });
  const b = await f.enrollMember.execute({
    actorId: organizer.id,
    seasonId,
    clanId: dragao,
    participantEmail: bia.email,
  });
  if (opts.leaders ?? true) {
    await f.members.setWeeklyLeader(UniqueEntityId.restore(a.memberId), true);
    await f.members.setWeeklyLeader(UniqueEntityId.restore(b.memberId), true);
  }
  return {
    organizer,
    ana,
    bia,
    seasonId,
    fenix,
    dragao,
    anaMemberId: a.memberId,
    biaMemberId: b.memberId,
  };
}
