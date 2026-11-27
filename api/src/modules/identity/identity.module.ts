import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { CLOCK, type Clock } from '../../shared/application/ports/clock.port';
import { TOKEN_VERIFIER } from '../../shared/application/ports/token-verifier.port';
import { APP_ENV, type AppEnv } from '../../shared/infrastructure/config/env';
import { JwtAuthGuard } from '../../shared/presentation/guards/jwt-auth.guard';
import { RolesGuard } from '../../shared/presentation/guards/roles.guard';
import { PASSWORD_HASHER, type PasswordHasher } from './application/ports/password-hasher.port';
import { TOKEN_ISSUER } from './application/ports/token-issuer.port';
import { USER_REPOSITORY, type UserRepository } from './application/ports/user.repository';
import { AuthenticateUserUseCase } from './application/use-cases/authenticate-user.use-case';
import { CreateOrganizerUseCase } from './application/use-cases/create-organizer.use-case';
import { GetCurrentUserUseCase } from './application/use-cases/get-current-user.use-case';
import { RegisterParticipantUseCase } from './application/use-cases/register-participant.use-case';
import { BcryptPasswordHasher } from './infrastructure/bcrypt-password-hasher';
import { JwtTokenService } from './infrastructure/jwt-token.service';
import { PrismaUserRepository } from './infrastructure/prisma-user.repository';
import { AuthController } from './presentation/auth.controller';
import { MeController } from './presentation/me.controller';

const JWT_TOKEN_SERVICE = Symbol('JwtTokenService');

@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 10 }])],
  controllers: [AuthController, MeController],
  providers: [
    { provide: USER_REPOSITORY, useClass: PrismaUserRepository },
    { provide: PASSWORD_HASHER, useClass: BcryptPasswordHasher },
    {
      provide: JWT_TOKEN_SERVICE,
      useFactory: (env: AppEnv) => new JwtTokenService(env.jwtSecret, env.jwtExpiresInSeconds),
      inject: [APP_ENV],
    },
    { provide: TOKEN_ISSUER, useExisting: JWT_TOKEN_SERVICE },
    { provide: TOKEN_VERIFIER, useExisting: JWT_TOKEN_SERVICE },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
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
      provide: GetCurrentUserUseCase,
      useFactory: (users: UserRepository) => new GetCurrentUserUseCase(users),
      inject: [USER_REPOSITORY],
    },
  ],
  exports: [USER_REPOSITORY, PASSWORD_HASHER, TOKEN_VERIFIER, CreateOrganizerUseCase],
})
export class IdentityModule {}
