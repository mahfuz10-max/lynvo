import { defineConfig } from '@playwright/test'
export default defineConfig({
  timeout: 90000,
  expect: { timeout: 15000 },
  testDir: './tests',
  testMatch: '**/*.spec.js',
  workers: 1,
  use: {
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
    baseURL: 'http://127.0.0.1:3419',
    trace: 'retain-on-failure',
  },
  webServer: { command: 'node tests/browser-server.js', url: 'http://127.0.0.1:3419', timeout: 180000 },
})
