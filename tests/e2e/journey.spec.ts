import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { clock, dayLong } from "../../lib/shared/time";
import { SAT, SUN, createHangout, join, reply, viewOf } from "./helpers";

test("three separate browsers plan, vote, finalize and confirm", async ({ browser }) => {
  test.setTimeout(120_000);
  const [host, a, b] = await Promise.all([1, 2, 3].map(async () => (await browser.newContext()).newPage()));
  if (!host || !a || !b) throw new Error("no pages");
  let slug = "";

  await test.step("1. organizer creates an event", async () => {
    ({ slug } = await createHangout(host, "Biyernes na!"));
    await expect(host.getByTestId("replies")).toHaveText("0 of 1 replied");
  });

  await test.step("2 and 3. two people join, and the host sees it without reloading", async () => {
    await join(a, slug, "Migs");
    await expect(host.getByText("Migs", { exact: true })).toBeVisible();
    await join(b, slug, "Trisha");
    await expect(host.getByTestId("replies")).toHaveText("0 of 3 replied");
  });

  await test.step("4. everyone submits different private answers", async () => {
    await reply(a, { budgetSteps: 2, love: "Karaoke", note: "MIGS-SECRET" });
    await reply(b, { budgetSteps: -2, love: "Karaoke", saturday: false, note: "TRISHA-SECRET" });
    await expect(host.getByText("1 more reply to go")).toBeVisible();
    await host.getByRole("link", { name: "Add my answers" }).click();
    await reply(host, { budgetSteps: 3 });
  });

  await test.step("5. aggregate results appear for everyone, live", async () => {
    for (const page of [host, a, b]) {
      await expect(page.getByTestId("replies")).toHaveText("3 of 3 replied");
      const best = page.getByTestId("plan").first();
      await expect(best).toContainText("Best overall");
      await expect(best).toContainText("Karaoke");
      await expect(best).toContainText("Sun,");
      await expect(best).toContainText("2 to 3 of 3");
    }
    await expect(a.getByRole("button", { name: `${dayLong(SAT)}, Evening: 2 free of 3` })).toBeVisible();
    await expect(a.getByRole("button", { name: `${dayLong(SUN)}, Evening: 3 free of 3. Best time` })).toBeVisible();
  });

  await test.step("6. nobody can read anyone else's private data", async () => {
    const [hostView, aView, bView] = await Promise.all([host, a, b].map((p) => viewOf(p, slug)));
    expect(aView!.me!.prefs!.budget.max).toBe(1500);
    expect(bView!.me!.prefs!.budget.max).toBe(750);
    expect(JSON.stringify(aView)).not.toContain("TRISHA-SECRET");
    expect(JSON.stringify(bView)).not.toContain("MIGS-SECRET");
    expect(JSON.stringify(hostView)).not.toMatch(/MIGS-SECRET|TRISHA-SECRET/);
    // Whatever each page received, in the HTML or after, holds only its own answers.
    for (const [page, secret] of [[a, "TRISHA-SECRET"], [b, "MIGS-SECRET"], [host, "SECRET"]] as const) {
      expect(await (await page.request.get(`/h/${slug}`)).text()).not.toContain(secret);
    }
    for (const v of [hostView!, aView!, bView!]) {
      const { me, ...rest } = v;
      expect(me).not.toBeNull();
      expect(JSON.stringify(rest)).not.toMatch(/"budget"|"prefs"|"travel"|"commitment"|"latestEnd"/);
    }
  });

  await test.step("7. votes sync, change, and never double up", async () => {
    const plan = (p: typeof a, i: number) => p.getByTestId("plan").nth(i);
    await plan(a, 0).getByRole("button", { name: "Vote for this" }).click();
    await expect(plan(b, 0)).toContainText("1 vote");
    await plan(b, 1).getByRole("button", { name: "Vote for this" }).click();
    await expect(plan(a, 1)).toContainText("1 vote");
    await plan(b, 0).getByRole("button", { name: "Vote for this" }).click();
    await expect(plan(a, 0)).toContainText("2 votes");
    await expect(plan(a, 1)).toContainText("0 votes");
    await plan(a, 0).getByRole("button", { name: "Interested" }).click();
    await expect(plan(host, 0)).toContainText("2 votes, 1 interested");
  });

  await test.step("8. organizer finalizes, and everyone sees it", async () => {
    await host.getByTestId("plan").first().getByRole("button", { name: "Make this the plan" }).click();
    await host.getByLabel("Venue or meeting place").fill("Tomas Morato, tapat ng 7-Eleven");
    await host.getByRole("button", { name: "Tuloy na tuloy!" }).click();
    for (const page of [host, a, b]) {
      await expect(page.getByRole("region", { name: "Final plan" })).toContainText("Tomas Morato");
      await expect(page.getByTestId("plan")).toHaveCount(0);
    }
  });

  await test.step("9. participants confirm attendance", async () => {
    await expect(a.getByTestId("going")).toHaveText("No one's confirmed yet");
    await a.getByRole("button", { name: "G ako!" }).click();
    await expect(b.getByTestId("going")).toHaveText("1 confirmed");
    await b.getByRole("button", { name: "Pass muna" }).click();
    await expect(host.getByText("1 can't make it")).toBeVisible();
    await b.getByRole("button", { name: "G ako!" }).click();
    await expect(host.getByTestId("going")).toHaveText("2 confirmed");
  });

  await test.step("10. calendar file lands on the right Manila time", async () => {
    const [download] = await Promise.all([a.waitForEvent("download"), a.getByRole("link", { name: "Add to calendar" }).click()]);
    expect(download.suggestedFilename()).toBe("game-ka.ics");
    const ics = readFileSync(await download.path(), "utf8");
    const { final } = await viewOf(a, slug);
    // Manila is UTC+8, so an evening plan falls on the same UTC day, eight hours earlier.
    const hour = String(final!.start / 60 - 8).padStart(2, "0");
    expect(ics).toContain(`DTSTART:${SUN.replaceAll("-", "")}T${hour}0000Z`);
    expect(ics).toContain("SUMMARY:Biyernes na!: Karaoke");
    expect(ics).not.toMatch(/SECRET|budget/i);
    await expect(a.getByRole("region", { name: "Final plan" })).toContainText(`${clock(final!.start).slice(0, -3)} to`);
    const card = await a.request.get(`/h/${slug}/card`);
    expect(card.headers()["content-type"]).toBe("image/png");
    expect((await card.body()).length).toBeGreaterThan(20_000);
  });

  await test.step("11. everything survives a reload", async () => {
    await Promise.all([host, a, b].map((p) => p.reload()));
    for (const page of [host, a, b]) await expect(page.getByTestId("going")).toHaveText("2 confirmed");
    await expect(a.getByRole("button", { name: "G ako!", pressed: true })).toBeVisible();
  });

  await test.step("reopening clears confirmations but keeps answers and votes", async () => {
    await host.getByRole("link", { name: "Manage" }).click();
    await host.getByRole("button", { name: "Reopen planning" }).click();
    await expect(a.getByTestId("plan").first()).toContainText("2 votes");
    await expect(a.getByTestId("replies")).toHaveText("3 of 3 replied");
  });
});
