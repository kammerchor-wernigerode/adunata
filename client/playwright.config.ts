import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './playwright',
  testMatch: ['**/*.e2e.ts', '**/*.interface.ts'],
  globalSetup: './playwright/e2e/global-setup.ts',
  reporter: 'list',
  use: {
    baseURL: process.env.ADUNATA_E2E_URL,
    contextOptions: { reducedMotion: 'reduce' },
    launchOptions: { args: ['--disable-features=OverlayScrollbar'] },
  },
  projects: [
    { name: 'session', use: { ...devices['Desktop Chrome'] }, testMatch: '**/session.setup.ts' },
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: ['**/overlays.e2e.ts'], dependencies: ['session'] },
    { name: 'overlays', use: { ...devices['Desktop Chrome'] }, testMatch: '**/overlays.e2e.ts', dependencies: ['chromium'] },
  ],
})
