import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DomainErrorFilter } from './domain-error.filter';

/** Configuracao HTTP compartilhada entre `main.ts` e os testes e2e. */
export function configureApp(app: INestApplication): void {
  // Redes privadas (docker): req.ip = cliente real repassado via X-Forwarded-For (ADR 0003)
  (app as NestExpressApplication).set('trust proxy', 'loopback, uniquelocal');
  app.setGlobalPrefix('api');
  app.useGlobalFilters(new DomainErrorFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );
}
