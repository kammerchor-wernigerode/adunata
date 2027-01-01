import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: '.',
  testMatch: 'teardown.probe.ts',
  outputDir: process.env.ADUNATA_E2E_PROBE_OUTPUT,
  workers: 1,
  reporter: 'line',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: process.env.ADUNATA_E2E_URL,
  },
})
