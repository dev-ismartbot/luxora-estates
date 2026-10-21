import { z } from 'zod';

export const AppEnvironmentSchema = z.enum(['local', 'dev', 'prod']);
const NodeEnvironmentSchema = z.enum(['development', 'test', 'production']);

const HttpUrlSchema = z
  .string()
  .url()
  .refine((value) => {
    try {
      const url = new URL(value);
      return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
    } catch {
      return false;
    }
  }, 'Use an HTTP(S) URL without embedded credentials');

const OriginSchema = HttpUrlSchema.refine((value) => {
  try {
    const url = new URL(value);
    return url.pathname === '/' && !url.search && !url.hash;
  } catch {
    return false;
  }
}, 'Use an origin without a path, query or fragment');

function isHostedUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  } catch {
    return false;
  }
}

export const ApiEnvironmentSchema = z
  .object({
    APP_ENV: AppEnvironmentSchema.default('local'),
    NODE_ENV: NodeEnvironmentSchema.default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    HOST: z.string().min(1).default('0.0.0.0'),
    AUTH_ENABLED: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .transform((value) => value === true || value === 'true')
      .default(false),
    JWT_SECRET: z.string().min(32).optional(),
    JWT_EXPIRES_IN_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
    JWT_REFRESH_EXPIRES_IN_SECONDS: z.coerce.number().int().min(300).max(2_592_000).default(604800),
    AUTH_COOKIE_SAME_SITE: z.enum(['lax', 'none']).optional(),
    ADMIN_MFA_REQUIRED: z.enum(['true', 'false']).default('false'),
    MFA_ENCRYPTION_KEY: z
      .string()
      .regex(/^[A-Za-z0-9_-]{43}$/)
      .optional(),
    AUTH_RATE_LIMIT: z.coerce.number().int().positive().max(1000).default(10),
    PUBLIC_WRITE_RATE_LIMIT: z.coerce.number().int().positive().max(1000).default(10),
    CHAT_SESSION_SECRET: z.string().min(32).optional(),
    CHAT_PROVIDER: z.enum(['groq', 'ollama']).default('groq'),
    GROQ_API_KEY: z.string().min(1).optional(),
    GROQ_MODEL: z
      .string()
      .regex(/^[A-Za-z0-9._:/-]{1,120}$/)
      .default('qwen/qwen3.8-27b'),
    GROQ_FAST_MODEL: z
      .string()
      .regex(/^[A-Za-z0-9._:/-]{1,120}$/)
      .optional(),
    OLLAMA_MODEL: z
      .string()
      .regex(/^[A-Za-z0-9._:/-]{1,120}$/)
      .default('mistral'),
    OLLAMA_BASE_URL: OriginSchema.default('http://127.0.0.1:11434'),
    CHAT_PROVIDER_TIMEOUT_MS: z.coerce.number().int().min(100).max(60_000).default(20_000),
    CHAT_MODEL_MAX_TOKENS: z.coerce.number().int().min(128).max(4096).default(900),
    CHAT_MODEL_CALL_LIMIT: z.coerce.number().int().min(1).max(4).default(2),
    CHAT_VISITOR_RATE_LIMIT: z.coerce.number().int().positive().max(1000).default(10),
    CHAT_USER_RATE_LIMIT: z.coerce.number().int().positive().max(1000).default(20),
    CHAT_IP_RATE_LIMIT: z.coerce.number().int().positive().max(1000).default(30),
    CHAT_MAX_CONCURRENT: z.coerce.number().int().min(1).max(100).default(4),
    GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
    GOOGLE_CALLBACK_URL: HttpUrlSchema.optional(),
    LINKEDIN_CLIENT_ID: z.string().min(1).optional(),
    LINKEDIN_CLIENT_SECRET: z.string().min(1).optional(),
    LINKEDIN_CALLBACK_URL: HttpUrlSchema.optional(),
    RAZORPAY_KEY_ID: z.string().min(1).optional(),
    RAZORPAY_KEY_SECRET: z.string().min(1).optional(),
    RAZORPAY_MODE: z.enum(['test', 'live']).optional(),
    RAZORPAY_API_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30_000).default(8000),
    REQUEST_BODY_LIMIT_BYTES: z.coerce.number().int().positive().max(10_485_760).default(1_048_576),
    HTTP_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(300_000).default(30_000),
    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).max(3_600_000).default(60_000),
    RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().max(1_000_000).default(120),
    RATE_LIMIT_MAX_KEYS: z.coerce.number().int().positive().max(100_000).default(10_000),
    DB_TLS_CA_FILE: z.string().min(1).optional(),
    DB_TLS_REQUIRED: z.enum(['true', 'false']).default('false'),
    TRUST_PROXY_CIDRS: z
      .string()
      .refine(
        (value) =>
          value === '' ||
          value.split(',').every((raw) => {
            const entry = raw.trim();
            return (
              !entry.endsWith('/0') &&
              z.union([z.ipv4(), z.ipv6(), z.cidrv4(), z.cidrv6()]).safeParse(entry).success
            );
          }),
        'Use explicit trusted proxy IPs/CIDRs; blanket trust is not allowed.',
      )
      .default(''),
    RESEND_API_KEY: z.string().min(1).optional(),
    EMAIL_FROM: z.string().email().optional(),
    DB_POOL_MAX: z.coerce.number().int().min(1).max(50).default(10),
    DB_CONNECT_TIMEOUT_MS: z.coerce.number().int().min(100).max(30_000).default(2000),
    DB_STATEMENT_TIMEOUT_MS: z.coerce.number().int().min(100).max(120_000).default(10_000),
    USD_TO_INR: z
      .string()
      .regex(/^\d+(?:\.\d+)?$/)
      .optional(),
    EUR_TO_INR: z
      .string()
      .regex(/^\d+(?:\.\d+)?$/)
      .optional(),
    GBP_TO_INR: z
      .string()
      .regex(/^\d+(?:\.\d+)?$/)
      .optional(),
    AED_TO_INR: z
      .string()
      .regex(/^\d+(?:\.\d+)?$/)
      .optional(),
    FRONTEND_URL: OriginSchema.optional(),
    DATABASE_URL: z
      .string()
      .url()
      .refine((value) => /^postgres(?:ql)?:/.test(value), 'Use a PostgreSQL connection URL')
      .optional(),
    MEDIA_STORAGE_DRIVER: z.enum(['local', 'supabase']).default('local'),
    MEDIA_LOCAL_DIRECTORY: z.string().min(1).default('.local-media'),
    SUPABASE_URL: HttpUrlSchema.optional(),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
    SUPABASE_MEDIA_BUCKET: z
      .string()
      .regex(/^[a-z0-9][a-z0-9._-]{1,62}$/)
      .optional(),
  })
  .superRefine((env, ctx) => {
    if (env.ADMIN_MFA_REQUIRED === 'true' && !env.MFA_ENCRYPTION_KEY)
      ctx.addIssue({
        code: 'custom',
        path: ['MFA_ENCRYPTION_KEY'],
        message: 'Admin MFA requires an encryption key.',
      });
    if ((env.DB_TLS_REQUIRED === 'true' || env.DB_TLS_CA_FILE) && env.DATABASE_URL) {
      const params = new URL(env.DATABASE_URL).searchParams;
      if (['sslmode', 'sslcert', 'sslkey', 'sslrootcert'].some((key) => params.has(key)))
        ctx.addIssue({
          code: 'custom',
          path: ['DATABASE_URL'],
          message: 'Remove TLS query overrides when explicit verified DB TLS is configured.',
        });
    }
    for (const currency of ['USD', 'EUR', 'GBP', 'AED'] as const) {
      const rate = env[`${currency}_TO_INR`];
      if (rate !== undefined && Number(rate) <= 0)
        ctx.addIssue({
          code: 'custom',
          path: [`${currency}_TO_INR`],
          message: 'Configured exchange-rate overrides must be positive',
        });
    }
    if (env.AUTH_ENABLED && !env.JWT_SECRET)
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'Enabled authentication requires a server signing secret',
      });
    if (env.AUTH_ENABLED && env.APP_ENV !== 'local' && !env.AUTH_COOKIE_SAME_SITE)
      ctx.addIssue({
        code: 'custom',
        path: ['AUTH_COOKIE_SAME_SITE'],
        message: 'Hosted auth requires an explicit cookie policy verified for the actual origins',
      });
    if (env.APP_ENV === 'local' && env.AUTH_COOKIE_SAME_SITE === 'none')
      ctx.addIssue({
        code: 'custom',
        path: ['AUTH_COOKIE_SAME_SITE'],
        message: 'Local HTTP authentication requires lax cookies',
      });
    for (const provider of ['GOOGLE', 'LINKEDIN'] as const) {
      const values = [
        env[`${provider}_CLIENT_ID`],
        env[`${provider}_CLIENT_SECRET`],
        env[`${provider}_CALLBACK_URL`],
      ];
      if (values.some(Boolean) && !values.every(Boolean))
        ctx.addIssue({
          code: 'custom',
          path: [provider],
          message: 'OAuth client ID, secret and callback URL must be configured together',
        });
      const callback = env[`${provider}_CALLBACK_URL`];
      if (callback) {
        const url = new URL(callback);
        if (
          url.search ||
          url.hash ||
          (env.APP_ENV !== 'local' && !isHostedUrl(callback)) ||
          (env.APP_ENV === 'local' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
        )
          ctx.addIssue({
            code: 'custom',
            path: [`${provider}_CALLBACK_URL`],
            message: 'Use an environment-appropriate callback URL without query or fragment',
          });
      }
    }
    if (
      Boolean(env.RAZORPAY_KEY_ID) !== Boolean(env.RAZORPAY_KEY_SECRET) ||
      (Boolean(env.RAZORPAY_KEY_ID) && !env.RAZORPAY_MODE)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['RAZORPAY_KEY_ID'],
        message: 'Razorpay key ID, secret and explicit test/live mode must be configured together',
      });
    if (
      env.RAZORPAY_KEY_ID &&
      env.RAZORPAY_MODE &&
      !env.RAZORPAY_KEY_ID.startsWith(`rzp_${env.RAZORPAY_MODE}_`)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['RAZORPAY_MODE'],
        message: 'Razorpay key ID prefix must match the configured test/live mode',
      });
    if (env.APP_ENV === 'local' && env.DATABASE_URL) {
      try {
        const url = new URL(env.DATABASE_URL);
        if (
          !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
          url.pathname !== '/luxora_estates_local' ||
          Boolean(url.search || url.hash)
        ) {
          ctx.addIssue({
            code: 'custom',
            path: ['DATABASE_URL'],
            message: 'Local API requires localhost/luxora_estates_local without query or fragment',
          });
        }
      } catch {
        /* URL validation above reports malformed input without reflecting it. */
      }
    }
    if (env.APP_ENV !== 'local') {
      if (env.NODE_ENV !== 'production') {
        ctx.addIssue({
          code: 'custom',
          path: ['NODE_ENV'],
          message: 'Hosted dev/prod must run a production build',
        });
      }
      if (!env.FRONTEND_URL || !isHostedUrl(env.FRONTEND_URL)) {
        ctx.addIssue({
          code: 'custom',
          path: ['FRONTEND_URL'],
          message: 'Hosted environments require an explicit HTTPS frontend origin',
        });
      }
      if (env.MEDIA_STORAGE_DRIVER !== 'supabase')
        ctx.addIssue({
          code: 'custom',
          path: ['MEDIA_STORAGE_DRIVER'],
          message: 'Hosted environments require isolated Supabase media storage',
        });
    }
    if (env.MEDIA_STORAGE_DRIVER === 'supabase') {
      if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY || !env.SUPABASE_MEDIA_BUCKET)
        ctx.addIssue({
          code: 'custom',
          path: ['SUPABASE_URL'],
          message: 'Supabase URL, service role key and media bucket must be configured together',
        });
    }
  });

