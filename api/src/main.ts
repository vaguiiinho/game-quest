import 'reflect-metadata';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { loadEnv } from './shared/infrastructure/config/env';
import { configureApp } from './shared/presentation/configure-app';

async function bootstrap(): Promise<void> {
  const env = loadEnv(process.env); // fail-fast antes de subir qualquer provider
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.set('trust proxy', 1); // X-Forwarded-For do Nginx (rate limit por IP, ADR 0003)
  configureApp(app);
  app.enableShutdownHooks();
  await app.listen(env.apiPort, '0.0.0.0');
}
void bootstrap();
