import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { ApiConfig } from '../config/config.module.js';
import { ApiException } from '../http/api-exception.js';
import { RateLimiter } from '../http/rate-limiter.js';
import type { ApiRequest } from '../http/request.js';

@Injectable()
export class PublicWriteRateGuard implements CanActivate {
  private readonly limiter: RateLimiter;

  constructor(@Inject(ApiConfig) config: ApiConfig) {
    this.limiter = new RateLimiter(
      new ApiConfig({
        ...config.values,
        RATE_LIMIT_MAX_REQUESTS: config.values.PUBLIC_WRITE_RATE_LIMIT,
      }),
    );
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<ApiRequest>();
    const decision = this.limiter.consume(
      `${context.getHandler().name}:${request.socket.remoteAddress ?? 'unknown'}`,
    );
    if (decision.allowed) return true;
    context
      .switchToHttp()
      .getResponse<{ setHeader(name: string, value: number): void }>()
      .setHeader('Retry-After', decision.retryAfter);
    throw new ApiException(decision.capacityExceeded ? 'DEPENDENCY_UNAVAILABLE' : 'RATE_LIMITED');
  }
}
