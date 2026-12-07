import { defineConfig } from '@playwright/test';

/**
 * Local run (default): starts the static site on :8080 and the Worker on :8787.
 * Live run: set BASE_URL (site, with trailing slash), WORKER_URL and LOG_KEY; no servers start.
 *   BASE_URL=https://hari240803.github.io/Static-brochure/ WORKER_URL=https://... LOG_KEY=... npm run test:live
 */
const live = !!process.env.BASE_URL;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1, // the contact tests count Worker log entries, so keep runs sequential
  retries: live ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.BASE_URL ?? 'http://127.0.0.1:8080/',
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  projects: [
    {
      name: 'chrome',
      use: { channel: 'chrome', viewport: { width: 1440, height: 900 } }
    }
  ],
  webServer: live
    ? undefined
    : [
        {
          command: 'npx http-server docs -p 8080 -a 127.0.0.1 -c-1 --silent',
          url: 'http://127.0.0.1:8080/index.html',
          reuseExistingServer: true,
          timeout: 60_000
        },
        {
          command:
            'npx wrangler dev --config worker/wrangler.toml --port 8787 --ip 127.0.0.1 ' +
            '--var SITE_URL:http://127.0.0.1:8080 --var LOG_KEY:local-test-key',
          url: 'http://127.0.0.1:8787/health',
          reuseExistingServer: true,
          timeout: 120_000
        }
      ]
});
