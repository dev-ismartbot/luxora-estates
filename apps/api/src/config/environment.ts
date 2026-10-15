import { config } from 'dotenv';
import { parseApiEnvironment } from './config.module.js';

export function loadEnvironment() {
  // pnpm runs this package with apps/api as cwd. Existing platform variables win.
  config({ path: ['.env.local', '.env'], quiet: true });
  return parseApiEnvironment(process.env);
}
