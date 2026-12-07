import { defineConfig } from "@playwright/test";
import path from "node:path";
import { artifactsDirectory, fixtureUrl } from "./tests/e2e/support/safety.ts";
const artifacts = artifactsDirectory(process.cwd(), process.env.E2E_ARTIFACTS_DIR);
export default defineConfig({
  testDir: "./tests/e2e", testMatch: "**/*.spec.ts", fullyParallel: false, workers: 1,
  forbidOnly: true, retries: 0, timeout: 30_000, globalTimeout: 180_000,
  outputDir: path.join(artifacts, "results"),
  reporter: [["list"], ["json", { outputFile: path.join(artifacts, "report.json") }]],
  use: { baseURL: fixtureUrl, acceptDownloads: true, launchOptions: { downloadsPath: path.join(artifacts, "downloads") }, timezoneId: "America/Santo_Domingo", locale: "es-DO", serviceWorkers: "block", trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "chromium-desktop", use: { browserName: "chromium", viewport: { width: 1280, height: 800 } } },
    { name: "chromium-mobile", use: { browserName: "chromium", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } }
  ],
  webServer: { command: "node --experimental-strip-types scripts/e2e-server.ts", url: fixtureUrl, reuseExistingServer: false, timeout: 30_000, gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 } }
});
