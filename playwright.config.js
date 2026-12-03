const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0, // A retry could create/pay for another order on the existing site.
  timeout: 180000,
  expect: { timeout: 15000 },
  outputDir: 'test-results/playwright',
  reporter: [['list'], ['html', {outputFolder:'playwright-report',open:'never'}]],
  use: {
    baseURL: 'http://localhost:3001',
    browserName: 'chromium',
    headless: true,
    viewport: {width:1440,height:1000},
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure'
  }
  // Deliberately no webServer: this command must use the already-running app.
});
