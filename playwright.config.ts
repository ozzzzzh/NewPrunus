import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';

const communityDataDir = mkdtempSync(join(tmpdir(), 'skilltrail-e2e-community-'));
const accountDataDir = mkdtempSync(join(tmpdir(), 'skilltrail-e2e-account-'));

export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4174',
    channel: 'chrome',
    headless: true,
    viewport: { width: 1440, height: 1000 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    // A dedicated, deterministic server: never reuse the developer's server
    // and never let a local .env key make E2E tests call a real provider.
    command: 'npm run dev -- --host 127.0.0.1 --port 4174 --bypass-lock',
    url: 'http://127.0.0.1:4174',
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      LLM_API_KEY: '',
      LLM_BASE_URL: '',
      LLM_MODEL: '',
      LLM_JSON_MODE: 'on',
      COMMUNITY_DATA_DIR: communityDataDir,
      SKILLTRAIL_DB: join(accountDataDir, 'skilltrail.sqlite'),
      BILLING_MODE: 'mock',
      APP_ORIGIN: 'http://127.0.0.1:4174',
      REQUIRE_EMAIL_VERIFICATION: '0',
      DEMO_ACCOUNT_ENABLED: '1',
    },
  },
});
