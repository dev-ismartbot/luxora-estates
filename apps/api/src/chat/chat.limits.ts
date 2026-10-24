import { Inject, Injectable, Optional } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { DatabaseService } from '../db/database.service.js';
import { RateLimiter } from '../http/rate-limiter.js';
import { ApiConfig } from '../config/config.module.js';
import { ApiException } from '../http/api-exception.js';

@Injectable()
export class ChatLimits {
  private readonly counts = new Map<string, number>();
  private started = Date.now();
  private active = 0;
  constructor(
    @Inject(ApiConfig) private readonly config: ApiConfig,
    @Optional() @Inject(DatabaseService) private readonly database?: DatabaseService,
  ) {}
  async acquireShared(owner: string, ip: string, authenticated: boolean) {
    if (this.config.values.APP_ENV === 'local') return this.acquire(owner, ip, authenticated);
    const database = this.database;
    if (!database) throw new ApiException('DEPENDENCY_UNAVAILABLE');
    const env = this.config.values;
    for (const [key, limit] of [
      [`owner:${owner}`, authenticated ? env.CHAT_USER_RATE_LIMIT : env.CHAT_VISITOR_RATE_LIMIT],
      [`ip:${ip}`, env.CHAT_IP_RATE_LIMIT],
    ] as const) {
      const decision = await new RateLimiter(
        new ApiConfig({ ...env, RATE_LIMIT_MAX_REQUESTS: limit }),
        database,
      ).consumeShared(key, 'chat');
      if (!decision.allowed)
        throw new ApiException(
          decision.capacityExceeded ? 'DEPENDENCY_UNAVAILABLE' : 'RATE_LIMITED',
        );
    }
    const lease = `chat:${randomUUID()}`;
    await database.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('chat:capacity'))`);
      await tx.execute(
        sql`delete from rate_limit_buckets where namespace='chat-capacity' and expires_at<=now()`,
      );
      const result = await tx.execute(
        sql`select count(*)::int as total from rate_limit_buckets where namespace='chat-capacity'`,
      );
      if (Number(result.rows[0]?.total) >= env.CHAT_MAX_CONCURRENT)
        throw new ApiException('RATE_LIMITED');
      await tx.execute(
        sql`insert into rate_limit_buckets(key,namespace,count,expires_at) values(${lease},'chat-capacity',1,now()+interval '100 seconds')`,
      );
    });
    return async () => {
      await database.db.execute(
        sql`delete from rate_limit_buckets where key=${lease} and namespace='chat-capacity'`,
      );
    };
  }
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
