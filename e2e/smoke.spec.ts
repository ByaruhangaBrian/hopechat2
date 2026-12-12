import { expect, test, type Page } from "@playwright/test";

// Signed-in smoke test: the checks that would have caught the 2026-12-11
// outage, where every sign-in landed on "Something went wrong".

const EMAIL = process.env.SMOKE_EMAIL;
const PASSWORD = process.env.SMOKE_PASSWORD;
const ADMIN_EMAIL = process.env.SMOKE_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.SMOKE_ADMIN_PASSWORD;

// Text shown by the app's error screens (src/app/error.tsx and friends).
const ERROR_SCREENS = /Something went wrong|This page hit a problem|Page not found/i;

/** Fail the test on any uncaught exception in the page. */
function trackPageErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(`${err.name}: ${err.message}`));
  return errors;
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByPlaceholder("name@company.com").fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole("button", { name: "Sign in to account" }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 30_000 });
  // Trial businesses get the welcome guide on every new browser session
  // (it is remembered in sessionStorage), and it covers the page.
  const skipGuide = page.getByRole("button", { name: "Skip guide" });
  const shown = await skipGuide.waitFor({ state: "visible", timeout: 3_000 }).then(() => true, () => false);
  if (shown) {
    await skipGuide.click();
    await expect(skipGuide).toBeHidden();
  }
}

async function expectHealthyPage(page: Page, errors: string[]) {
  // Not "networkidle": the app keeps a realtime connection open, so the
  // network never goes quiet. Give client-side errors a moment to surface.
  await page.waitForLoadState("load");
  await page.waitForTimeout(1_000);
  await expect(page.getByText(ERROR_SCREENS)).toHaveCount(0);
  expect(errors, `Uncaught errors on ${page.url()}`).toEqual([]);
}

test("login page loads", async ({ page }) => {
  const errors = trackPageErrors(page);
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await expectHealthyPage(page, errors);
});

test.describe("business app", () => {
  test.skip(!EMAIL || !PASSWORD, "SMOKE_EMAIL / SMOKE_PASSWORD not set");

  test("sign in and open the main sections", async ({ page, isMobile }) => {
    const errors = trackPageErrors(page);
    await signIn(page, EMAIL!, PASSWORD!);

    // Dashboard shell rendered (this is what crashed on 2026-12-11).
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    await expectHealthyPage(page, errors);

    if (isMobile) {
      // Bottom tab bar replaces the sidebar on phones.
      await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
    } else {
      await expect(page.getByRole("complementary", { name: "Primary" })).toBeVisible();
    }

    for (const [path, title] of [
      ["/inbox", "Inbox"],
      ["/contacts", "Contacts"],
      ["/settings", "Settings"],
    ] as const) {
      await page.goto(path);
      // Some pages repeat their title in the top bar, so accept the first match.
      await expect(page.getByRole("heading", { level: 1, name: title }).first()).toBeVisible();
      await expectHealthyPage(page, errors);
    }
  });

  test("command palette opens and navigates", async ({ page, isMobile }) => {
    test.skip(isMobile, "keyboard shortcut is a desktop feature");
    const errors = trackPageErrors(page);
    await signIn(page, EMAIL!, PASSWORD!);

    await page.keyboard.press("Control+k");
    const input = page.getByRole("combobox");
    await expect(input).toBeVisible();
    await input.fill("contacts");
    await expect(page.getByRole("option", { name: /Contacts/ }).first()).toBeVisible();
    await input.press("Enter");
    await page.waitForURL(/\/contacts/);
    await expectHealthyPage(page, errors);
  });
});

test.describe("super admin", () => {
  test.skip(!ADMIN_EMAIL || !ADMIN_PASSWORD, "SMOKE_ADMIN_EMAIL / SMOKE_ADMIN_PASSWORD not set");

  test("admin overview and businesses load", async ({ page }) => {
    const errors = trackPageErrors(page);
    await signIn(page, ADMIN_EMAIL!, ADMIN_PASSWORD!);

    await page.goto("/admin");
    await expect(page.getByRole("heading", { level: 1, name: "Admin Overview" })).toBeVisible();
    await expect(page.getByText("Needs attention")).toBeVisible();
    await expectHealthyPage(page, errors);

    await page.goto("/admin/businesses");
    await expect(page.getByRole("heading", { level: 1, name: "Businesses & Billing" })).toBeVisible();
    await expectHealthyPage(page, errors);
  });
});
