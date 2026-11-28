import { defineConfig } from '@playwright/test';

// Runs against the production build (vite preview) and a real API. In CI the API talks to a
// local Supabase stack (Postgres + Auth + REST). Set E2E_BASE_URL to test a deployed site instead.
const external = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: external ?? 'http://localhost:4173',
    // System Chrome rather than a pinned Chromium: production bugs can depend on current browsers.
    channel: 'chrome',
    trace: 'retain-on-failure',
  },
  webServer: external
    ? undefined
    : [
        { command: 'node src/index.js', cwd: '../backend', url: 'http://localhost:5000/api/health', timeout: 120_000 },
        { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', timeout: 60_000 },
      ],
});
