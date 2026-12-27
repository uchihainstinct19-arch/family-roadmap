import { defineConfig } from '@playwright/test'

// Each worker runs its own app and database (see e2e/fixtures.ts), so tests never see each other's families.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 6,
  timeout: 20_000,
  expect: { timeout: 4_000 },
  reporter: [['list']],
  use: { locale: 'en-GB', trace: process.env.TRACE ? 'on' : 'off', screenshot: 'only-on-failure', actionTimeout: 5_000 },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'tablet', use: { viewport: { width: 820, height: 1180 }, hasTouch: true } },
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
})
