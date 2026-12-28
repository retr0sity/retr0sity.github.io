const { defineConfig, devices } = require('@playwright/test');

const port = 4173;
const url = `http://localhost:${port}/`;

module.exports = defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: { baseURL: url, trace: 'retain-on-failure' },
  projects: [
    // Scrollbars take up room on a computer, so they must not be hidden as Playwright normally does
    { name: 'desktop', use: { ...devices['Desktop Chrome'], launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  // Builds the site in memory, so the tracked public/ folder is not touched
  webServer: {
    command: `npx hugo server --port ${port} --baseURL ${url} --renderToMemory --disableLiveReload --watch=false --panicOnWarning`,
    url,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
