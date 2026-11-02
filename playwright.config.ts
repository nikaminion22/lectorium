import path from "node:path";

import { defineConfig, devices } from "@playwright/test";

const root = __dirname;
const production = process.env.ZACHETKA_E2E_PRODUCTION === "1";

/** E2E пишет в собственный каталог, чтобы не затирать рабочие данные в data/. */
export const E2E_DATA_DIR = path.join(root, ".e2e-data");

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:3117",
    viewport: { width: 1440, height: 1024 },
    locale: "ru-RU",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `"${path.join(root, "dev.cmd")}" ${production ? "start:e2e" : "dev:e2e"}`,
    url: "http://127.0.0.1:3117",
    reuseExistingServer: false,
    timeout: 180_000,
    stdout: "pipe",
    stderr: "pipe",
    env: { ZACHETKA_DATA_DIR: E2E_DATA_DIR },
  },
});
