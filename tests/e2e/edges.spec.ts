import { expect, test } from "@playwright/test";
import { addDays, dayLong } from "../../lib/shared/time";
import { SUN, createHangout, join, noSidewaysScroll, reply, viewOf } from "./helpers";

test("organizer rights need the secret link, not the invite or a name", async ({ browser }) => {
  const host = await (await browser.newContext()).newPage();
  const other = await (await browser.newContext()).newPage();
  const { slug, organizerLink } = await createHangout(host, "Control test");
  await join(other, slug, "Bea");
  await other.goto(`/h/${slug}/manage`);
  await expect(other).toHaveURL(new RegExp(`/h/${slug}$`));
  for (const data of [{ action: "close" }, { action: "cancel" }, { action: "rotateOrganizerKey" }]) {
    expect((await other.request.post(`/api/hangouts/${slug}/manage`, { data })).status()).toBe(403);
  }
  await other.goto(`/h/${slug}/organizer#k=${"x".repeat(43)}`);
  await expect(other.getByRole("alert").filter({ hasText: "no longer valid" })).toBeVisible();

  await other.goto("/");
  await other.goto(organizerLink);
  await expect(other.getByRole("link", { name: "Manage" })).toBeVisible();
  expect(other.url()).not.toContain("k=");
  await host.goto(`/h/${slug}/manage`);
  await host.getByRole("button", { name: "Make a new organizer link" }).click();
  await expect(host.getByLabel("New organizer link")).toHaveValue(/#k=/);
  await expect(other.getByRole("link", { name: "Manage" })).toBeHidden();
});

test("the server refuses cross-site, malformed and oversized requests", async ({ page, playwright, baseURL }) => {
  const { slug } = await createHangout(page, "<img src=x onerror=alert(1)>");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("<img src=x onerror=alert(1)>");
  const url = `/api/hangouts/${slug}/join`;
  const good = { name: "Evil", avatar: { id: "ube", color: "lime" } };
  expect((await page.request.post(url, { data: good, headers: { origin: "https://evil.example" } })).status()).toBe(403);
  expect((await page.request.post(url, { data: { ...good, isOrganizer: true } })).status()).toBe(400);
  expect((await page.request.post(url, { data: "x".repeat(70_000), headers: { "content-type": "application/json" } })).status()).toBe(400);
  const stranger = await playwright.request.newContext({ baseURL });
  expect((await stranger.post(`/api/hangouts/${slug}/vote`, { data: { planKey: null } })).status()).toBe(403);
  expect((await (await stranger.get(`/api/hangouts/${slug}`)).json()).results).toBeNull();
  expect((await stranger.get(`/api/hangouts/${"A".repeat(22)}`)).status()).toBe(404);
  await page.goto("/h/not-a-real-hangout");
  await expect(page.getByRole("heading", { name: "Wala dito" })).toBeVisible();
});

test("shows when the connection drops and catches up after", async ({ browser }) => {
  const host = await (await browser.newContext()).newPage();
  const friendContext = await browser.newContext();
  const friend = await friendContext.newPage();
  const { slug } = await createHangout(host, "Signal test");
  await join(friend, slug, "Enzo");
  await friend.goto(`/h/${slug}`);
  await expect(friend.getByText("Live", { exact: true })).toBeVisible();
  await friendContext.setOffline(true);
  await expect(friend.getByText(/You're offline/)).toBeVisible();
  await host.goto(`/h/${slug}/manage`);
  await host.getByRole("button", { name: "Close replies" }).click();
  await expect(host.getByRole("heading", { name: "Voting only" })).toBeVisible();
  await expect(friend.getByRole("link", { name: "Add my answers" })).toBeVisible();
  await friendContext.setOffline(false);
  await expect(friend.getByText("Live", { exact: true })).toBeVisible();
  await expect(friend.getByRole("link", { name: "Add my answers" })).toBeHidden();
});

test("a double tap on join makes one person", async ({ browser }) => {
  const host = await (await browser.newContext()).newPage();
  const friend = await (await browser.newContext()).newPage();
  const { slug } = await createHangout(host, "Double tap");
  await join(friend, slug, "Kim");
  await Promise.all([1, 2, 3].map(() => friend.request.post(`/api/hangouts/${slug}/join`, { data: { name: "Kim", avatar: { id: "ube", color: "lime" } } })));
  expect((await viewOf(friend, slug)).people).toHaveLength(2);
});

test("creating explains what's missing and survives a refresh", async ({ page }) => {
  await page.goto("/new");
  await page.getByRole("button", { name: "Start from scratch" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Give your hangout a name")).toBeVisible();
  await expect(page.getByLabel("Hangout name")).toHaveAttribute("aria-invalid", "true");
  await page.getByLabel("Hangout name").fill("Draft night");
  await page.getByLabel("Your name").fill("Jaja");
  await page.reload();
  await expect(page.getByLabel("Hangout name")).toHaveValue("Draft night");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Pick at least one date" })).toBeVisible();
});

test("the demo works for a host and a friend at once, and resets", async ({ browser }) => {
  const host = await (await browser.newContext()).newPage();
  const friend = await (await browser.newContext()).newPage();
  await host.goto("/demo");
  await host.getByRole("button", { name: "Play as Nico, the host" }).click();
  await expect(host.getByRole("link", { name: "Manage" })).toBeVisible();
  await friend.goto("/demo");
  await friend.getByRole("button", { name: "Play as Gab" }).click();
  await friend.getByRole("link", { name: "Add my answers" }).click();
  await reply(friend, { budgetSteps: 5 });
  await expect(host.getByTestId("replies")).toHaveText("9 of 10 replied");
  await friend.goto("/demo");
  await friend.getByRole("button", { name: "Reset the demo" }).click();
  await expect(friend.getByText("Demo reset", { exact: false })).toBeVisible();
  await expect(friend.getByText("8 of 10 replied")).toBeVisible();
});

test.describe("smallest phone, keyboard only", () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: false, isMobile: false });
  test("nothing scrolls sideways and answers can be given from the keyboard", async ({ page, browser }) => {
    const { slug } = await createHangout(page, "A very long hangout name that somebody typed without stopping to think");
    for (const path of ["/", "/new", "/demo", `/h/${slug}`, `/h/${slug}/manage`, `/h/${slug}/reply`]) {
      await page.goto(path);
      await noSidewaysScroll(page);
    }
    const guest = await (await browser.newContext({ viewport: { width: 320, height: 568 } })).newPage();
    await guest.goto("/h/demo-birthday-bash");
    await noSidewaysScroll(guest);

    const free = page.getByRole("button", { name: /Evening/ }).first();
    await free.focus();
    await page.keyboard.press("Enter");
    await expect(free).toHaveAccessibleName(/Free$/);
    await page.keyboard.press("Space");
    await expect(free).toHaveAccessibleName(/Maybe$/);
    await page.getByRole("button", { name: "Next" }).press("Enter");
    await expect(page.getByRole("heading", { name: "What can you spend?" })).toBeFocused();
    await page.getByRole("slider").focus();
    await page.keyboard.press("Home");
    await expect(page.getByText("Free plans only")).toBeVisible();
    await page.getByRole("button", { name: "Next" }).press("Enter");
    const rating = page.getByRole("group", { name: "How do you feel about Karaoke?" });
    await rating.getByRole("radio", { name: "G lang" }).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(rating.getByRole("radio", { name: "Love it" })).toBeChecked();
    await noSidewaysScroll(page);
  });
});

test("two organizers editing the dates can't undo each other", async ({ browser }) => {
  const host = await (await browser.newContext()).newPage();
  const cohost = await (await browser.newContext()).newPage();
  const { slug, organizerLink } = await createHangout(host, "Two hosts");
  await cohost.goto(organizerLink);
  await cohost.waitForURL(new RegExp(`/h/${slug}$`));
  for (const p of [host, cohost]) {
    await p.goto(`/h/${slug}/manage`);
    await p.getByRole("button", { name: "Edit dates and times" }).click();
  }
  const day = dayLong(addDays(SUN, 1));
  if (!(await cohost.getByRole("button", { name: day, exact: true }).isVisible())) await cohost.getByRole("button", { name: /^Go to/ }).last().click();
  await cohost.getByRole("button", { name: day, exact: true }).click();
  await cohost.getByRole("button", { name: "Save dates and times" }).click();
  await expect(host.getByText("Another organizer just changed these")).toBeVisible();
  await expect(host.getByRole("button", { name: "Save dates and times" })).toBeDisabled();
  await host.getByRole("button", { name: "Start from theirs" }).click();
  await host.getByRole("button", { name: "Save dates and times" }).click();
  await expect(host.getByRole("dialog")).toBeHidden();
  expect((await viewOf(host, slug)).dates).toHaveLength(3);
});
