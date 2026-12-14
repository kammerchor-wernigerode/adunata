import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  globalSetup: './e2e/global-setup.ts',
  reporter: 'list',
  use: {
    baseURL: process.env.ADUNATA_E2E_URL,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: ['**/line-up.e2e.ts', '**/overlays.e2e.ts'] },
    { name: 'line-up', use: { ...devices['Desktop Chrome'] }, testMatch: '**/line-up.e2e.ts', dependencies: ['chromium'] },
    { name: 'overlays', use: { ...devices['Desktop Chrome'] }, testMatch: '**/overlays.e2e.ts', dependencies: ['line-up'] },
  ],
})
