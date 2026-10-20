import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { z, SignupRoleSchema, type SignupRole } from '@luxora/contracts';
import { DatabaseService } from '../db/database.service.js';
import { authFlows } from '../db/schema.js';
import { ApiException } from '../http/api-exception.js';
import { AuthService } from './auth.service.js';
import { opaqueToken, tokenHash } from './crypto.js';
import { OAuthClient, type OAuthProvider } from './oauth-client.js';

const statePayload = z.strictObject({
  provider: z.enum(['google', 'linkedin']),
  verifier: z.string(),
  nonce: z.string(),
  role: SignupRoleSchema.optional(),
});

@Injectable()
export class OAuthService {
  private readonly logger = new Logger(OAuthService.name);
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(OAuthClient) private readonly client: OAuthClient,
  ) {}
  async start(provider: OAuthProvider, browser: string, role?: SignupRole): Promise<string> {
    this.auth.requireEnabled();
    this.client.settings(provider);
    const state = opaqueToken();
    const verifier = opaqueToken();
    const nonce = opaqueToken();
    await this.database.db.insert(authFlows).values({
      tokenHash: tokenHash(state, 'flow'),
      kind: 'state',
      browserHash: tokenHash(browser, 'browser'),
      payload: { provider, verifier, nonce, ...(role ? { role } : {}) },
      expiresAt: new Date(Date.now() + 600_000),
    });
    return this.client.authorizationUrl(provider, state, verifier, nonce);
  }
  async callback(
    provider: OAuthProvider,
    browser: string | undefined,
    state: string,
    code?: string,
    error?: string,
  ): Promise<string> {
    this.auth.requireEnabled();
    if (!browser) throw new ApiException('OAUTH_FAILED');
    const payload = await this.database.transaction(async (tx) => {
      const [flow] = await tx
        .select()
        .from(authFlows)
        .where(eq(authFlows.tokenHash, tokenHash(state, 'flow')))
        .for('update');
      if (
        !flow ||
        flow.kind !== 'state' ||
        flow.browserHash !== tokenHash(browser, 'browser') ||
        flow.consumedAt ||
        flow.expiresAt.getTime() <= Date.now()
      )
        return null;
      await tx
        .update(authFlows)
        .set({ consumedAt: new Date() })
        .where(eq(authFlows.tokenHash, flow.tokenHash));
      return statePayload.parse(flow.payload);
    });
    if (!payload || payload.provider !== provider || error || !code)
      throw new ApiException('OAUTH_FAILED');
    const identity = await this.client.exchange(provider, code, payload.verifier, payload.nonce);
    let userId: string;
    try {
      userId = await this.auth.oauthUser(identity, payload.role);
    } catch {
      this.logger.warn(`OAuth account matching failed: provider=${provider}`);
      throw new ApiException('OAUTH_FAILED');
    }
    const exchange = opaqueToken();
    await this.database.db.insert(authFlows).values({
      tokenHash: tokenHash(exchange, 'flow'),
      kind: 'exchange',
      browserHash: tokenHash(browser, 'browser'),
      payload: { userId },
      expiresAt: new Date(Date.now() + 60_000),
    });
    return exchange;
  }
}
