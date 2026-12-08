const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./tests",
  forbidOnly: Boolean(process.env.CI),
  workers: process.env.CI ? 2 : undefined,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: "http://127.0.0.1:4173",
    channel: process.env.GAMEO_BROWSER_CHANNEL || undefined,
  },
  webServer: {
    command: "npm run build && node tests/server.cjs",
    url: "http://127.0.0.1:4173",
  },
});
