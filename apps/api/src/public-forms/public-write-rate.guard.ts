import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { DatabaseService } from '../db/database.service.js';
import { ApiConfig } from '../config/config.module.js';
import { ApiException } from '../http/api-exception.js';
import { RateLimiter } from '../http/rate-limiter.js';
import type { ApiRequest } from '../http/request.js';

@Injectable()
export class PublicWriteRateGuard implements CanActivate {
  private readonly limiter: RateLimiter;

  constructor(
    @Inject(ApiConfig) config: ApiConfig,
    @Inject(DatabaseService) database: DatabaseService,
  ) {
    this.limiter = new RateLimiter(
      new ApiConfig({
        ...config.values,
        RATE_LIMIT_MAX_REQUESTS: config.values.PUBLIC_WRITE_RATE_LIMIT,
      }),
      database,
    );
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<ApiRequest>();
    const decision = await this.limiter.consumeShared(
      `${context.getHandler().name}:${request.ip ?? request.socket.remoteAddress ?? 'unknown'}`,
      'public-write',
    );
    if (decision.allowed) return true;
    context
      .switchToHttp()
      .getResponse<{ setHeader(name: string, value: number): void }>()
      .setHeader('Retry-After', decision.retryAfter);
    throw new ApiException(decision.capacityExceeded ? 'DEPENDENCY_UNAVAILABLE' : 'RATE_LIMITED');
  }
}
