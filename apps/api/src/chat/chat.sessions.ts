import { createHmac, randomUUID } from 'node:crypto';
import type { ServerResponse } from 'node:http';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, isNull, lte, or } from 'drizzle-orm';
import { SignJWT, jwtVerify } from 'jose';
import { ChatFiltersSchema, type ChatFilters } from '@luxora/contracts';
import { ApiConfig } from '../config/config.module.js';
import { DatabaseService } from '../db/database.service.js';
import { chatFilterState } from '../db/schema.js';
import { ApiException } from '../http/api-exception.js';
import type { ApiRequest } from '../http/request.js';
import { opaqueToken } from '../auth/crypto.js';

export type ChatState = typeof chatFilterState.$inferSelect;
export type ChatOwner = { kind: 'user' | 'visitor'; id: string };
export type ChatTurn = { state: ChatState; owner: ChatOwner; lock: string; token: string };
const emptyFilters = () => ChatFiltersSchema.parse({});

@Injectable()
export class ChatSessions {
  constructor(
    @Inject(ApiConfig) private readonly config: ApiConfig,
    @Inject(DatabaseService) private readonly database: DatabaseService,
  ) {}
  configured() {
    return Boolean(this.config.values.CHAT_SESSION_SECRET ?? this.config.values.JWT_SECRET);
  }
  private key(purpose: string) {
    const secret = this.config.values.CHAT_SESSION_SECRET ?? this.config.values.JWT_SECRET;
    if (!secret) throw new ApiException('DEPENDENCY_UNAVAILABLE');
    return createHmac('sha256', secret).update(`luxora-chat:${purpose}`).digest();
  }
  owner(request: ApiRequest, response: ServerResponse): ChatOwner {
    if (request.principal) return { kind: 'user', id: request.principal.id };
    const env = this.config.values;
    const name = `${env.APP_ENV === 'local' ? '' : '__Host-'}luxora_chat_visitor`;
    const values = (request.headers.cookie ?? '')
      .split(';')
      .map((v) => v.trim().split('='))
      .filter(([key]) => key === name);
    let value =
      values.length === 1 && /^[A-Za-z0-9_-]{43}$/.test(values[0]?.[1] ?? '')
        ? values[0]![1]
        : undefined;
    if (!value) {
      value = opaqueToken();
      response.setHeader(
        'Set-Cookie',
        `${name}=${value}; Path=/; HttpOnly; SameSite=${env.AUTH_COOKIE_SAME_SITE === 'none' ? 'None' : 'Lax'}; Max-Age=86400${env.APP_ENV === 'local' ? '' : '; Secure'}`,
      );
    }
    return {
      kind: 'visitor',
      id: createHmac('sha256', this.key('visitor')).update(value!).digest('hex'),
    };
  }
  private owned(owner: ChatOwner) {
    return owner.kind === 'user'
      ? eq(chatFilterState.userId, owner.id)
      : eq(chatFilterState.visitorSessionHash, owner.id);
  }

