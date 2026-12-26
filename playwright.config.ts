import { defineConfig, devices } from "@playwright/test";

// Set E2E_BASE_URL to test a deployed site instead of a local build. It leaves its test hangouts in that database.
const live = process.env.E2E_BASE_URL;
const PORT = Number(process.env.E2E_PORT ?? 4499);
// A throwaway database per run, so tests never touch the one you use while developing.
const dataDir = `.data/e2e-${process.env.E2E_RUN ?? (process.env.E2E_RUN = String(Date.now()))}`;

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: `test-results/${PORT}`,
  fullyParallel: true,
  workers: 4,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: { baseURL: live ?? `http://localhost:${PORT}`, trace: "retain-on-failure", timezoneId: "America/New_York", ...devices["Pixel 7"] },
  webServer: live ? undefined : {
    command: `node_modules/.bin/next start -p ${PORT}`,
    url: `http://localhost:${PORT}/new`,
    timeout: 30_000,
    env: { GAMEKA_DATA_DIR: dataDir, ...(process.env.E2E_DATABASE_URL ? { DATABASE_URL: process.env.E2E_DATABASE_URL } : {}) },
  },
  globalTeardown: "./tests/e2e/teardown.ts",
});
