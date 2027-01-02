import { defineConfig, devices } from '@playwright/test'
import { browserOptions } from '../support/browserOptions.ts'

export default defineConfig({
  testDir: '.',
  forbidOnly: !!process.env.CI,
  testMatch: '**/*.e2e.ts',
  globalSetup: './global-setup.ts',
  outputDir: '../../test-results',
  reporter: 'list',
  use: { ...browserOptions, baseURL: process.env.ADUNATA_E2E_URL },
  projects: [
    { name: 'session', use: { ...devices['Desktop Chrome'] }, testMatch: '**/session.setup.ts' },
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: ['**/overlays.e2e.ts'], dependencies: ['session'] },
    { name: 'overlays', use: { ...devices['Desktop Chrome'] }, testMatch: '**/overlays.e2e.ts', dependencies: ['chromium'] },
  ],
})
