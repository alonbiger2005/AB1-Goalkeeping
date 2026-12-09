import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.ASSISTANT_TEST_PORT ?? 4790);

/**
 * Self-contained suite for the site assistant widget (public/assistant/*).
 * Serves tests/assistant/fixtures with a tiny static server — no Next.js
 * build, no database.
 *   npx playwright test -c playwright.assistant.config.ts --trace off
 */
export default defineConfig({
  testDir: "tests/assistant",
  testMatch: /.*\.spec\.ts$/,
  outputDir: "test-results/assistant",
  fullyParallel: true,
  retries: 0,
  reporter: [["list"]],
  timeout: 30_000,
  expect: { timeout: 6_000 },
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: "off", screenshot: "only-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } }],
  webServer: {
    command: `node tests/assistant/server.mjs ${PORT}`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: false,
    timeout: 20_000,
  },
});
