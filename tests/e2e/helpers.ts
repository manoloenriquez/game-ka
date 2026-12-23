import { expect, type Page } from "@playwright/test";
import type { HangoutView } from "../../lib/shared/view";
import { addDays, dayLong, manilaDay, nextWeekday } from "../../lib/shared/time";

export const SAT = nextWeekday(addDays(manilaDay(), 3), 6);
export const SUN = addDays(SAT, 1);

/** Picks days on the calendar, paging forward when they fall next month. */
export async function pickDays(page: Page, days: string[]) {
  for (const day of days) {
    const cell = page.getByRole("button", { name: dayLong(day), exact: true });
    if (!(await cell.isVisible())) await page.getByRole("button", { name: /^Go to/ }).last().click();
    await cell.click();
  }
}

export async function addActivity(page: Page, a: { name: string; cost: string }) {
  await page.getByRole("button", { name: "Add an activity" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("What's the activity?").fill(a.name);
  await sheet.getByLabel("Cost each").fill(a.cost);
  await sheet.getByRole("button", { name: /Save activity|Add activity/ }).click();
  await expect(sheet).toBeHidden();
}

/** The whole create flow through the real interface. Returns the slug and the organizer link. */
export async function createHangout(page: Page, title: string, activities = [{ name: "Karaoke", cost: "750" }, { name: "Golf", cost: "1500" }]) {
  await page.goto("/new");
  await page.getByRole("button", { name: "Start from scratch" }).click();
  await page.getByLabel("Hangout name").fill(title);
  await page.getByLabel("Your name").fill("Bea");
  await page.getByRole("button", { name: "Next" }).click();
  await pickDays(page, [SAT, SUN]);
  await page.getByRole("button", { name: "Next" }).click();
  for (const a of activities) await addActivity(page, a);
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Fewer" }).click();
  await page.getByRole("button", { name: "Create the link" }).click();
  await page.waitForURL(/\/h\/[\w-]{22}/);
  const slug = new URL(page.url()).pathname.split("/")[2]!;
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Invite link")).toHaveValue(new RegExp(`/h/${slug}$`));
  const organizerLink = await dialog.getByLabel("Your organizer link").inputValue();
  await dialog.getByRole("button", { name: "Go to the hangout" }).click();
  await expect(page.getByText("Live", { exact: true })).toBeVisible();
  return { slug, organizerLink };
}

export async function join(page: Page, slug: string, name: string) {
  await page.goto(`/h/${slug}`);
  await page.getByLabel("Your name").fill(name);
  await page.getByRole("button", { name: "G ako!" }).click();
  await page.waitForURL(/\/reply$/);
}

/** Answers all five steps. `budgetSteps` moves the slider with the arrow keys, starting at ₱1,000. */
export async function reply(page: Page, a: { budgetSteps: number; love?: string; saturday?: boolean; note?: string }) {
  await page.getByRole("button", { name: "I'm free for all of it" }).click();
  if (a.saturday === false) await page.getByRole("group", { name: dayLong(SAT) }).getByRole("button", { name: /Evening/ }).click({ clickCount: 2, delay: 60 });
  await page.getByRole("button", { name: "Next" }).click();
  const slider = page.getByRole("slider");
  await slider.focus();
  for (let i = 0; i < Math.abs(a.budgetSteps); i++) await page.keyboard.press(a.budgetSteps > 0 ? "ArrowRight" : "ArrowLeft");
  await page.getByRole("button", { name: "Next" }).click();
  if (a.love) await page.getByRole("group", { name: `How do you feel about ${a.love}?` }).getByText("Love it").click();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("heading", { name: "Getting there and home" })).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();
  if (a.note) await page.getByLabel("Anything else?").fill(a.note);
  await page.getByText("G na G!").click();
  await page.getByRole("button", { name: "Send my answers" }).click();
  await page.waitForURL(/\/h\/[\w-]+$/);
}

export const viewOf = async (page: Page, slug: string) => (await (await page.request.get(`/api/hangouts/${slug}`)).json()) as HangoutView;

export async function noSidewaysScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `sideways scroll on ${page.url()}`).toBeLessThanOrEqual(0);
}
