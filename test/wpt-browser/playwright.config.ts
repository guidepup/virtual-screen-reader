import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  outputDir: "./test-results",
  forbidOnly: Boolean(process.env.CI),
  use: { browserName: "chromium" },
});
