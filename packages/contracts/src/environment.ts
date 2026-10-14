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
    FRONTEND_URL: OriginSchema.optional(),
    DATABASE_URL: z
      .string()
      .url()
      .refine((value) => /^postgres(?:ql)?:/.test(value), 'Use a PostgreSQL connection URL')
      .optional(),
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
      if (!env.FRONTEND_URL || !isHostedUrl(env.FRONTEND_URL)) {
        ctx.addIssue({
          code: 'custom',
          path: ['FRONTEND_URL'],
          message: 'Hosted environments require an explicit HTTPS frontend origin',
        });
      }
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
