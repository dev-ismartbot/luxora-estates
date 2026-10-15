import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { loadEnvironment } from './config/environment.js';
import { configureApplication } from './application.js';

async function bootstrap() {
  const env = loadEnvironment();
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(env), {
    bodyParser: false,
  });
  configureApplication(app);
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
