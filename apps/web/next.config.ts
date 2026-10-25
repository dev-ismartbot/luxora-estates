import type { NextConfig } from 'next';
import { WebEnvironmentSchema, formatEnvironmentError } from '@luxora/contracts';

const result = WebEnvironmentSchema.safeParse(process.env);
if (!result.success) {
  throw new Error(`Invalid web configuration: ${formatEnvironmentError(result.error.issues)}`);
}

const config: NextConfig = {
  distDir: process.env.LUXORA_AUTH_PREVIEW === 'true' ? '.next-auth-preview' : '.next',
  transpilePackages: ['@luxora/contracts', 'three'],
  poweredByHeader: false,
  env: {
    NEXT_PUBLIC_AUTH_TRANSPORT: result.data.NEXT_PUBLIC_AUTH_TRANSPORT,
    NEXT_PUBLIC_API_URL: result.data.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1',
    ...(result.data.NEXT_PUBLIC_GEOAPIFY_API_KEY
      ? { NEXT_PUBLIC_GEOAPIFY_API_KEY: result.data.NEXT_PUBLIC_GEOAPIFY_API_KEY }
      : {}),
  },
};

export default config;
