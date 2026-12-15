import { expect, type Page } from "@playwright/test";

export async function start(page: Page) {
  await page.goto("/");
  // Server-rendered care buttons remain disabled until hydration.
  await expect(choice(page, "therapy")).toBeEnabled();
}

export function choice(page: Page, value: string) {
  return page.locator(`[data-value="${value}"]`);
}

export async function select(page: Page, ...values: string[]) {
  for (const value of values) await choice(page, value).click();
}

export async function expectFits(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    )
    .toBeLessThanOrEqual(0);
}

export async function expectMatches(page: Page) {
  await expect(
    page.locator("#people [data-schedule]:enabled").nth(2),
  ).toBeVisible();
  await expect(page.locator("#results")).not.toHaveAttribute(
    "aria-busy",
    "true",
  );
  await expectFits(page);
}
