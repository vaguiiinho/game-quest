import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { ACCOUNT_ACCESS } from '../../shared/application/ports/account-access.port';
import { CLOCK, type Clock } from '../../shared/application/ports/clock.port';
import type { RealtimeNotifier } from '../../shared/application/ports/realtime-notifier.port';
import { REALTIME_NOTIFIER } from '../../shared/application/ports/realtime-notifier.port';
import { UNIT_OF_WORK, type UnitOfWork } from '../../shared/application/ports/unit-of-work.port';
import { TOKEN_VERIFIER } from '../../shared/application/ports/token-verifier.port';
import { APP_ENV, type AppEnv } from '../../shared/infrastructure/config/env';
import { JwtAuthGuard } from '../../shared/presentation/guards/jwt-auth.guard';
import { DemoWriteThrottlerGuard } from '../../shared/presentation/guards/demo-write-throttler.guard';
import { RolesGuard } from '../../shared/presentation/guards/roles.guard';
import {
  ACCOUNT_MEMBERSHIP_GATEWAY,
  type AccountMembershipGateway,
} from './application/ports/account-membership.gateway';
import { PASSWORD_HASHER, type PasswordHasher } from './application/ports/password-hasher.port';
import { TOKEN_ISSUER } from './application/ports/token-issuer.port';
import { USER_REPOSITORY, type UserRepository } from './application/ports/user.repository';
import { ApproveUserUseCase } from './application/use-cases/approve-user.use-case';
import { AuthenticateUserUseCase } from './application/use-cases/authenticate-user.use-case';
import { BootstrapAdminUseCase } from './application/use-cases/bootstrap-admin.use-case';
import { ChangeUserRoleUseCase } from './application/use-cases/change-user-role.use-case';
import { CreateOrganizerUseCase } from './application/use-cases/create-organizer.use-case';
import { DeactivateUserUseCase } from './application/use-cases/deactivate-user.use-case';
import { GetCurrentUserUseCase } from './application/use-cases/get-current-user.use-case';
import { ListUsersUseCase } from './application/use-cases/list-users.use-case';
import { RegisterParticipantUseCase } from './application/use-cases/register-participant.use-case';
import { BcryptPasswordHasher } from './infrastructure/bcrypt-password-hasher';
import { JwtTokenService } from './infrastructure/jwt-token.service';
import { PrismaAccountAccess } from './infrastructure/prisma-account-access';
import { PrismaAccountMembershipGateway } from './infrastructure/prisma-account-membership.gateway';
import { PrismaUserRepository } from './infrastructure/prisma-user.repository';
import { AdminUsersController } from './presentation/admin-users.controller';
import { AuthController } from './presentation/auth.controller';
import { MeController } from './presentation/me.controller';

const JWT_TOKEN_SERVICE = Symbol('JwtTokenService');

@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 10 }])],
  controllers: [AuthController, MeController, AdminUsersController],
  providers: [
    { provide: USER_REPOSITORY, useClass: PrismaUserRepository },
    { provide: PASSWORD_HASHER, useClass: BcryptPasswordHasher },
    { provide: ACCOUNT_ACCESS, useClass: PrismaAccountAccess },
    { provide: ACCOUNT_MEMBERSHIP_GATEWAY, useClass: PrismaAccountMembershipGateway },
    {
      provide: JWT_TOKEN_SERVICE,
      useFactory: (env: AppEnv) => new JwtTokenService(env.jwtSecret, env.jwtExpiresInSeconds),
      inject: [APP_ENV],
    },
    { provide: TOKEN_ISSUER, useExisting: JWT_TOKEN_SERVICE },
    { provide: TOKEN_VERIFIER, useExisting: JWT_TOKEN_SERVICE },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: DemoWriteThrottlerGuard },
    {
      provide: RegisterParticipantUseCase,
      useFactory: (users: UserRepository, hasher: PasswordHasher, clock: Clock) =>
        new RegisterParticipantUseCase(users, hasher, clock),
      inject: [USER_REPOSITORY, PASSWORD_HASHER, CLOCK],
    },
    {
      provide: CreateOrganizerUseCase,
      useFactory: (users: UserRepository, hasher: PasswordHasher, clock: Clock) =>
        new CreateOrganizerUseCase(users, hasher, clock),
      inject: [USER_REPOSITORY, PASSWORD_HASHER, CLOCK],
    },
    {
      provide: AuthenticateUserUseCase,
      useFactory: (users: UserRepository, hasher: PasswordHasher, tokens: JwtTokenService) =>
        new AuthenticateUserUseCase(users, hasher, tokens),
      inject: [USER_REPOSITORY, PASSWORD_HASHER, JWT_TOKEN_SERVICE],
    },
    {
      provide: BootstrapAdminUseCase,
      useFactory: (users: UserRepository, hasher: PasswordHasher, clock: Clock) =>
        new BootstrapAdminUseCase(users, hasher, clock),
      inject: [USER_REPOSITORY, PASSWORD_HASHER, CLOCK],
    },
    {
      provide: ListUsersUseCase,
      useFactory: (users: UserRepository) => new ListUsersUseCase(users),
      inject: [USER_REPOSITORY],
    },
    {
      provide: ApproveUserUseCase,
      useFactory: (users: UserRepository, clock: Clock) => new ApproveUserUseCase(users, clock),
      inject: [USER_REPOSITORY, CLOCK],
    },
    {
      provide: DeactivateUserUseCase,
      useFactory: (
        users: UserRepository,
        membership: AccountMembershipGateway,
        uow: UnitOfWork,
        notifier: RealtimeNotifier,
        clock: Clock,
      ) => new DeactivateUserUseCase(users, membership, uow, notifier, clock),
      inject: [USER_REPOSITORY, ACCOUNT_MEMBERSHIP_GATEWAY, UNIT_OF_WORK, REALTIME_NOTIFIER, CLOCK],
    },
    {
      provide: ChangeUserRoleUseCase,
      useFactory: (users: UserRepository, membership: AccountMembershipGateway, uow: UnitOfWork) =>
        new ChangeUserRoleUseCase(users, membership, uow),
      inject: [USER_REPOSITORY, ACCOUNT_MEMBERSHIP_GATEWAY, UNIT_OF_WORK],
    },
    {
      provide: GetCurrentUserUseCase,
      useFactory: (users: UserRepository) => new GetCurrentUserUseCase(users),
      inject: [USER_REPOSITORY],
    },
  ],
  exports: [
    USER_REPOSITORY,
    PASSWORD_HASHER,
    TOKEN_VERIFIER,
    ACCOUNT_ACCESS,
    CreateOrganizerUseCase,
    BootstrapAdminUseCase,
  ],
})
export class IdentityModule {}
