import { createHash } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey, type CryptoKey } from 'jose';
import { EmailSchema, z } from '@luxora/contracts';
import { ApiConfig } from '../config/config.module.js';
import { ApiException } from '../http/api-exception.js';

export type OAuthProvider = 'google' | 'linkedin';
export type OAuthIdentity = {
  provider: OAuthProvider;
  subject: string;
  email: string;
  name: string;
};
export type ProviderSettings = { clientId: string; clientSecret: string; callback: string };
export const providerEndpoints = {
  google: {
    authorization: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    jwks: 'https://www.googleapis.com/oauth2/v3/certs',
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    userinfo: 'https://openidconnect.googleapis.com/v1/userinfo',
  },
  linkedin: {
    authorization: 'https://www.linkedin.com/oauth/v2/authorization',
    token: 'https://www.linkedin.com/oauth/v2/accessToken',
    jwks: 'https://www.linkedin.com/oauth/openid/jwks',
    issuer: ['https://www.linkedin.com'],
    userinfo: 'https://api.linkedin.com/v2/userinfo',
  },
} as const;

export async function verifyIdentityToken(
  token: string,
  key: JWTVerifyGetKey | CryptoKey,
  provider: OAuthProvider,
  clientId: string,
  nonce: string,
) {
  const result = await jwtVerify(token, key as JWTVerifyGetKey, {
    algorithms: ['RS256'],
    issuer: [...providerEndpoints[provider].issuer],
    audience: clientId,
    requiredClaims: ['exp', 'iat', 'sub', 'nonce'],
    maxTokenAge: '10m',
  });
  if (
    result.payload.nonce !== nonce ||
    (result.payload.azp !== undefined && result.payload.azp !== clientId)
  )
    throw new ApiException('OAUTH_FAILED');
  return result.payload;
}

export abstract class OAuthClient {
  abstract settings(provider: OAuthProvider): ProviderSettings;
  abstract exchange(
    provider: OAuthProvider,
    code: string,
    verifier: string,
    nonce: string,
  ): Promise<OAuthIdentity>;
  authorizationUrl(
    provider: OAuthProvider,
    state: string,
    verifier: string,
    nonce: string,
  ): string {
    const settings = this.settings(provider);
    const url = new URL(providerEndpoints[provider].authorization);
    url.search = new URLSearchParams({
      response_type: 'code',
      client_id: settings.clientId,
      redirect_uri: settings.callback,
      scope: 'openid profile email',
      state,
      nonce,
      ...(provider === 'google'
        ? {
            code_challenge: createHash('sha256').update(verifier).digest('base64url'),
            code_challenge_method: 'S256',
          }
        : {}),
    }).toString();
    return url.toString();
  }
}

@Injectable()
export class ProviderOAuthClient extends OAuthClient {
  private readonly logger = new Logger(ProviderOAuthClient.name);
  private readonly keys = new Map<OAuthProvider, JWTVerifyGetKey>();
  constructor(@Inject(ApiConfig) private readonly config: ApiConfig) {
    super();
  }
  settings(provider: OAuthProvider): ProviderSettings {
    const prefix = provider === 'google' ? 'GOOGLE' : 'LINKEDIN';
    const env = this.config.values;
    const clientId = env[`${prefix}_CLIENT_ID`];
    const clientSecret = env[`${prefix}_CLIENT_SECRET`];
    const callback = env[`${prefix}_CALLBACK_URL`];
    if (!clientId || !clientSecret || !callback) throw new ApiException('DEPENDENCY_UNAVAILABLE');
    return { clientId, clientSecret, callback };
  }
  async exchange(
    provider: OAuthProvider,
    code: string,
    verifier: string,
    nonce: string,
  ): Promise<OAuthIdentity> {
    let stage = 'settings';
    let status: number | undefined;
    try {
      const settings = this.settings(provider);
      stage = 'token_exchange';
      const response = await fetch(providerEndpoints[provider].token, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          client_id: settings.clientId,
          client_secret: settings.clientSecret,
          redirect_uri: settings.callback,
          ...(provider === 'google' ? { code_verifier: verifier } : {}),
        }),
        signal: AbortSignal.timeout(10_000),
        redirect: 'error',
      });
      status = response.status;
      if (!response.ok) throw new ApiException('OAUTH_FAILED');
      stage = 'token_response';
      const tokens = z
        .object({ id_token: z.string(), access_token: z.string() })
        .parse(await response.json());
      let key = this.keys.get(provider);
      if (!key) {
        key = createRemoteJWKSet(new URL(providerEndpoints[provider].jwks), {
          timeoutDuration: 5000,
        });
        this.keys.set(provider, key);
      }
      stage = 'identity_token_verification';
      const claims = await verifyIdentityToken(
        tokens.id_token,
        key,
        provider,
        settings.clientId,
        nonce,
      );
      stage = 'userinfo_request';
      const infoResponse = await fetch(providerEndpoints[provider].userinfo, {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
        signal: AbortSignal.timeout(10_000),
        redirect: 'error',
      });
      status = infoResponse.status;
      if (!infoResponse.ok) throw new ApiException('OAUTH_FAILED');
      stage = 'userinfo_validation';
      const info = z
        .object({
          sub: z.string().min(1),
          email: EmailSchema,
          email_verified: z.literal(true),
          name: z.string().trim().min(2).max(200),
        })
        .parse(await infoResponse.json());
      if (info.sub !== claims.sub) throw new ApiException('OAUTH_FAILED');
      return { provider, subject: info.sub, email: info.email, name: info.name };
    } catch {
      this.logger.warn(
        `OAuth provider verification failed: provider=${provider} stage=${stage}${status === undefined ? '' : ` status=${status}`}`,
      );
      throw new ApiException('OAUTH_FAILED');
    }
  }
}
