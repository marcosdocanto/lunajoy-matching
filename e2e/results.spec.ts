import { test, expect, type Page } from "@playwright/test";
import { choice, expectFits, expectMatches, select, start } from "./flow";

async function search(page: Page) {
  const next = page.locator("#next");
  await select(page, "therapy", "NY", "en");
  await next.click();
  await select(page, "aetna", "anxiety", "trauma", "woman");
  await next.click();
  await select(page, "flexible", "morning");
  await next.click();
}

test.beforeEach(async ({ page }) => start(page));

test("the leading explanation follows the NY ranking and supports keyboard disclosure", async ({
  page,
}) => {
  await search(page);
  await expectMatches(page);
  await expect(page.locator("#count")).toBeFocused();
  const first = page.getByRole("article").first();
  await expect(first.getByRole("heading", { name: "Maya Chen" })).toBeVisible();
  await expect(first.getByRole("img", { name: "Aetna" })).toBeVisible();
  const why = first.getByRole("button", { name: "Why Maya?" });
  await expect(why).toHaveAttribute("aria-expanded", "true");
  const detail = page.locator(`#${await why.getAttribute("aria-controls")}`);
  await expect(detail).toBeVisible();
  await expect(detail.locator(".score")).toContainText(/\b81\s*\/\s*100/);
  await expect(detail).toContainText(/anxiety.*trauma/i);
  await why.press("Space");
  await expect(why).toHaveAttribute("aria-expanded", "false");
  await expect(detail).toBeHidden();
  await why.press("Enter");
  await expect(detail).toBeVisible();

  const request = page.waitForRequest("**/match");
  await page.locator("[data-time=immediate]").click();
  expect((await request).postDataJSON()).toMatchObject({
    urgency_level: "immediate",
    clinical_needs: ["anxiety", "trauma"],
    gender_preference: "woman",
    preferred_time_slots: ["morning"],
  });
  await expect(
    first.getByRole("heading", { name: "Nora Ellis" }),
  ).toBeVisible();
  await expect(
    first.getByRole("button", { name: "Why Nora?" }),
  ).toHaveAttribute("aria-expanded", "true");
  await expect(first.locator(".score")).toContainText(/\b79\s*\/\s*100/);
  await expect(first.locator("[data-insurer=aetna]")).toHaveCount(0);
  const summary = page.locator("#summary");
  if (test.info().project.name === "mobile") await expect(summary).toBeHidden();
  else await expect(summary).toBeVisible();
  await expect(summary).toContainText(/Nora.*Aetna isn[’']t listed/);
  await expect(page.locator("#status")).toContainText("Nora Ellis");
  await expectFits(page);
});

test("a newer timing choice supersedes an in-flight rerank without clearing the list", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await search(page);
  await expectMatches(page);
  const first = page.getByRole("article").first();
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/match",
    async (route) => {
      await pending;
      await route.fulfill({
        json: {
          match_id: "07696400-0ef5-48c3-afec-7bfeb2070944",
          evaluated_at: "2027-01-12T14:00:00Z",
          time_zone: "America/New_York",
          results: [],
        },
      });
    },
    { times: 1 },
  );
  try {
    const delayed = page.waitForRequest("**/match");
    await page.locator("[data-time=immediate]").press("Space");
    const stale = await delayed;
    await expect(page.locator("#results")).toHaveAttribute("aria-busy", "true");
    await expect(first).toContainText("Maya Chen");
    const aborted = page.waitForEvent("requestfailed", (req) => req === stale);
    const latest = page.waitForResponse("**/match");
    await page.locator("[data-time=flexible]").press("Space");
    expect((await latest).request().postDataJSON().urgency_level).toBe(
      "flexible",
    );
    release();
    await aborted;
    await expectMatches(page);
  } finally {
    release();
  }
  await expect(page.locator("[data-time=flexible]")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(first).toContainText("Maya Chen");
});

test("more times previews one of the returned slots and Schedule can clear it", async ({
  page,
}) => {
  const response = page.waitForResponse("**/match");
  await search(page);
  await expectMatches(page);
  const more = page.locator("[data-more-slots]").first();
  const id = await more.getAttribute("data-more-slots");
  const { results } = await (await response).json();
  const { open_slots } = results.find(
    (row: { clinician_id: string }) => row.clinician_id === id,
  );
  expect(open_slots.length).toBeGreaterThan(1);
  const dialog = page.getByRole("dialog");
  await more.click();
  const slots = dialog.locator("[data-slot]");
  await expect(slots).toHaveCount(open_slots.length);
  expect(
    await slots.evaluateAll((buttons) =>
      buttons.map((b) => b.getAttribute("data-slot")),
    ),
  ).toEqual(open_slots);
  await expect(dialog).toContainText(/demo/i);
  await expectFits(page);
  await slots.last().click();
  await expect(slots.last()).toHaveAttribute("aria-pressed", "true");
  await dialog.locator("[data-confirm]").click();
  await expect(more).toBeFocused();
  await expect(more.locator("time")).toHaveAttribute(
    "datetime",
    open_slots.at(-1),
  );
  await page.locator(`[data-schedule="${id}"]`).click();
  await expect(slots.last()).toHaveAttribute("aria-pressed", "true");
  await dialog.locator("[data-clear]").click();
  await expect(dialog).toBeHidden();
  await expect(more.locator("time")).toHaveAttribute("datetime", open_slots[0]);
});

test("footer time zone refreshes the search and start over restores local defaults", async ({
  page,
}) => {
  await search(page);
  await expectMatches(page);
  const zone = page.locator("footer #zone");
  await expect(zone).toContainText("New York");
  await zone.click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.locator('[data-zone="America/New_York"]'),
  ).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await zone.click();
  const request = page.waitForRequest("**/match");
  await dialog.locator('[data-zone="America/Chicago"]').click();
  expect((await request).postDataJSON().time_zone).toBe("America/Chicago");
  await expect(zone).toContainText("Chicago");
  await expectMatches(page);
  await page.locator("[data-schedule]:enabled").first().click();
  await dialog.locator("[data-confirm]").click();
  await page.locator("footer #reset").click();
  await expect(page.locator("#title")).toBeFocused();
  await expect(page.locator("#people article")).toHaveCount(0);
  await expect(page.locator("#next")).toBeHidden();
  await expect(choice(page, "therapy")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  const fresh = page.waitForRequest("**/match");
  await search(page);
  expect((await fresh).postDataJSON().time_zone).toBe("America/New_York");
  await expectMatches(page);
  await page.locator("[data-schedule]:enabled").first().click();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("[data-clear]")).toHaveCount(0);
});

