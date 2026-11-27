import { Controller, Get } from '@nestjs/common';

/** Liveness: GET /api/health (smoke via Nginx). */
@Controller('health')
export class HealthController {
  @Get()
  check(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
