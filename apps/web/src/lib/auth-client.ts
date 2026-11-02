import { CsrfSchema, SessionSchema, type AuthSession } from '@luxora/contracts';

export class AuthRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fields?: Record<string, string[]>,
  ) {
    super(message);
  }
}
export function createAuthClient(options: {
  baseUrl: string;
  authBaseUrl?: string;
  fetcher?: typeof fetch;
  onUnauthorized?: () => void;
  onOwnerChange?: () => void;
  onSignIn?: (session: AuthSession) => void;
  withSessionLock?: <T>(work: () => Promise<T>) => Promise<T>;
}) {
  const fetcher = options.fetcher ?? fetch;
  let session: AuthSession | null = null;
  let pendingRefresh: Promise<AuthSession> | null = null;
  let pendingCsrf: Promise<string> | null = null;
  let generation = 0;
  let refreshRejected = false;
  let unauthorizedNotified = false;
  const listeners = new Set<() => void>();
  const locked = options.withSessionLock ?? (<T>(work: () => Promise<T>) => work());
  function publish(next: AuthSession | null) {
    if (session?.user.id !== next?.user.id) options.onOwnerChange?.();
    session = next;
    if (next) {
      refreshRejected = false;
      unauthorizedNotified = false;
    }
    listeners.forEach((listener) => listener());
  }
  async function decode(response: Response): Promise<unknown> {
    const body = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new AuthRequestError(
        body.error?.message ?? 'The service is unavailable. Please try again.',
        response.status,
        body.error?.fields,
      );
    return body.data;
  }
  async function csrf(): Promise<string> {
    if (!pendingCsrf)
      pendingCsrf = fetcher(`${options.authBaseUrl ?? `${options.baseUrl}/auth`}/csrf`, {
        credentials: 'include',
        cache: 'no-store',
      })
        .then(decode)
        .then((data) => CsrfSchema.parse(data).csrfToken)
        .finally(() => {
          pendingCsrf = null;
        });
    return pendingCsrf;
  }
  async function post(path: string, body: unknown): Promise<Response> {
    const token = await csrf();
    return fetcher(`${options.authBaseUrl ?? `${options.baseUrl}/auth`}/${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
  }
  async function accept(
    response: Response,
    expectedGeneration: number,
    signedIn = false,
  ): Promise<AuthSession> {
    const next = SessionSchema.parse(await decode(response));
    if (generation !== expectedGeneration)
      throw new AuthRequestError('The session changed. Please try again.', 401);
    if (signedIn) options.onSignIn?.(next);
    publish(next);
    return next;
  }
  function refresh(): Promise<AuthSession> {
    if (refreshRejected) return Promise.reject(new AuthRequestError('Please sign in again.', 401));
    if (!pendingRefresh) {
      const current = generation;
      pendingRefresh = locked(async () => accept(await post('refresh-token', {}), current))
        .catch((error: unknown) => {
          if (generation === current && error instanceof AuthRequestError && error.status === 401) {
            refreshRejected = true;
            publish(null);
          }
          throw error;
        })
        .finally(() => {
          pendingRefresh = null;
        });
    }
    return pendingRefresh;
  }
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => session,
    updateName(name: string) {
      if (!session) return;
      session = { ...session, user: { ...session.user, name } };
      listeners.forEach((listener) => listener());
    },
    async restore() {
      try {
        return await refresh();
      } catch (error) {
        if (error instanceof AuthRequestError && error.status === 401) return null;
        throw error;
      }
    },
    refresh,
    async signIn(path: 'login' | 'register', body: unknown) {
      if (pendingRefresh) await pendingRefresh.catch(() => undefined);
      const current = ++generation;
      return locked(async () => accept(await post(path, body), current, path === 'login'));
    },
    async exchange(code: string) {
      if (pendingRefresh) await pendingRefresh.catch(() => undefined);
      const current = ++generation;
      return locked(async () => accept(await post('oauth/exchange', { code }), current, true));
    },
    async logout() {
      if (pendingRefresh) await pendingRefresh.catch(() => undefined);
      return locked(async () => {
        const response = await post('logout', {});
        if (!response.ok && response.status !== 401) await decode(response);
        generation++;
        publish(null);
      });
    },
    async request(path: string, init: RequestInit = {}) {
      if (!path.startsWith('/') || path.startsWith('//'))
        throw new Error('Use an API-relative path');
      const sentToken = session?.accessToken;
      const send = () => {
        const headers = new Headers(init.headers);
        if (session) headers.set('Authorization', `Bearer ${session.accessToken}`);
        const url =
          path === '/api/upload' ? `${options.baseUrl}/media/upload` : `${options.baseUrl}${path}`;
        return fetcher(url, { ...init, credentials: 'include', headers });
      };
      const response = await send();
      if (response.status !== 401) return response;
      try {
        if (!session || session.accessToken === sentToken) await refresh();
        const retry = await send();
        if (retry.status !== 401) return retry;
      } catch (error) {
        if (!(error instanceof AuthRequestError) || error.status !== 401) throw error;
      }
      generation++;
      publish(null);
      if (!unauthorizedNotified) {
        unauthorizedNotified = true;
        options.onUnauthorized?.();
      }
      throw new AuthRequestError('Please sign in again.', 401);
    },
  };
}

export function roleDestination(role: AuthSession['user']['role']): string {
  return role === 'builder' ? '/sell' : role === 'admin' ? '/admin' : '/';
}
