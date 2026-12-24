import { defineConfig, devices } from "@playwright/test";

const port = process.env.E2E_PORT ?? "3200";
const baseURL = `http://localhost:${port}`;

// The flows share one seeded database and change it (orders, stock, campaigns), so they run
// one at a time in a fixed order. Run `npm run build` first; the server script builds if needed.
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    viewport: { width: 1366, height: 900 },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 } } }],
  webServer: {
    command: "node scripts/e2e-server.mjs",
    url: baseURL,
    timeout: 240_000,
    reuseExistingServer: false,
    env: { E2E_PORT: port },
  },
});
