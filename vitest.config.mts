import path from "node:path";

import { defineConfig } from "vitest/config";

const root = import.meta.dirname;

export default defineConfig({
  resolve: {
    alias: {
      "@zachetka/contracts": path.resolve(root, "packages/contracts/src/index.ts"),
      "@zachetka/demo-content": path.resolve(root, "packages/demo-content/src/index.ts"),
      "@": path.resolve(root, "apps/web/src"),
    },
  },
  test: {
    environment: "node",
    include: ["packages/**/src/**/*.test.ts", "apps/web/src/**/*.test.ts"],
    passWithNoTests: false,
  },
});
