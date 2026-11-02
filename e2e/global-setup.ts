import { promises as fs } from "node:fs";
import path from "node:path";

import { E2E_DATA_DIR } from "../playwright.config";

/** Каждый прогон стартует с пустого хранилища, иначе тесты зависят от прошлого. */
export default async function globalSetup(): Promise<void> {
  if (path.basename(E2E_DATA_DIR) !== ".e2e-data" || path.dirname(E2E_DATA_DIR) !== path.resolve(__dirname, "..")) {
    throw new Error("Unexpected E2E data directory - refusing cleanup");
  }
  await fs.rm(E2E_DATA_DIR, { recursive: true, force: true });
  await fs.mkdir(E2E_DATA_DIR, { recursive: true });
}
