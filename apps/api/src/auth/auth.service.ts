import { encryptMfa, decryptMfa, newMfaSecret, verifyTotp } from './totp.js';
import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { SignJWT, jwtVerify } from 'jose';
import {
  AccountRoleSchema,
  AuthUserSchema,
  z,
  type AuthUser,
  type LoginInput,
  type Principal,
  type RegisterInput,
  type SignupRole,
} from '@luxora/contracts';
import { ApiConfig } from '../config/config.module.js';
import { DatabaseService, type DatabaseTransaction } from '../db/database.service.js';
import { authFlows, oauthIdentities, refreshSessions, users } from '../db/schema.js';
import { ApiException } from '../http/api-exception.js';
import { AccessTokenVerifier } from '../security/authorization.js';
import { hashPassword, opaqueToken, tokenHash, verifyPassword } from './crypto.js';

type UserRow = typeof users.$inferSelect;
export type IssuedSession = {
  refreshToken: string;
  refreshExpiresAt: Date;
  accessToken: string;
  expiresAt: string;
  user: AuthUser;
};
const accessClaims = z.object({ sub: z.uuid(), sid: z.uuid(), exp: z.number(), iat: z.number() });

@Injectable()
export class AuthService extends AccessTokenVerifier {
  constructor(
    @Inject(ApiConfig) private readonly config: ApiConfig,
    @Inject(DatabaseService) private readonly database: DatabaseService,
  ) {
    super();
  }

  requireEnabled(): void {
    if (!this.config.values.AUTH_ENABLED) throw new ApiException('DEPENDENCY_UNAVAILABLE');
  }

  private user(row: UserRow, mfaRequired = false): AuthUser {
    return AuthUserSchema.parse({
      ...(mfaRequired ? { mfaRequired: true } : {}),
      id: row.id,
      name: row.name,
      email: row.email,
      role: AccountRoleSchema.parse(row.role),
    });
  }

