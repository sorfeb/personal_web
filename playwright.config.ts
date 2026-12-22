import { defineConfig, devices } from '@playwright/test';

// Browser suite (e2e/), run at a phone and a desktop width because responsive
// layout is a hard invariant here. Every project uses chromium, so CI installs
// one browser. Tests run against a production build: `pnpm build` first.
const PORT = 3210;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    // E2E_BASE_URL points the suite at a deployed site instead.
    baseURL: process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  projects: [
    // Pixel 7, not an iPhone, so the phone project stays on chromium.
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `pnpm start --port ${PORT}`,
        url: `http://localhost:${PORT}`,
        reuseExistingServer: !process.env.CI,
        timeout: 60_000,
        // Nothing real: the suite must pass with no database and no secrets.
        env: {
          SKIP_ENV_VALIDATION: '1',
          DATABASE_URL: 'postgresql://e2e:e2e@localhost:5432/e2e',
          BETTER_AUTH_SECRET: 'e2e-only-dummy-secret-0123456789abcdef',
          BETTER_AUTH_URL: `http://localhost:${PORT}`,
          GITHUB_CLIENT_ID: 'e2e',
          GITHUB_CLIENT_SECRET: 'e2e',
        },
      },
});