export const WebEnvironmentSchema = z
  .object({
    APP_ENV: AppEnvironmentSchema.default('local'),
    NODE_ENV: NodeEnvironmentSchema.default('development'),
    NEXT_PUBLIC_API_URL: HttpUrlSchema.refine((value) => {
      try {
        const url = new URL(value);
        return !url.search && !url.hash;
      } catch {
        return false;
      }
    }, 'API base URL cannot contain a query or fragment').optional(),
    NEXT_PUBLIC_AUTH_TRANSPORT: z.enum(['auto', 'same-origin']).default('auto'),
    NEXT_PUBLIC_GEOAPIFY_API_KEY: z.string().min(1).optional(),
  })
  .superRefine((env, ctx) => {
    if (env.APP_ENV !== 'local') {
      if (env.NODE_ENV !== 'production') {
        ctx.addIssue({
          code: 'custom',
          path: ['NODE_ENV'],
          message: 'Hosted dev/prod must run a production build',
        });
      }
      if (!env.NEXT_PUBLIC_API_URL || !isHostedUrl(env.NEXT_PUBLIC_API_URL)) {
        ctx.addIssue({
          code: 'custom',
          path: ['NEXT_PUBLIC_API_URL'],
          message: 'Hosted environments require an explicit HTTPS API base URL',
        });
      }
    }
  });

export function formatEnvironmentError(
  issues: readonly { path: readonly PropertyKey[]; message: string }[],
): string {
  // Deliberately include names/messages only, never user-supplied values.
  return issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
}
