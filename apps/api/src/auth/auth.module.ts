import { Module } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { AuthCookies } from './cookies.js';
import { AuthRateGuard } from './auth-rate.guard.js';
import { OAuthClient, ProviderOAuthClient } from './oauth-client.js';
import { OAuthService } from './oauth.service.js';

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthCookies,
    AuthRateGuard,
    OAuthService,
    { provide: OAuthClient, useClass: ProviderOAuthClient },
  ],
  exports: [AuthService],
})
export class AuthModule {}
