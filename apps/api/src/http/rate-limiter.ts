import { createHash } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { DatabaseService } from '../db/database.service.js';
import { Inject, Injectable, Optional } from '@nestjs/common';
import { ApiConfig } from '../config/config.module.js';

export type RateDecision = { allowed: boolean; capacityExceeded: boolean; retryAfter: number };

@Injectable()
export class RateLimiter {
  private readonly counts = new Map<string, number>();
  private windowStart = Date.now();

  constructor(
    @Inject(ApiConfig) private readonly config: ApiConfig,
    @Optional() @Inject(DatabaseService) private readonly database?: DatabaseService,
  ) {}
  async consumeShared(key: string, namespace = 'http'): Promise<RateDecision> {
    if (this.config.values.APP_ENV === 'local') return this.consume(key);
    if (!this.database) return { allowed: false, capacityExceeded: true, retryAfter: 60 };
    const env = this.config.values;
    const digest = createHash('sha256')
      .update(namespace + ':' + key)
      .digest('hex');
    try {
      return await this.database.transaction(async (tx) => {
        // Short serialized counter transaction across replicas; never evict live keys.
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'rate:' + namespace}))`);
        await tx.execute(
          sql`delete from rate_limit_buckets where namespace=${namespace} and expires_at<=now()`,
        );
        const existing = await tx.execute(
          sql`select count,expires_at from rate_limit_buckets where key=${digest} for update`,
        );
        const row = existing.rows[0] as { count: number; expires_at: Date } | undefined;
        const retryAfter = row
          ? Math.max(1, Math.ceil((new Date(row.expires_at).getTime() - Date.now()) / 1000))
          : Math.ceil(env.RATE_LIMIT_WINDOW_MS / 1000);
        if (row) {
          if (row.count >= env.RATE_LIMIT_MAX_REQUESTS)
            return { allowed: false, capacityExceeded: false, retryAfter };
          await tx.execute(sql`update rate_limit_buckets set count=count+1 where key=${digest}`);
        } else {
          const count = await tx.execute(
            sql`select count(*)::int as total from rate_limit_buckets where namespace=${namespace}`,
          );
          if (Number(count.rows[0]?.total) >= env.RATE_LIMIT_MAX_KEYS)
            return { allowed: false, capacityExceeded: true, retryAfter };
          await tx.execute(
            sql`insert into rate_limit_buckets(key,namespace,count,expires_at) values(${digest},${namespace},1,now()+${env.RATE_LIMIT_WINDOW_MS}*interval '1 millisecond')`,
          );
        }
        return { allowed: true, capacityExceeded: false, retryAfter };
      });
    } catch {
      return { allowed: false, capacityExceeded: true, retryAfter: 60 };
    }
  }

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
