import { Inject, Injectable } from '@nestjs/common';
import type { ServerResponse } from 'node:http';
import { ApiConfig } from '../config/config.module.js';
import { ApiException } from '../http/api-exception.js';
import type { ApiRequest } from '../http/request.js';
import { safeEqual } from './crypto.js';

@Injectable()
export class AuthCookies {
  constructor(@Inject(ApiConfig) private readonly config: ApiConfig) {}
  name(kind: 'refresh' | 'csrf' | 'browser') {
    return `${this.config.values.APP_ENV === 'local' ? '' : '__Host-'}luxora_${kind}`;
  }
  read(request: ApiRequest, kind: 'refresh' | 'csrf' | 'browser'): string | undefined {
    const matches = (request.headers.cookie ?? '')
      .split(';')
      .map((part) => part.trim().split('='))
      .filter(([name]) => name === this.name(kind));
    if (matches.length !== 1) return undefined;
    const value = matches[0]?.[1];
    return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : undefined;
  }
  set(
    response: ServerResponse,
    kind: 'refresh' | 'csrf' | 'browser',
    value: string,
    expires: Date,
  ): void {
    const env = this.config.values;
    const maxAge = Math.max(0, Math.floor((expires.getTime() - Date.now()) / 1000));
    const cookie = `${this.name(kind)}=${value}; Path=/; HttpOnly; SameSite=${env.AUTH_COOKIE_SAME_SITE === 'none' ? 'None' : 'Lax'}; Max-Age=${maxAge}; Expires=${expires.toUTCString()}${env.APP_ENV === 'local' ? '' : '; Secure'}`;
    const previous = response.getHeader('Set-Cookie');
    response.setHeader('Set-Cookie', [
      ...(Array.isArray(previous) ? previous : previous ? [String(previous)] : []),
      cookie,
    ]);
  }
  clear(response: ServerResponse, kind: 'refresh' | 'csrf' | 'browser'): void {
    this.set(response, kind, '', new Date(0));
  }
  verifyCsrf(request: ApiRequest): void {
    const token = this.read(request, 'csrf');
    const header = request.headers['x-csrf-token'];
    if (
      request.headers.origin !== this.config.values.FRONTEND_URL ||
      !token ||
      typeof header !== 'string' ||
      !safeEqual(token, header)
    )
      throw new ApiException('CSRF_FAILED');
  }
}
