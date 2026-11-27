import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { Public } from '../../../shared/presentation/decorators/auth.decorators';
import {
  AuthenticateUserOutput,
  AuthenticateUserUseCase,
} from '../application/use-cases/authenticate-user.use-case';
import {
  RegisterParticipantOutput,
  RegisterParticipantUseCase,
} from '../application/use-cases/register-participant.use-case';
import { LoginDto, RegisterDto } from './auth.dto';

@Public()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly registerParticipant: RegisterParticipantUseCase,
    private readonly authenticateUser: AuthenticateUserUseCase,
  ) {}

  @Post('register')
  register(@Body() body: RegisterDto): Promise<RegisterParticipantOutput> {
    return this.registerParticipant.execute(body);
  }

  /** Rate limit 10/min/IP (ADR 0003). */
  @Post('login')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  login(@Body() body: LoginDto): Promise<AuthenticateUserOutput> {
    return this.authenticateUser.execute(body);
  }
}
