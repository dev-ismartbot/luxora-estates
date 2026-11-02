import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { ServerResponse } from 'node:http';
import {
  AuthUserSchema,
  CsrfSchema,
  LoginSchema,
  OAuthCallbackSchema,
  OAuthExchangeSchema,
  OAuthStartSchema,
  RegisterSchema,
  SessionSchema,
  z,
  type LoginInput,
  type RegisterInput,
} from '@luxora/contracts';
import { ApiConfig } from '../config/config.module.js';
import { ApiException } from '../http/api-exception.js';
import type { ApiRequest } from '../http/request.js';
import { ManualResponse, Serialize } from '../http/response.interceptor.js';
import { ZodValidationPipe } from '../http/validation.pipe.js';
import { Public, Roles, AllowPendingMfa } from '../security/authorization.js';
import { AuthRateGuard } from './auth-rate.guard.js';
import { AuthService, type IssuedSession } from './auth.service.js';
import { AuthCookies } from './cookies.js';
import { opaqueToken, tokenHash } from './crypto.js';
import { OAuthService } from './oauth.service.js';
import type { OAuthProvider } from './oauth-client.js';

@Controller('auth')
@Public()
@UseGuards(AuthRateGuard)
export class AuthController {
  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(AuthCookies) private readonly cookies: AuthCookies,
    @Inject(OAuthService) private readonly oauth: OAuthService,
    @Inject(ApiConfig) private readonly config: ApiConfig,
  ) {}
  private session(response: ServerResponse, session: IssuedSession) {
    this.cookies.set(response, 'refresh', session.refreshToken, session.refreshExpiresAt);
    return { accessToken: session.accessToken, expiresAt: session.expiresAt, user: session.user };
  }
  @Get('csrf')
  @Serialize(CsrfSchema)
  csrf(@Req() request: ApiRequest, @Res({ passthrough: true }) response: ServerResponse) {
    this.auth.requireEnabled();
    const csrfToken = this.cookies.read(request, 'csrf') ?? opaqueToken();
    this.cookies.set(
      response,
      'csrf',
      csrfToken,
      new Date(Date.now() + this.config.values.JWT_REFRESH_EXPIRES_IN_SECONDS * 1000),
    );
    return { csrfToken };
  }
  @Get('mfa/status')
  @Roles('admin')
  @AllowPendingMfa()
  @Serialize(
    z.object({
      enabled: z.boolean(),
      verified: z.boolean(),
      configured: z.boolean(),
      enrollmentAllowed: z.boolean(),
      required: z.boolean(),
    }),
  )
  mfaStatus(@Req() request: ApiRequest) {
    return this.auth.mfaStatus(request.principal!.id, request.principal!.sessionId!);
  }
  @Post('mfa/enroll')
  @Roles('admin')
  @AllowPendingMfa()
  @Serialize(z.object({ secret: z.string(), uri: z.string() }))
  beginMfa(@Req() request: ApiRequest) {
    return this.auth.beginMfa(request.principal!.id, request.principal!.sessionId!);
  }
  @Post('mfa/verify')
  @Roles('admin')
  @AllowPendingMfa()
  @HttpCode(200)
  @Serialize(z.object({ verified: z.boolean() }))
  verifyMfa(
    @Req() request: ApiRequest,
    @Body(
      new ZodValidationPipe(
        z.strictObject({ code: z.string().regex(/^\d{6}$/), enroll: z.boolean().default(false) }),
      ),
    )
    input: { code: string; enroll: boolean },
  ) {
    return this.auth.verifyMfa(
      request.principal!.id,
      request.principal!.sessionId!,
      input.code,
      input.enroll,
    );
  }
  @Post('password/forgot')
  @HttpCode(200)
  @Serialize(z.strictObject({ accepted: z.boolean() }))
  forgot(
    @Req() request: ApiRequest,
    @Body(new ZodValidationPipe(z.strictObject({ email: LoginSchema.shape.email })))
    input: { email: string },
  ) {
    this.cookies.verifyCsrf(request);
    return this.auth.requestRecovery(input.email, 'password_reset');
  }
  @Post('email/request')
  @HttpCode(200)
  @Serialize(z.strictObject({ accepted: z.boolean() }))
  requestEmail(
    @Req() request: ApiRequest,
    @Body(new ZodValidationPipe(z.strictObject({ email: LoginSchema.shape.email })))
    input: { email: string },
  ) {
    this.cookies.verifyCsrf(request);
    return this.auth.requestRecovery(input.email, 'email_verify');
  }
  @Post('password/reset')
  @HttpCode(200)
  @Serialize(z.strictObject({ accepted: z.boolean() }))
  reset(
    @Req() request: ApiRequest,
    @Body(
      new ZodValidationPipe(
        z.strictObject({
          token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
          password: RegisterSchema.shape.password,
        }),
      ),
    )
    input: { token: string; password: string },
  ) {
    this.cookies.verifyCsrf(request);
    return this.auth.completeRecovery(input.token, 'password_reset', input.password);
  }
  @Post('email/verify')
  @HttpCode(200)
  @Serialize(z.strictObject({ accepted: z.boolean() }))
  verifyEmail(
    @Req() request: ApiRequest,
    @Body(new ZodValidationPipe(z.strictObject({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) })))
    input: { token: string },
  ) {
    this.cookies.verifyCsrf(request);
    return this.auth.completeRecovery(input.token, 'email_verify');
  }
  @Post('register')
  @Serialize(SessionSchema)
  async register(
    @Body(new ZodValidationPipe(RegisterSchema)) input: RegisterInput,
    @Req() request: ApiRequest,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    this.cookies.verifyCsrf(request);
    return this.session(response, await this.auth.register(input));
  }
  @Post('login')
  @HttpCode(200)
  @Serialize(SessionSchema)
  async login(
    @Body(new ZodValidationPipe(LoginSchema)) input: LoginInput,
    @Req() request: ApiRequest,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    this.cookies.verifyCsrf(request);
    return this.session(response, await this.auth.login(input));
  }
  @Post('refresh-token')
  @HttpCode(200)
  @Serialize(SessionSchema)
  async refresh(
    @Req() request: ApiRequest,
    @Res({ passthrough: true }) response: ServerResponse,
    @Body(new ZodValidationPipe(z.strictObject({}))) _input: object,
  ) {
    this.cookies.verifyCsrf(request);
    try {
      return this.session(response, await this.auth.refresh(this.cookies.read(request, 'refresh')));
    } catch (error) {
      if (error instanceof ApiException && error.getStatus() === 401)
        this.cookies.clear(response, 'refresh');
      throw error;
    }
  }
  @Post('logout')
  @HttpCode(204)
  async logout(
    @Req() request: ApiRequest,
    @Res({ passthrough: true }) response: ServerResponse,
    @Body(new ZodValidationPipe(z.strictObject({}))) _input: object,
  ) {
    this.cookies.verifyCsrf(request);
    try {
      await this.auth.logout(this.cookies.read(request, 'refresh'));
    } catch (error) {
      if (!(error instanceof ApiException) || error.getStatus() !== 401) throw error;
    }
    for (const kind of ['refresh', 'csrf', 'browser'] as const) this.cookies.clear(response, kind);
  }
  @Get('providers')
  @Serialize(z.strictObject({ google: z.boolean() }))
  providers() {
    const env = this.config.values;
    return { google: env.AUTH_ENABLED && Boolean(env.GOOGLE_CLIENT_ID) };
  }
  @Get('session')
  @Roles('individual', 'builder', 'admin')
  @Serialize(AuthUserSchema)
  sessionUser(@Req() request: ApiRequest) {
    return this.auth.getUser(request.principal!.id);
  }
  private async start(
    provider: OAuthProvider,
    request: ApiRequest,
    response: ServerResponse,
    query: z.infer<typeof OAuthStartSchema>,
  ) {
    const browser = this.cookies.read(request, 'browser') ?? opaqueToken();
    const url = await this.oauth.start(provider, browser, query.role);
    this.cookies.set(response, 'browser', browser, new Date(Date.now() + 600_000));
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.writeHead(302, { Location: url });
    response.end();
  }
  private async callback(
    provider: OAuthProvider,
    request: ApiRequest,
    response: ServerResponse,
    query: unknown,
  ) {
    const destination = new URL('/auth/callback', this.config.values.FRONTEND_URL);
    try {
      const input = OAuthCallbackSchema.parse(query);
      const code = await this.oauth.callback(
        provider,
        this.cookies.read(request, 'browser'),
        input.state,
        input.code,
        input.error,
      );
      destination.hash = new URLSearchParams({ code }).toString();
    } catch {
      const callback = OAuthCallbackSchema.safeParse(query);
      destination.hash =
        callback.success && callback.data.error === 'access_denied'
          ? 'error=oauth_cancelled'
          : 'error=oauth_failed';
    }
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.writeHead(302, { Location: destination.toString() });
    response.end();
  }
  @Get('google')
  @ManualResponse()
  google(
    @Req() request: ApiRequest,
    @Res() response: ServerResponse,
    @Query(new ZodValidationPipe(OAuthStartSchema)) query: z.infer<typeof OAuthStartSchema>,
  ) {
    return this.start('google', request, response, query);
  }
  @Get('google/callback')
  @ManualResponse()
  googleCallback(
    @Req() request: ApiRequest,
    @Res() response: ServerResponse,
    @Query() query: unknown,
  ) {
    return this.callback('google', request, response, query);
  }
  @Get('linkedin')
  @ManualResponse()
  linkedin(
    @Req() request: ApiRequest,
    @Res() response: ServerResponse,
    @Query(new ZodValidationPipe(OAuthStartSchema)) query: z.infer<typeof OAuthStartSchema>,
  ) {
    return this.start('linkedin', request, response, query);
  }
  @Get('linkedin/callback')
  @ManualResponse()
  linkedinCallback(
    @Req() request: ApiRequest,
    @Res() response: ServerResponse,
    @Query() query: unknown,
  ) {
    return this.callback('linkedin', request, response, query);
  }
  @Post('oauth/exchange')
  @HttpCode(200)
  @Serialize(SessionSchema)
  async exchange(
    @Req() request: ApiRequest,
    @Res({ passthrough: true }) response: ServerResponse,
    @Body(new ZodValidationPipe(OAuthExchangeSchema)) input: z.infer<typeof OAuthExchangeSchema>,
  ) {
    this.cookies.verifyCsrf(request);
    const browser = this.cookies.read(request, 'browser');
    if (!browser) throw new ApiException('OAUTH_FAILED');
    const result = this.session(
      response,
      await this.auth.exchange(input.code, tokenHash(browser, 'browser')),
    );
    this.cookies.clear(response, 'browser');
    return result;
  }
}