  async requestRecovery(email: string, kind: 'password_reset' | 'email_verify') {
    this.requireEnabled();
    const env = this.config.values;
    // Generic response for known/unknown addresses; no token or account existence is returned.
    if (!env.RESEND_API_KEY || !env.EMAIL_FROM) throw new ApiException('DEPENDENCY_UNAVAILABLE');
    const [user] = await this.database.db
      .select()
      .from(users)
      .where(and(eq(users.email, email), isNull(users.deletedAt)))
      .limit(1);
    if (!user || (kind === 'password_reset' && !user.passwordHash)) return { accepted: true };
    const token = opaqueToken();
    const id = tokenHash(token, kind);
    const created = await this.database.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${user.id + kind}))`);
      const [recent] = await tx
        .select({ id: authFlows.tokenHash })
        .from(authFlows)
        .where(
          and(
            eq(authFlows.kind, kind),
            eq(authFlows.browserHash, user.id),
            sql`${authFlows.createdAt}>now()-interval '1 minute'`,
          ),
        )
        .limit(1);
      if (recent) return false;
      await tx
        .update(authFlows)
        .set({ consumedAt: new Date() })
        .where(
          and(
            eq(authFlows.kind, kind),
            eq(authFlows.browserHash, user.id),
            isNull(authFlows.consumedAt),
          ),
        );
      await tx.insert(authFlows).values({
        tokenHash: id,
        kind,
        browserHash: user.id,
        payload: { userId: user.id },
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      });
      return true;
    });
    if (!created) return { accepted: true };
    const url = new URL(
      kind === 'password_reset' ? '/reset-password' : '/verify-email',
      env.FRONTEND_URL,
    );
    url.hash = new URLSearchParams({ token }).toString();
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': id,
        },
        body: JSON.stringify({
          from: env.EMAIL_FROM,
          to: [email],
          subject:
            kind === 'password_reset' ? 'Reset your Luxora password' : 'Verify your Luxora email',
          text: `Open this link to ${kind === 'password_reset' ? 'reset your password' : 'verify your email'}: ${url.toString()}\nThis link expires in 30 minutes. If you did not request it, ignore this message.`,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error('Delivery failed');
    } catch {
      await this.database.db
        .update(authFlows)
        .set({ consumedAt: new Date() })
        .where(eq(authFlows.tokenHash, id));
      throw new ApiException('DEPENDENCY_UNAVAILABLE');
    }
    return { accepted: true };
  }
  async completeRecovery(
    token: string,
    kind: 'password_reset' | 'email_verify',
    password?: string,
  ) {
    this.requireEnabled();
    const passwordHash = password ? await hashPassword(password) : undefined;
    await this.database.transaction(async (tx) => {
      const [flow] = await tx
        .select()
        .from(authFlows)
        .where(
          and(
            eq(authFlows.tokenHash, tokenHash(token, kind)),
            eq(authFlows.kind, kind),
            isNull(authFlows.consumedAt),
            sql`${authFlows.expiresAt}>now()`,
          ),
        )
        .for('update')
        .limit(1);
      if (!flow) throw new ApiException('UNAUTHENTICATED');
      const [user] = await tx
        .select()
        .from(users)
        .where(and(eq(users.id, flow.browserHash), isNull(users.deletedAt)))
        .for('update')
        .limit(1);
      if (!user) throw new ApiException('UNAUTHENTICATED');
      await tx
        .update(authFlows)
        .set({ consumedAt: new Date() })
        .where(eq(authFlows.tokenHash, flow.tokenHash));
      if (kind === 'password_reset') {
        if (!passwordHash || !user.passwordHash) throw new ApiException('UNAUTHENTICATED');
        await tx.update(users).set({ passwordHash }).where(eq(users.id, user.id));
        await tx
          .update(refreshSessions)
          .set({ revokedAt: new Date() })
          .where(and(eq(refreshSessions.userId, user.id), isNull(refreshSessions.revokedAt)));
      } else
        await tx.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, user.id));
    });
    return { accepted: true };
  }

  private async issue(
    tx: DatabaseTransaction,
    user: UserRow,
    refreshExpiresAt?: Date,
    mfaVerifiedAt?: Date | null,
    authenticatedAt = new Date(),
  ): Promise<IssuedSession> {
    const env = this.config.values;
    const refreshToken = opaqueToken();
    const sessionId = randomUUID();
    const expiry =
      refreshExpiresAt ?? new Date(Date.now() + env.JWT_REFRESH_EXPIRES_IN_SECONDS * 1000);
    const now = Math.floor(Date.now() / 1000);
    const expires = Math.min(now + env.JWT_EXPIRES_IN_SECONDS, Math.floor(expiry.getTime() / 1000));
    await tx.insert(refreshSessions).values({
      tokenHash: tokenHash(refreshToken, 'refresh'),
      sessionId,
      mfaVerifiedAt: mfaVerifiedAt ?? null,
      authenticatedAt,
      userId: user.id,
      expiresAt: expiry,
    });
    const accessToken = await new SignJWT({ sid: sessionId })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject(user.id)
      .setIssuer('luxora-api')
      .setAudience('luxora-web')
      .setIssuedAt(now)
      .setExpirationTime(expires)
      .sign(new TextEncoder().encode(env.JWT_SECRET));
    return {
      refreshToken,
      refreshExpiresAt: expiry,
      accessToken,
      expiresAt: new Date(expires * 1000).toISOString(),
      user: this.user(
        user,
        user.role === 'admin' &&
          (!!user.mfaEnabledAt || env.ADMIN_MFA_REQUIRED === 'true') &&
          !mfaVerifiedAt,
      ),
    };
  }

  async register(input: RegisterInput): Promise<IssuedSession> {
    this.requireEnabled();
    const passwordHash = await hashPassword(input.password);
    try {
      return await this.database.transaction(async (tx) => {
        const [user] = await tx
          .insert(users)
          .values({
            id: randomUUID(),
            name: input.name,
            email: input.email,
            passwordHash,
            role: input.role,
            lastLoginAt: new Date(),
          })
          .returning();
        return this.issue(tx, user!);
      });
    } catch (error) {
      if (error && typeof error === 'object' && 'cause' in error) {
        const cause = error.cause as { code?: string } | undefined;
        if (cause?.code === '23505') {
          const [emailOwner] = await this.database.db
            .select({ id: users.id })
            .from(users)
            .where(eq(users.email, input.email))
            .limit(1);
          if (emailOwner) throw new ApiException('EMAIL_IN_USE');
          throw new ApiException('CONFLICT');
        }
      }
      throw error;
    }
  }

  async login(input: LoginInput): Promise<IssuedSession> {
    this.requireEnabled();
    const [candidate] = await this.database.db
      .select()
      .from(users)
      .where(eq(users.email, input.email))
      .limit(1);
    const valid = await verifyPassword(input.password, candidate?.passwordHash ?? null);
    if (!valid || !candidate || candidate.deletedAt) throw new ApiException('INVALID_CREDENTIALS');
    return this.database.transaction(async (tx) => {
      const [user] = await tx.select().from(users).where(eq(users.id, candidate.id)).for('update');
      if (!user || user.deletedAt || user.passwordHash !== candidate.passwordHash)
        throw new ApiException('INVALID_CREDENTIALS');
      await tx.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
      return this.issue(tx, user);
    });
  }

  async refresh(raw: string | undefined): Promise<IssuedSession> {
    this.requireEnabled();
    if (!raw) throw new ApiException('UNAUTHENTICATED');
    const hash = tokenHash(raw, 'refresh');
    const [candidate] = await this.database.db
      .select()
      .from(refreshSessions)
      .where(eq(refreshSessions.tokenHash, hash));
    if (!candidate) throw new ApiException('UNAUTHENTICATED');
    const session = await this.database.transaction(async (tx) => {
      const [user] = await tx
        .select()
        .from(users)
        .where(eq(users.id, candidate.userId))
        .for('update');
      const [current] = await tx
        .select()
        .from(refreshSessions)
        .where(eq(refreshSessions.tokenHash, hash))
        .for('update');
      if (!current || !user || user.deletedAt) return null;
      if (current.revokedAt) {
        // Commit reuse revocation before returning 401; throwing here would roll it back.
        await tx
          .update(refreshSessions)
          .set({ revokedAt: new Date() })
          .where(and(eq(refreshSessions.userId, user.id), isNull(refreshSessions.revokedAt)));
        return null;
      }
      if (current.expiresAt.getTime() <= Date.now()) return null;
      await tx
        .update(refreshSessions)
        .set({ revokedAt: new Date() })
        .where(eq(refreshSessions.tokenHash, hash));
      return this.issue(
        tx,
        user,
        current.expiresAt,
        current.mfaVerifiedAt,
        current.authenticatedAt,
      );
    });
    if (!session) throw new ApiException('UNAUTHENTICATED');
    return session;
  }

  async logout(raw: string | undefined): Promise<void> {
    this.requireEnabled();
    if (!raw) throw new ApiException('UNAUTHENTICATED');
    const hash = tokenHash(raw, 'refresh');
    const [session] = await this.database.db
      .select()
      .from(refreshSessions)
      .where(eq(refreshSessions.tokenHash, hash));
    if (!session) throw new ApiException('UNAUTHENTICATED');
    await this.database.transaction(async (tx) => {
      await tx.select().from(users).where(eq(users.id, session.userId)).for('update');
      const [current] = await tx
        .select()
        .from(refreshSessions)
        .where(eq(refreshSessions.tokenHash, hash))
        .for('update');
      // A reused old token revokes replacements; ordinary logout revokes this session only.
      await tx
        .update(refreshSessions)
        .set({ revokedAt: new Date() })
        .where(
          current?.revokedAt
            ? eq(refreshSessions.userId, session.userId)
            : eq(refreshSessions.tokenHash, hash),
        );
    });
  }

  async verify(token: string): Promise<Principal | null> {
    if (!this.config.values.AUTH_ENABLED) return null;
    let claims: z.infer<typeof accessClaims>;
    try {
      const result = await jwtVerify(
        token,
        new TextEncoder().encode(this.config.values.JWT_SECRET),
        {
          algorithms: ['HS256'],
          issuer: 'luxora-api',
          audience: 'luxora-web',
          typ: 'JWT',
          maxTokenAge: this.config.values.JWT_EXPIRES_IN_SECONDS,
        },
      );
      claims = accessClaims.parse(result.payload);
    } catch {
      return null;
    }
    const [row] = await this.database.db
      .select({ session: refreshSessions, user: users })
      .from(refreshSessions)
      .innerJoin(users, eq(refreshSessions.userId, users.id))
      .where(and(eq(refreshSessions.sessionId, claims.sid), eq(users.id, claims.sub)))
      .limit(1);
    if (
      !row ||
      row.user.deletedAt ||
      row.session.revokedAt ||
      row.session.expiresAt.getTime() <= Date.now()
    )
      return null;
    const role = AccountRoleSchema.safeParse(row.user.role);
    return role.success
      ? {
          id: row.user.id,
          role: role.data,
          ...(role.data === 'admin'
            ? {
                sessionId: row.session.sessionId,
                mfaPending:
                  (!!row.user.mfaEnabledAt || this.config.values.ADMIN_MFA_REQUIRED === 'true') &&
                  !row.session.mfaVerifiedAt,
              }
            : {}),
        }
      : null;
  }

  async mfaStatus(userId: string, sessionId: string) {
    const [row] = await this.database.db
      .select({
        enabledAt: users.mfaEnabledAt,
        verifiedAt: refreshSessions.mfaVerifiedAt,
        createdAt: refreshSessions.authenticatedAt,
      })
      .from(users)
      .innerJoin(refreshSessions, eq(refreshSessions.userId, users.id))
      .where(
        and(
          eq(users.id, userId),
          eq(refreshSessions.sessionId, sessionId),
          isNull(refreshSessions.revokedAt),
        ),
      )
      .limit(1);
    if (!row) throw new ApiException('UNAUTHENTICATED');
    return {
      enabled: !!row.enabledAt,
      verified: !!row.verifiedAt,
      configured: !!this.config.values.MFA_ENCRYPTION_KEY,
      enrollmentAllowed: Date.now() - row.createdAt.getTime() < 5 * 60 * 1000,
      required: this.config.values.ADMIN_MFA_REQUIRED === 'true' || !!row.enabledAt,
    };
  }
  async beginMfa(userId: string, sessionId: string) {
    const status = await this.mfaStatus(userId, sessionId);
    const key = this.config.values.MFA_ENCRYPTION_KEY;
    if (!key) throw new ApiException('DEPENDENCY_UNAVAILABLE');
    if (status.enabled || !status.enrollmentAllowed) throw new ApiException('FORBIDDEN');
    const secret = newMfaSecret();
    await this.database.db
      .insert(authFlows)
      .values({
        tokenHash: tokenHash(sessionId, 'mfa_enrollment'),
        kind: 'mfa_enrollment',
        browserHash: userId,
        payload: { encryptedSecret: encryptMfa(secret, key, userId) },
        expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      })
      .onConflictDoUpdate({
        target: authFlows.tokenHash,
        set: {
          payload: { encryptedSecret: encryptMfa(secret, key, userId) },
          expiresAt: new Date(Date.now() + 5 * 60 * 1000),
          consumedAt: null,
        },
      });
    return {
      secret,
      uri: `otpauth://totp/Luxora:${encodeURIComponent(userId)}?secret=${secret}&issuer=Luxora&algorithm=SHA1&digits=6&period=30`,
    };
  }
  async verifyMfa(userId: string, sessionId: string, code: string, enroll = false) {
    const key = this.config.values.MFA_ENCRYPTION_KEY;
    if (!key) throw new ApiException('DEPENDENCY_UNAVAILABLE');
    const allowed = await this.database.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'mfa-attempt:' + userId}))`);
      const id = tokenHash(userId, 'mfa_attempt');
      const [row] = await tx
        .select()
        .from(authFlows)
        .where(eq(authFlows.tokenHash, id))
        .for('update')
        .limit(1);
      const count =
        row && row.expiresAt.getTime() > Date.now()
          ? z.object({ count: z.number().int() }).parse(row.payload).count
          : 0;
      if (count >= 5) return false;
      await tx
        .insert(authFlows)
        .values({
          tokenHash: id,
          kind: 'mfa_attempt',
          browserHash: userId,
          payload: { count: count + 1 },
          expiresAt: new Date(Date.now() + 60000),
        })
        .onConflictDoUpdate({
          target: authFlows.tokenHash,
          set: {
            payload: { count: count + 1 },
            expiresAt: count === 0 ? new Date(Date.now() + 60000) : row!.expiresAt,
          },
        });
      return true;
    });
    if (!allowed) throw new ApiException('RATE_LIMITED');
    await this.database.transaction(async (tx) => {
      const [user] = await tx
        .select()
        .from(users)
        .where(and(eq(users.id, userId), eq(users.role, 'admin'), isNull(users.deletedAt)))
        .for('update')
        .limit(1);
      if (!user) throw new ApiException('UNAUTHENTICATED');
      const [session] = await tx
        .select()
        .from(refreshSessions)
        .where(
          and(
            eq(refreshSessions.userId, userId),
            eq(refreshSessions.sessionId, sessionId),
            isNull(refreshSessions.revokedAt),
            sql`${refreshSessions.expiresAt}>now()`,
          ),
        )
        .for('update')
        .limit(1);
      if (!session) throw new ApiException('UNAUTHENTICATED');
      let encrypted = user.mfaSecretEncrypted;
      if (enroll) {
        if (user.mfaEnabledAt || Date.now() - session.authenticatedAt.getTime() >= 5 * 60 * 1000)
          throw new ApiException('FORBIDDEN');
        const [flow] = await tx
          .select()
          .from(authFlows)
          .where(
            and(
              eq(authFlows.tokenHash, tokenHash(sessionId, 'mfa_enrollment')),
              eq(authFlows.browserHash, userId),
              eq(authFlows.kind, 'mfa_enrollment'),
              isNull(authFlows.consumedAt),
              sql`${authFlows.expiresAt}>now()`,
            ),
          )
          .for('update')
          .limit(1);
        if (!flow) throw new ApiException('UNAUTHENTICATED');
        encrypted = z.object({ encryptedSecret: z.string() }).parse(flow.payload).encryptedSecret;
        await tx
          .update(authFlows)
          .set({ consumedAt: new Date() })
          .where(eq(authFlows.tokenHash, flow.tokenHash));
      }
      if (!encrypted) throw new ApiException('UNAUTHENTICATED');
      let step: number | null;
      try {
        step = verifyTotp(decryptMfa(encrypted, key, userId), code, user.mfaLastStep);
      } catch {
        throw new ApiException('DEPENDENCY_UNAVAILABLE');
      }
      if (step === null) throw new ApiException('MFA_INVALID');
      await tx
        .update(users)
        .set({
          mfaSecretEncrypted: encrypted,
          mfaEnabledAt: user.mfaEnabledAt ?? new Date(),
          mfaLastStep: step,
        })
        .where(eq(users.id, userId));
      await tx
        .update(refreshSessions)
        .set({ mfaVerifiedAt: new Date() })
        .where(eq(refreshSessions.sessionId, sessionId));
      if (enroll)
        await tx
          .update(refreshSessions)
          .set({ revokedAt: new Date() })
          .where(
            and(
              eq(refreshSessions.userId, userId),
              sql`${refreshSessions.sessionId}<>${sessionId}`,
              isNull(refreshSessions.revokedAt),
            ),
          );
    });
    return { verified: true };
  }

  async getUser(id: string): Promise<AuthUser> {
    const [row] = await this.database.db
      .select()
      .from(users)
      .where(and(eq(users.id, id), isNull(users.deletedAt)));
    if (!row) throw new ApiException('UNAUTHENTICATED');
    return this.user(row);
  }

  async oauthUser(
    identity: { provider: string; subject: string; email: string; name: string },
    role?: SignupRole,
  ): Promise<string> {
    this.requireEnabled();
    return this.database.transaction(async (tx) => {
      // Serialize provider identity/email provisioning, including first-login races.
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${identity.email}, 0))`);
      const [linked] = await tx
        .select()
        .from(oauthIdentities)
        .where(
          and(
            eq(oauthIdentities.provider, identity.provider),
            eq(oauthIdentities.subject, identity.subject),
          ),
        );
      let [user] = await tx
        .select()
        .from(users)
        .where(linked ? eq(users.id, linked.userId) : eq(users.email, identity.email))
        .for('update');
      if (user?.deletedAt) throw new ApiException('OAUTH_FAILED');
      if (!user) {
        if (!role) throw new ApiException('OAUTH_FAILED');
        const name = identity.name.trim().slice(0, 190);
        const [duplicate] = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.name, name));
        [user] = await tx
          .insert(users)
          .values({
            id: randomUUID(),
            name: duplicate ? `${name} ${randomUUID().slice(0, 8)}` : name,
            email: identity.email,
            role,
            lastLoginAt: new Date(),
          })
          .returning();
      } else await tx.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
      if (!linked)
        await tx
          .insert(oauthIdentities)
          .values({ provider: identity.provider, subject: identity.subject, userId: user!.id });
      return user!.id;
    });
  }

  async exchange(code: string, browserHash: string): Promise<IssuedSession> {
    this.requireEnabled();
    const session = await this.database.transaction(async (tx) => {
      const [flow] = await tx
        .select()
        .from(authFlows)
        .where(eq(authFlows.tokenHash, tokenHash(code, 'flow')))
        .for('update');
      if (
        !flow ||
        flow.kind !== 'exchange' ||
        flow.browserHash !== browserHash ||
        flow.consumedAt ||
        flow.expiresAt.getTime() <= Date.now()
      )
        return null;
      const payload = z.strictObject({ userId: z.uuid() }).parse(flow.payload);
      const [user] = await tx
        .select()
        .from(users)
        .where(eq(users.id, payload.userId))
        .for('update');
      if (!user || user.deletedAt) return null;
      await tx
        .update(authFlows)
        .set({ consumedAt: new Date() })
        .where(eq(authFlows.tokenHash, flow.tokenHash));
      return this.issue(tx, user);
    });
    if (!session) throw new ApiException('OAUTH_FAILED');
    return session;
  }
}
