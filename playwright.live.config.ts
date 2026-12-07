/**
 * Live run: loads BASE_URL, WORKER_URL and LOG_KEY from .live.env (git-ignored), then reuses the
 * main config, which skips the local servers whenever BASE_URL is set.
 * Usage: npm run test:live
 */
import { readFileSync, existsSync } from 'node:fs';

if (existsSync('.live.env')) {
  for (const line of readFileSync('.live.env', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
if (!process.env.BASE_URL) throw new Error('BASE_URL missing: create .live.env (see README, Deploy step 6)');

// Imported after the env is set, because the main config reads it at load time.
// eslint-disable-next-line @typescript-eslint/no-require-imports
export default require('./playwright.config').default;
