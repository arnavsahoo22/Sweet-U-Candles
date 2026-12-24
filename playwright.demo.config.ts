import { defineConfig } from "@playwright/test";

const port = process.env.SUC_DEMO_TEST_PORT ?? "3310";
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "tests/demo",
  workers: 1,
  reporter: [["list", { printSteps: true }]],
  timeout: 240_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL,
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
    reducedMotion: "reduce",
    navigationTimeout: 25_000,
    actionTimeout: 15_000,
  },
  webServer: {
    command: "npm run dev:demo",
    env: { SUC_DEMO_TEST: "1", SUC_DEMO_PORT: port },
    url: baseURL,
    timeout: 90_000,
    reuseExistingServer: false,
  },
});
