import { Inject, Injectable } from '@nestjs/common';
import { ApiConfig } from '../config/config.module.js';

export type RateDecision = { allowed: boolean; capacityExceeded: boolean; retryAfter: number };

@Injectable()
export class RateLimiter {
  private readonly counts = new Map<string, number>();
  private windowStart = Date.now();

  constructor(@Inject(ApiConfig) private readonly config: ApiConfig) {}

  consume(key: string, now = Date.now()): RateDecision {
    const {
      RATE_LIMIT_WINDOW_MS: windowMs,
      RATE_LIMIT_MAX_KEYS: maxKeys,
      RATE_LIMIT_MAX_REQUESTS: limit,
    } = this.config.values;
    if (now - this.windowStart >= windowMs || now < this.windowStart) {
      this.counts.clear();
      this.windowStart = now;
    }
    const retryAfter = Math.max(1, Math.ceil((this.windowStart + windowMs - now) / 1000));
    const count = this.counts.get(key);
    // Never evict active keys: eviction would let callers bypass limits by cycling addresses.
    if (count === undefined && this.counts.size >= maxKeys)
      return { allowed: false, capacityExceeded: true, retryAfter };
    if ((count ?? 0) >= limit) return { allowed: false, capacityExceeded: false, retryAfter };
    this.counts.set(key, (count ?? 0) + 1);
    return { allowed: true, capacityExceeded: false, retryAfter };
  }
}
