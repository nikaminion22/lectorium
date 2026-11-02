import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  { settings: { next: { rootDir: "apps/web" } } },
  globalIgnores([
    "**/.next/**", "**/node_modules/**", "**/next-env.d.ts", "**/*.tsbuildinfo",
    ".release-backups/**", ".e2e-data/**", ".reference-data-*/**", "data/**",
    "test-results/**", "playwright-report/**", "docs/**", ".turbo/**",
  ]),
]);
