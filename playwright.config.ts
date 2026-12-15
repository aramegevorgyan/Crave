import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'
const cached =
  process.env.HOME +
  '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 30000,
  expect: { timeout: 4500 },
  use: {
    baseURL: 'http://127.0.0.1:3000',
    launchOptions: { executablePath: existsSync(cached) ? cached : undefined },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://127.0.0.1:3000',
    reuseExistingServer: true,
    timeout: 90000,
  },
})
