import { defineConfig, devices } from '@playwright/test'
import { browserOptions } from '../support/browserOptions.ts'

export default defineConfig({
  testDir: '.',
  forbidOnly: !!process.env.CI,
  testMatch: '**/*.interface.ts',
  globalSetup: './global-setup.ts',
  outputDir: '../../test-results-interface',
  reporter: 'list',
  use: { ...browserOptions, baseURL: process.env.ADUNATA_INTERFACE_URL },
  projects: [{ name: 'interface', use: { ...devices['Desktop Chrome'] } }],
})
