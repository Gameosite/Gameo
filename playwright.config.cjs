const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./tests",
  use: {
    baseURL: "http://127.0.0.1:4173",
    channel: process.env.GAMEO_BROWSER_CHANNEL || undefined,
  },
  webServer: {
    command: "node tests/server.cjs",
    url: "http://127.0.0.1:4173",
  },
});
