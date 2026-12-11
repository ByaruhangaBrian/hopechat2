import { defineConfig, devices } from "@playwright/test";

// Post-deploy smoke tests. They run against a live deployment, never a
// local build, because the point is to prove a real user can sign in and
// use the app on the hosted stack (Vercel + Supabase).
//
//   SMOKE_BASE_URL        e.g. https://dev.hopechat.net or https://app.hopechat.net
//   SMOKE_EMAIL           dedicated test account (business owner, onboarding done)
//   SMOKE_PASSWORD
//   SMOKE_ADMIN_EMAIL     optional super admin test account
//   SMOKE_ADMIN_PASSWORD
//
// Run locally:  npm run smoke   (with the variables above set)
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.SMOKE_BASE_URL || "https://dev.hopechat.net",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