test("retry keeps the intake, and an empty response offers a way back to edit it", async ({
  page,
}) => {
  await page.route(
    "**/match",
    (route) => route.fulfill({ status: 503, json: {} }),
    { times: 1 },
  );
  const original = page.waitForRequest("**/match");
  await search(page);
  await expect(page.locator("#retry")).toBeVisible();
  await expect(page.locator("#summary")).toBeVisible();
  await page.route(
    "**/match",
    (route) =>
      route.fulfill({
        json: {
          match_id: "07696400-0ef5-48c3-afec-7bfeb2070944",
          evaluated_at: "2027-01-12T14:00:00Z",
          time_zone: "America/New_York",
          results: [],
        },
      }),
    { times: 1 },
  );
  const retry = page.waitForRequest("**/match");
  await page.locator("#retry").click();
  expect((await retry).postDataJSON()).toEqual((await original).postDataJSON());
  await expect(page.locator("#count")).toContainText(/no matches/i);
  await expect(page.locator("#zone")).toBeHidden();
  await page.locator("[data-change]").click();
  await expect(choice(page, "NY")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#next").click();
  await expect(choice(page, "trauma")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#next").click();
  await page.locator("#next").click();
  await expectMatches(page);
});

test("a refresh discards canceled previews and explains a fully closed schedule", async ({
  page,
}) => {
  const response = page.waitForResponse("**/match");
  await search(page);
  await expectMatches(page);
  const snapshot = await (await response).json();
  const schedule = page.locator('[data-schedule="c01"]');
  await schedule.click();
  await page.locator("[data-confirm]").click();
  await expect(schedule).toHaveText("Selected");
  for (const row of snapshot.results) {
    Object.assign(row, {
      available: false,
      next_slot: null,
      next_preferred_slot: null,
      open_slots: [],
    });
  }
  await page.route("**/match", (route) => route.fulfill({ json: snapshot }), {
    times: 1,
  });
  const roster = page.waitForRequest("**/clinicians");
  await page.locator("[data-time=immediate]").click();
  await roster;
  await expect(page.locator("#summary")).toBeVisible();
  await expect(page.locator("#summary")).toContainText(
    "No openings in the next 14 days",
  );
  await expect(page.locator("[data-schedule]:enabled")).toHaveCount(0);
  await expect(schedule).toHaveText("Schedule");
  await page.locator("[data-time=flexible]").click();
  await expectMatches(page);
  await expect(schedule).toHaveText("Schedule");
});
