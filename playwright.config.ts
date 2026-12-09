import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);
const MOCK = Number(process.env.E2E_MOCK_PORT ?? 4555);
const DB = process.env.E2E_DATABASE_URL ?? "postgresql://ab1:ab1dev@localhost:5432/ab1_e2e";

/** Run with scripts/e2e.sh (resets the e2e database and builds first). */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  timeout: 60_000,
  use: { baseURL: `http://localhost:${PORT}`, trace: "off", screenshot: "only-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 } } },
  ],
  webServer: [
    { command: `npx tsx tests/mocks/google-mock.ts ${MOCK}`, port: MOCK, reuseExistingServer: false },
    {
      command: `npx next start -p ${PORT}`,
      port: PORT,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        DATABASE_URL: DB,
        SITE_URL: `http://localhost:${PORT}`,
        SESSION_SECRET: "e2e-session-secret-0123456789abcdefghijkl",
        TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 9).toString("base64"),
        GOOGLE_CLIENT_ID: "test-client",
        GOOGLE_CLIENT_SECRET: "test-secret",
        GOOGLE_OAUTH_AUTHORIZE_URL: `http://localhost:${MOCK}/o/oauth2/v2/auth`,
        GOOGLE_TOKEN_URL: `http://localhost:${MOCK}/token`,
        GOOGLE_REVOKE_URL: `http://localhost:${MOCK}/revoke`,
        GOOGLE_CALENDAR_API_BASE: `http://localhost:${MOCK}/calendar/v3`,
        RESEND_API_KEY: "re_test_key",
        RESEND_API_BASE: `http://localhost:${MOCK}`,
        EMAIL_FROM: "AB1 Goalkeeping <bookings@ab1.test>",
        ADMIN_NOTIFY_EMAIL: "coach@example.com",
        CONTACT_EMAIL: "coach@example.com",
        CRON_SECRET: "e2e-cron",
        ADMIN_SETUP_TOKEN: "e2e-setup-token-0123456789abcdef",
      },
    },
  ],
});
