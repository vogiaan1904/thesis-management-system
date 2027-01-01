import { defineConfig } from '@playwright/test';
import { CLIENT_URL } from './e2e/env';

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results/artifacts',
  // One database and one demo student are shared by every test
  workers: 1,
  // A retry would hide a flaky test, and the evidence must show the first result
  retries: 0,
  forbidOnly: true,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [
    ['list'],
    ['html', { outputFolder: './test-results/html', open: 'never' }],
    // Last: it copies the HTML report
    ['./e2e/evidence-reporter.ts'],
  ],
  use: {
    baseURL: CLIENT_URL,
    channel: 'chrome',
    viewport: { width: 1280, height: 800 },
    trace: 'on',
  },
  projects: [
    { name: 'sign-in', testMatch: 'sign-in.setup.ts' },
    { name: 'features', testMatch: '*.spec.ts', dependencies: ['sign-in'] },
  ],
  webServer: {
    command: 'node e2e/stack.js',
    url: CLIENT_URL,
    timeout: 180_000,
    reuseExistingServer: false,
    // Lets the stack remove its containers
    gracefulShutdown: { signal: 'SIGTERM', timeout: 20_000 },
  },
});
