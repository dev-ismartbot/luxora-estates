import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { loadEnvironment } from './config/environment.js';

async function bootstrap() {
  const env = loadEnvironment();
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api/v1');
  app.enableCors({ origin: env.FRONTEND_URL, credentials: false });
  app.enableShutdownHooks();
  await app.listen(env.PORT, env.HOST);
  Logger.log(`API listening on port ${env.PORT} (${env.APP_ENV})`, 'Bootstrap');
}

bootstrap().catch((error: unknown) => {
  // Config messages are sanitized; unexpected errors don't dump environment values.
  const message =
    error instanceof Error && error.message.startsWith('Invalid API configuration:')
      ? error.message
      : 'API startup failed; check configuration and port availability.';
  console.error(message);
  process.exitCode = 1;
});
