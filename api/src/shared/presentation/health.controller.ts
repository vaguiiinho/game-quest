import { Controller, Get } from '@nestjs/common';
import { Public } from './decorators/auth.decorators';

/** Liveness: GET /api/health (smoke via Nginx). */
@Public()
@Controller('health')
export class HealthController {
  @Get()
  check(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
