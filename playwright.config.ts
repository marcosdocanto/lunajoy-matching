import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:3472";
export default defineConfig({
  testDir: "e2e",
  workers: 1,
  timeout: 45000,
  use: { baseURL, browserName: "chromium", timezoneId: "America/New_York" },
  projects: [
    { name: "desktop", use: { viewport: { width: 1366, height: 850 } } },
    { name: "mobile", use: { viewport: { width: 360, height: 800 } } },
  ],
  webServer: {
    command: "npm run seed && npx next dev --webpack -H 127.0.0.1 -p 3472",
    url: baseURL,
    timeout: 120000,
    env: {
      LUNA_ORIGIN: baseURL,
      LUNA_DB: ".local/e2e.sqlite",
      LUNA_TEST_CLOCK: "2027-01-12T14:00:00Z",
      LUNA_E2E: "1",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
