import { randomUUID } from 'node:crypto';
import type { Server, ServerResponse } from 'node:http';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ApiConfig } from './config/config.module.js';
import { ApiException } from './http/api-exception.js';
import { RateLimiter } from './http/rate-limiter.js';
import type { ApiRequest } from './http/request.js';
import { RequestLogger } from './http/request-logger.js';

export function configureApplication(
  app: NestExpressApplication,
  options: { shutdownHooks?: boolean } = {},
): void {
  const env = app.get(ApiConfig).values;
  const logger = app.get(RequestLogger);
  const limiter = app.get(RateLimiter);
  const express = app.getHttpAdapter().getInstance();
  express.disable('x-powered-by');
  // Explicit proxy ranges only; never blindly trust a caller's forwarded headers.
  express.set(
    'trust proxy',
    env.TRUST_PROXY_CIDRS
      ? env.TRUST_PROXY_CIDRS.split(',')
          .map((value) => value.trim())
          .filter(Boolean)
      : false,
  );
  express.set('query parser', 'simple');
  app.setGlobalPrefix('api/v1');

  // Runs before CORS and parsers so even preflight and malformed JSON have a safe ID/log.
  app.use(
    async (request: ApiRequest, response: ServerResponse, next: (error?: unknown) => void) => {
      request.requestId = randomUUID();
      response.setHeader('X-Request-Id', request.requestId);
      response.setHeader('X-Content-Type-Options', 'nosniff');
      response.setHeader('Cache-Control', 'no-store');
      const started = performance.now();
      const method = ['GET', 'POST', 'PATCH', 'DELETE', 'PUT', 'OPTIONS', 'HEAD'].includes(
        request.method ?? '',
      )
        ? request.method
        : 'OTHER';
      response.once('finish', () =>
        logger.write({
          event: 'http_request',
          requestId: request.requestId,
          method,
          status: response.statusCode,
          durationMs: Math.round(performance.now() - started),
        }),
      );
      if (request.headers.origin !== undefined && request.headers.origin !== env.FRONTEND_URL)
        return next(new ApiException('ORIGIN_FORBIDDEN'));
      // Liveness remains available under load. Forwarded headers never choose a rate-limit key.
      const liveness =
        ['GET', 'HEAD'].includes(request.method ?? '') &&
        request.url?.split('?')[0] === '/api/v1/health';
      if (request.method !== 'OPTIONS' && !liveness) {
        const decision = await limiter.consumeShared(
          request.ip ?? request.socket.remoteAddress ?? 'unknown',
        );
        if (!decision.allowed) {
          response.setHeader('Retry-After', decision.retryAfter);
          return next(
            new ApiException(decision.capacityExceeded ? 'DEPENDENCY_UNAVAILABLE' : 'RATE_LIMITED'),
          );
        }
      }
      next();
    },
  );
  app.enableCors({
    origin: [env.FRONTEND_URL],
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type', 'X-CSRF-Token', 'Idempotency-Key'],
    exposedHeaders: ['X-Request-Id', 'Retry-After'],
  });
  app.useBodyParser('json', { limit: env.REQUEST_BODY_LIMIT_BYTES, strict: true, inflate: false });
  const server = app.getHttpServer() as Server;
  server.requestTimeout = env.HTTP_REQUEST_TIMEOUT_MS;
  server.headersTimeout = Math.min(10_000, env.HTTP_REQUEST_TIMEOUT_MS);
  server.maxHeadersCount = 100;
  if (options.shutdownHooks !== false) app.enableShutdownHooks();
}
