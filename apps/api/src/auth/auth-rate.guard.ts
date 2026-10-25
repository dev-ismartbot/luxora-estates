import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { DatabaseService } from '../db/database.service.js';
import { ApiConfig } from '../config/config.module.js';
import { ApiException } from '../http/api-exception.js';
import { RateLimiter } from '../http/rate-limiter.js';
import type { ApiRequest } from '../http/request.js';

@Injectable()
export class AuthRateGuard implements CanActivate {
  private readonly limiter: RateLimiter;
  constructor(
    @Inject(ApiConfig) config: ApiConfig,
    @Inject(DatabaseService) database: DatabaseService,
  ) {
    this.limiter = new RateLimiter(
      new ApiConfig({ ...config.values, RATE_LIMIT_MAX_REQUESTS: config.values.AUTH_RATE_LIMIT }),
      database,
    );
  }
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<ApiRequest>();
    const decision = await this.limiter.consumeShared(
      `${request.ip ?? request.socket.remoteAddress}:${context.getHandler().name}`,
      'auth',
    );
    if (decision.allowed) return true;
    context
      .switchToHttp()
      .getResponse<{ setHeader(name: string, value: number): void }>()
      .setHeader('Retry-After', decision.retryAfter);
    throw new ApiException(decision.capacityExceeded ? 'DEPENDENCY_UNAVAILABLE' : 'RATE_LIMITED');
  }
}
