import { test, expect } from "@playwright/test";
import { choice, expectFits, expectMatches, select, start } from "./flow";

test.use({ locale: "pt-BR" });
test.beforeEach(async ({ page }) => start(page));

test("care reveals residence and language, with keyboard access to all states", async ({
  page,
}) => {
  await expect(page.locator("header .account")).toContainText("Sofia Alves");
  const hint = page.locator("#hint");
  await expect(hint).toContainText("licensed in the state where you live");
  const next = page.locator("#next");
  await expect(next).toBeHidden();
  await expectFits(page);
  await choice(page, "therapy").press("Enter");
  await expect(choice(page, "pt")).toHaveAttribute("aria-pressed", "true");
  await expect(next).toBeDisabled();
  await expectFits(page);
  await page.locator("#all").press("Enter");
  const states = page.getByRole("dialog", { name: "State of residence" });
  await expect(states.locator("[data-option]")).toHaveCount(51);
  await states.locator("[data-close]").press("ArrowUp");
  await expect(states.locator('[data-option="WY"]')).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#all")).toBeFocused();
  await expect(choice(page, "WY")).toHaveAttribute("aria-pressed", "true");
  await next.press("Enter");
  await expect(page.locator("#title")).toBeFocused();
  await expect(hint).toHaveCount(0);
  await expect(page.locator("#choices fieldset").last()).toHaveAttribute(
    "data-field",
    "insurance_provider",
  );
  await expect(next).toBeDisabled();
  await expectFits(page);
  await choice(page, "aetna").press("Space");
  await next.press("Enter");
  await expect(hint).toHaveCount(0);
  await expect(next).toBeDisabled();
  await expectFits(page);
  await page.locator("#home").click();
  await expect(hint).toBeVisible();
  await expect(next).toBeHidden();
  await expect(page.locator("#intake [aria-pressed=true]")).toHaveCount(0);
});

test("back preserves choices and declining clears optional preferences from the search", async ({
  page,
}) => {
  const next = page.locator("#next");
  await select(page, "therapy", "NY", "en");
  await next.click();
  await select(page, "aetna", "anxiety", "trauma", "woman");
  await next.click();
  await select(page, "morning", "evening", "flexible");
  await page.locator("#previous").click();
  for (const value of ["aetna", "anxiety", "trauma", "woman"])
    await expect(choice(page, value)).toHaveAttribute("aria-pressed", "true");
  for (const field of ["clinical_needs", "gender_preference"]) {
    const group = page.locator(`[data-field="${field}"]`);
    await group.locator("[data-decline]").click();
    await expect(group.locator("[data-value][aria-pressed=true]")).toHaveCount(
      0,
    );
    await expect(group.locator("[data-decline]")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  }
  await next.click();
  const request = page.waitForRequest("**/match");
  await next.click();
  const body = (await request).postDataJSON();
  expect(body).not.toHaveProperty("clinical_needs");
  expect(body).not.toHaveProperty("gender_preference");
  expect(body.preferred_time_slots).toEqual(["morning", "evening"]);
  await expectMatches(page);
});

test("switching to medication drops therapy needs and finds Portuguese-speaking prescribers", async ({
  page,
}) => {
  const next = page.locator("#next");
  await select(page, "therapy", "TX");
  await next.click();
  await select(page, "united", "trauma");
  await page.locator("#previous").click();
  await select(page, "medication");
  await next.click();
  await expect(page.locator("[data-field=clinical_needs]")).toHaveCount(0);
  await expect(page.locator("#choices fieldset").last()).toHaveAttribute(
    "data-field",
    "insurance_provider",
  );
  await next.click();
  await select(page, "immediate");
  const request = page.waitForRequest("**/match");
  await next.click();
  const body = (await request).postDataJSON();
  expect(body).toMatchObject({
    appointment_type: "medication",
    state: "TX",
    language: "pt",
    insurance_provider: "united",
    urgency_level: "immediate",
  });
  expect(body).not.toHaveProperty("clinical_needs");
  await expectMatches(page);
  const sofia = page.getByRole("article").filter({
    has: page.getByRole("heading", { name: "Sofia Lima" }),
  });
  await expect(sofia).toBeVisible();
  const why = sofia.getByRole("button", { name: "Why Sofia?" });
  if ((await why.getAttribute("aria-expanded")) === "false") await why.click();
  await expect(why).toHaveAttribute("aria-expanded", "true");
  const details = sofia.getByRole("region", {
    name: "Medication management in Portuguese",
  });
  await expect(details).toBeVisible();
  await expect(details).toContainText("licensed in Texas");
});
