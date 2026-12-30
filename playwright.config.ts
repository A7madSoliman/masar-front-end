import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PORT ?? 3100);
const baseURL = `http://127.0.0.1:${port}`;
const fixturePort = Number(process.env.PACKAGES_FIXTURE_PORT ?? 4199);
const fixtureOrigin = `http://127.0.0.1:${fixturePort}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  failOnFlakyTests: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command: "node e2e/helpers/packages-fixture-server.mjs",
      url: `${fixtureOrigin}/api/v1/packages`,
      env: {
        PACKAGES_FIXTURE_PORT: String(fixturePort),
      },
      reuseExistingServer: !process.env.CI,
      timeout: 15_000,
    },
    {
      command: `pnpm exec next start --hostname 127.0.0.1 --port ${port}`,
      url: `${baseURL}/ar`,
      env: {
        BACKEND_INTERNAL_URL: fixtureOrigin,
      },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
