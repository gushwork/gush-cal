import { test, expect } from "@playwright/test";
import { e2e } from "./fixtures";
import { e2eBaseUrl, isE2eServerReachable, serverSkipMessage } from "./server";

let serverAvailable = false;

test.beforeAll(async () => {
  serverAvailable = await isE2eServerReachable(e2eBaseUrl());
});

test.describe("public booking week view", () => {
  test.beforeEach(({ page: _page }, testInfo) => {
    test.skip(!serverAvailable, serverSkipMessage);
    test.skip(!e2e.calendarSlug, "Run `npm run seed:e2e`.");
    testInfo.annotations.push({ type: "server", description: e2eBaseUrl() });
  });

  test("shows the Calendar sidebar and opens the details form on an open time", async ({
    page,
  }) => {
    await page.goto(`/book/${e2e.calendarSlug}`);

    await expect(page.getByText(/pick a time/i)).toBeVisible();
    await expect(
      page.getByRole("heading", { name: e2e.calendarName, level: 1 }),
    ).toBeVisible();
    await expect(page.getByLabel("Time zone")).toBeVisible();
    await expect(page.getByTestId("mini-month")).toBeVisible();

    const firstTime = page.locator("[data-slot-start]").first();
    await expect(firstTime).toBeAttached({ timeout: 15_000 });
    await firstTime.click();

    await expect(
      page.getByRole("heading", { name: /confirm your details/i }),
    ).toBeVisible();
    await expect(page.getByLabel(/your full name/i)).toBeFocused();
    await expect(page.getByRole("button", { name: /^schedule$/i })).toBeVisible();
  });
});
