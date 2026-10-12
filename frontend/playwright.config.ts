import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  timeout: 150000,
  use: {
    actionTimeout: 9000,
    baseURL: process.env.HUB_URL || "http://127.0.0.1:5180",
    viewport: { width: 1440, height: 1000 },
  },
  expect: { timeout: 8000 },
});
