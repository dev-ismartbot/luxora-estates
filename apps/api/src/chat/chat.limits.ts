import { Inject, Injectable } from '@nestjs/common';
import { ApiConfig } from '../config/config.module.js';
import { ApiException } from '../http/api-exception.js';

@Injectable()
export class ChatLimits {
  private readonly counts = new Map<string, number>();
  private started = Date.now();
  private active = 0;
  constructor(@Inject(ApiConfig) private readonly config: ApiConfig) {}
  acquire(owner: string, ip: string, authenticated: boolean) {
    const env = this.config.values;
    const now = Date.now();
    if (now - this.started >= env.RATE_LIMIT_WINDOW_MS) {
      this.counts.clear();
      this.started = now;
    }
    const entries: Array<[string, number]> = [
      [`owner:${owner}`, authenticated ? env.CHAT_USER_RATE_LIMIT : env.CHAT_VISITOR_RATE_LIMIT],
      [`ip:${ip}`, env.CHAT_IP_RATE_LIMIT],
    ];
    if (entries.some(([key, limit]) => (this.counts.get(key) ?? 0) >= limit))
      throw new ApiException('RATE_LIMITED');
    if (
      entries.some(([key]) => !this.counts.has(key)) &&
      this.counts.size + 2 > env.RATE_LIMIT_MAX_KEYS
    )
      throw new ApiException('DEPENDENCY_UNAVAILABLE');
    if (this.active >= env.CHAT_MAX_CONCURRENT) throw new ApiException('RATE_LIMITED');
    for (const [key] of entries) this.counts.set(key, (this.counts.get(key) ?? 0) + 1);
    this.active++;
    let released = false;
    return () => {
      if (!released) {
        this.active--;
        released = true;
      }
    };
  }
}