  async acquire(owner: ChatOwner, token?: string): Promise<ChatTurn> {
    const now = new Date();
    let state: ChatState | undefined;
    let reuseToken = false;
    if (token) {
      let id: string;
      try {
        const { payload } = await jwtVerify(token, this.key('sign'), {
          algorithms: ['HS256'],
          issuer: 'luxora-chat',
          audience: 'luxora-chat',
          requiredClaims: ['exp', 'iat', 'sub'],
        });
        if (
          payload.owner !== owner.id ||
          payload.kind !== owner.kind ||
          typeof payload.sub !== 'string' ||
          !/^[a-f0-9-]{36}$/.test(payload.sub)
        )
          throw new Error();
        id = payload.sub;
      } catch {
        throw new ApiException('UNAUTHENTICATED');
      }
      [state] = await this.database.db
        .select()
        .from(chatFilterState)
        .where(and(eq(chatFilterState.conversationId, id), this.owned(owner)));
      if (!state) throw new ApiException('UNAUTHENTICATED');
      if (state.contextExpiresAt <= now)
        state = undefined; // Expired context never revives; retain old row.
      else reuseToken = true;
    }
    if (!state) {
      [state] = await this.database.db
        .insert(chatFilterState)
        .values({
          conversationId: randomUUID(),
          userId: owner.kind === 'user' ? owner.id : null,
          visitorSessionHash: owner.kind === 'visitor' ? owner.id : null,
          filters: emptyFilters(),
          messages: [],
          resultHistory: [],
          focusIds: [],
          locality: { city: null, country: null },
          contextExpiresAt: new Date(now.getTime() + 1_800_000),
        })
        .returning();
    }
    const lock = randomUUID();
    const [locked] = await this.database.db
      .update(chatFilterState)
      .set({ turnLockToken: lock, turnLockExpiresAt: new Date(now.getTime() + 100_000) })
      .where(
        and(
          eq(chatFilterState.conversationId, state!.conversationId),
          this.owned(owner),
          gt(chatFilterState.contextExpiresAt, now),
          or(isNull(chatFilterState.turnLockToken), lte(chatFilterState.turnLockExpiresAt, now)),
        ),
      )
      .returning();
    if (!locked) throw new ApiException('CONFLICT');
    try {
      const signed = reuseToken ? token : undefined;
      const newToken =
        signed ??
        (await new SignJWT({ kind: owner.kind, owner: owner.id })
          .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
          .setSubject(locked.conversationId)
          .setIssuer('luxora-chat')
          .setAudience('luxora-chat')
          .setIssuedAt()
          .setExpirationTime('24h')
          .sign(this.key('sign')));
      return { state: locked, owner, lock, token: newToken };
    } catch (error) {
      await this.release({ state: locked, owner, lock, token: '' });
      throw error;
    }
  }
  async save(
    turn: ChatTurn,
    message: string,
    answer: string,
    filters: ChatFilters,
    ids: string[],
    focus: string[],
    reset = false,
    recordResults = false,
    pending?: ChatFilters,
    requestId?: string,
    seenIds?: string[],
    unsupportedTravel = false,
  ) {
    const now = new Date();
    const [saved] = await this.database.db
      .update(chatFilterState)
      .set({
        filters,
        messages: [
          ...(reset ? [] : turn.state.messages),
          { role: 'user' as const, content: message, createdAt: now.toISOString() },
          { role: 'assistant' as const, content: answer, createdAt: now.toISOString() },
        ].slice(-12),
        resultHistory: reset
          ? []
          : recordResults
            ? [...turn.state.resultHistory, { propertyIds: ids.slice(0, 8) }].slice(-4)
            : turn.state.resultHistory,
        focusIds: focus.slice(0, 2),
        locality: {
          city: filters.city ?? null,
          country: filters.country ?? null,
          ...(pending ? { pending } : {}),
          unsupportedTravel,
          lastRequestId: requestId,
          lastResultIds: ids.slice(0, 8),
          seenIds: reset ? [] : seenIds?.slice(0, 256),
        },
        contextExpiresAt: new Date(now.getTime() + 1_800_000),
        turnLockToken: null,
        turnLockExpiresAt: null,
      })
      .where(
        and(
          eq(chatFilterState.conversationId, turn.state.conversationId),
          this.owned(turn.owner),
          eq(chatFilterState.turnLockToken, turn.lock),
          gt(chatFilterState.turnLockExpiresAt, now),
        ),
      )
      .returning({ id: chatFilterState.conversationId });
    if (!saved) throw new ApiException('CONFLICT');
    return new Date(now.getTime() + 1_800_000);
  }
  async release(turn: ChatTurn) {
    await this.database.db
      .update(chatFilterState)
      .set({ turnLockToken: null, turnLockExpiresAt: null })
      .where(
        and(
          eq(chatFilterState.conversationId, turn.state.conversationId),
          this.owned(turn.owner),
          eq(chatFilterState.turnLockToken, turn.lock),
        ),
      );
  }
}
