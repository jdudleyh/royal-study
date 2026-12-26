import { defineConfig } from '@playwright/test';

const URL = 'http://localhost:4173';

/** Plays the production build in Chromium and in WebKit, which approximates iPhone Safari. */
export default defineConfig({
  testDir: 'e2e',
  outputDir: 'e2e/results',
  fullyParallel: true,
  workers: 4,
  reporter: 'list',
  use: { baseURL: URL },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: URL,
    reuseExistingServer: false,
  },
});
