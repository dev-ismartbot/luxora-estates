import { config } from 'dotenv';
import { ApiEnvironmentSchema, formatEnvironmentError } from '@luxora/contracts';

export function loadEnvironment() {
  // pnpm runs this package with apps/api as cwd. Existing platform variables win.
  config({ path: ['.env.local', '.env'], quiet: true });
  const result = ApiEnvironmentSchema.safeParse(process.env);
  if (!result.success) {
    throw new Error(`Invalid API configuration: ${formatEnvironmentError(result.error.issues)}`);
  }
  return {
    ...result.data,
    FRONTEND_URL: new URL(result.data.FRONTEND_URL ?? 'http://localhost:3000').origin,
  };
}
