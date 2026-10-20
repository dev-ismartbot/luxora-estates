import { Module, type DynamicModule, type ModuleMetadata, type Provider } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { HealthController } from '../health/health.controller.js';
import {
  AccessGuard,
  AccessTokenVerifier,
  DenyAccessTokenVerifier,
  DenyOwnershipLookup,
  OwnerGuard,
  OwnershipLookup,
  RolesGuard,
} from '../security/authorization.js';
import { ApiExceptionFilter } from './exception.filter.js';
import { ResponseInterceptor } from './response.interceptor.js';
import { REQUEST_LOG_SINK, RequestLogger, type RequestLogSink } from './request-logger.js';
import { RateLimiter } from './rate-limiter.js';

export type HttpAdapters = {
  imports?: ModuleMetadata['imports'];
  tokenVerifier?: Provider<AccessTokenVerifier>;
  ownershipLookup?: Provider<OwnershipLookup>;
  logSink?: RequestLogSink;
};

@Module({})
export class HttpFoundationModule {
  static register(adapters: HttpAdapters = {}): DynamicModule {
    return {
      module: HttpFoundationModule,
      imports: adapters.imports ?? [],
      controllers: [HealthController],
      providers: [
        adapters.tokenVerifier ?? {
          provide: AccessTokenVerifier,
          useClass: DenyAccessTokenVerifier,
        },
        adapters.ownershipLookup ?? { provide: OwnershipLookup, useClass: DenyOwnershipLookup },
        {
          provide: REQUEST_LOG_SINK,
          useValue:
            adapters.logSink ??
            (((entry) =>
              process.stdout.write(`${JSON.stringify(entry)}\n`)) satisfies RequestLogSink),
        },
        RequestLogger,
        RateLimiter,
        { provide: APP_GUARD, useClass: AccessGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
        { provide: APP_GUARD, useClass: OwnerGuard },
        { provide: APP_FILTER, useClass: ApiExceptionFilter },
        { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
      ],
      exports: [RequestLogger, RateLimiter],
    };
  }
}
