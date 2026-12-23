import { mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { claimFolder, openEmbedded, openPostgres, type Db } from "@/lib/server/db";
import { DEMOS, ensureDemos, playAs } from "@/lib/server/demo";
import {
  claimOrganizer, createHangout, getPublicSummary, getView, join, leave, manage, rsvp, saveResponse, setInterest, vote,
} from "@/lib/server/hangouts";
import { createSessionRow } from "@/lib/server/session";
import { activityInputSchema, createHangoutSchema, scheduleKey, type CreateHangoutInput, type Prefs } from "@/lib/shared/schemas";
import { addDays, manilaDay } from "@/lib/shared/time";
import type { HangoutView } from "@/lib/shared/view";

let db: Db;
beforeAll(async () => {
  // The same suite runs against a real Postgres when TEST_DATABASE_URL is set.
  db = process.env.TEST_DATABASE_URL ? await openPostgres(process.env.TEST_DATABASE_URL) : await openEmbedded();
});
afterAll(() => db.close());

const session = async () => (await createSessionRow(db)).id;
const avatar = { id: "ube", color: "lime" } as const;
const D1 = addDays(manilaDay(), 10);
const D2 = addDays(manilaDay(), 11);
const act = (name: string, cost: number) => ({ name, category: "food" as const, cost, durationMin: 120, areas: ["makati" as const] });
const base: CreateHangoutInput = {
  title: "Test night", cover: "kainan", template: "custom", area: "makati", organizerName: "Host", organizerAvatar: avatar,
  dates: [D1, D2], windows: [{ label: "Evening", start: 1080, end: 1320 }], activities: [act("Dinner", 900), act("Coffee", 300)],
};
const prefsFor = (v: HangoutView, over: Partial<Prefs> = {}): Prefs => ({
  availability: Object.fromEntries(v.dates.map((d) => [d, Object.fromEntries(v.windows.map((w) => [w.id, "yes" as const]))])),
  budget: { max: null, hard: false }, likedCategories: [], ratings: {},
  travel: { from: null, maxMin: null, hard: false, preferredAreas: [] }, latestEnd: { at: null, hard: false },
  needs: { tags: [], note: "", hard: false, shareAnonymously: false }, commitment: "g", showMyAvailability: false, ...over,
});

async function setup(friends = 2, over: Partial<CreateHangoutInput> = {}, replies = true) {
  const host = await session();
  const { slug, organizerKey } = await createHangout(db, host, createHangoutSchema.parse({ ...base, ...over }));
  const people = [host];
  for (let i = 0; i < friends; i++) {
    const s = await session();
    await join(db, slug, s, { name: `Friend ${i}`, avatar });
    people.push(s);
  }
  const v = await getView(db, slug, host);
  if (replies) for (const s of people) await saveResponse(db, slug, s, prefsFor(v));
  return { slug, organizerKey, host, people, a: people[1]!, b: people[2]! };
}
const plansOf = (v: HangoutView) => (v.results?.board.state === "ready" ? v.results.board.plans : []);
const code = (c: string) => expect.objectContaining({ code: c });

describe("private answers", () => {
  it("returns budgets, notes and answers only to their owner", async () => {
    const { slug, host, a, b } = await setup(3);
    const v = await getView(db, slug, a);
    await saveResponse(db, slug, a, prefsFor(v, {
      budget: { max: 1800, hard: true }, needs: { tags: ["halal"], note: "SECRET-NOTE", hard: false, shareAnonymously: false },
    }));
    expect((await getView(db, slug, a)).me?.prefs?.budget).toEqual({ max: 1800, hard: true });
    for (const viewer of [host, b, null]) {
      const json = JSON.stringify(await getView(db, slug, viewer));
      expect(json).not.toContain("SECRET-NOTE");
      expect(json).not.toContain("1800");
    }
    expect((await getView(db, slug, b)).me?.prefs?.budget.max).toBeNull();
    expect((await getView(db, slug, host)).organizer).toMatchObject({ sharedNeeds: [], sharedNotes: [] });
  });
  it("passes needs to the organizer only, unnamed, once shared", async () => {
    const { slug, host, a, b } = await setup(2);
    const v = await getView(db, slug, a);
    await saveResponse(db, slug, a, prefsFor(v, { needs: { tags: ["halal"], note: "No pork please", hard: false, shareAnonymously: true } }));
    expect((await getView(db, slug, host)).organizer).toEqual({ isCreator: true, sharedNeeds: ["halal"], sharedNotes: ["No pork please"] });
    expect(JSON.stringify(await getView(db, slug, b))).not.toContain("No pork");
  });
  it("holds shared needs back until three people have replied", async () => {
    const { slug, host, a } = await setup(2, {}, false);
    const v = await getView(db, slug, a);
    await saveResponse(db, slug, a, prefsFor(v, { needs: { tags: ["halal"], note: "First reply", hard: false, shareAnonymously: true } }));
    expect((await getView(db, slug, host)).organizer).toMatchObject({ sharedNeeds: [], sharedNotes: [] });
  });
  it("shows a non-member the invite but no results", async () => {
    const { slug } = await setup(3);
    const v = await getView(db, slug, await session());
    expect(v).toMatchObject({ results: null, me: null, organizer: null, replies: 4 });
    expect(Object.keys(await getPublicSummary(db, slug)).sort()).toEqual(["cover", "description", "final", "hostName", "people", "slug", "status", "title"]);
  });
  it("never sends session ids or key hashes", async () => {
    const { slug, host, people, organizerKey } = await setup(2);
    const json = JSON.stringify(await getView(db, slug, host));
    for (const s of [...people, organizerKey, "hash", "session"]) expect(json).not.toContain(s);
  });
});

describe("identity", () => {
  it("treats a second join from one browser as the same person", async () => {
    const { slug, a } = await setup(2);
    const before = (await getView(db, slug, a)).people.length;
    await Promise.all([1, 2, 3].map((i) => join(db, slug, a, { name: `New name ${i}`, avatar })));
    const v = await getView(db, slug, a);
    expect(v.people).toHaveLength(before);
    expect(v.me?.name).toMatch(/^New name/);
  });
  it("gives a stranger with the same name nothing", async () => {
    const { slug } = await setup(2);
    const imposter = await session();
    await join(db, slug, imposter, { name: "Host", avatar });
    expect(await getView(db, slug, imposter)).toMatchObject({ organizer: null, me: { prefs: null } });
  });
  it("refuses people who haven't joined", async () => {
    const { slug, host } = await setup(2);
    const v = await getView(db, slug, host);
    const outsider = await session();
    const key = plansOf(v)[0]!.key;
    for (const s of [outsider, null]) {
      await expect(saveResponse(db, slug, s, prefsFor(v))).rejects.toEqual(code("forbidden"));
      await expect(vote(db, slug, s, key)).rejects.toEqual(code("forbidden"));
    }
  });
  it("erases a person's answers when they leave", async () => {
    const { slug, a, host } = await setup(3);
    await leave(db, slug, a);
    expect(await getView(db, slug, a)).toMatchObject({ me: null, replies: 3 });
    await expect(leave(db, slug, host)).rejects.toEqual(code("locked"));
  });
});

describe("organizer rights", () => {
  it("blocks every organizer action for participants and strangers", async () => {
    const { slug, a, host } = await setup(2);
    const v = await getView(db, slug, host);
    const activity = activityInputSchema.parse(act("Sneaky", 100));
    for (const s of [a, await session(), null]) {
      for (const input of [
        { action: "addActivity", activity }, { action: "removeActivity", activityId: v.activities[0]!.id },
        { action: "setSchedule", dates: v.dates, windows: v.windows, basedOn: "" }, { action: "setDeadline", deadlineDay: null },
        { action: "close" }, { action: "reopen" }, { action: "cancel" }, { action: "rotateOrganizerKey" },
        { action: "removeParticipant", participantId: v.people[1]!.id },
        { action: "finalize", planKey: plansOf(v)[0]!.key, planRev: v.planRev, venue: "", note: "" },
      ] as const) await expect(manage(db, slug, s, input)).rejects.toEqual(code("forbidden"));
    }
    expect((await getView(db, slug, host)).version).toBe(v.version);
  });
  it("grants rights through the key only, and rotation revokes others but never the creator", async () => {
    const { slug, host, organizerKey } = await setup(2);
    const other = await session();
    await expect(claimOrganizer(db, slug, other, "x".repeat(43))).rejects.toEqual(code("forbidden"));
    await expect(claimOrganizer(db, slug, other, slug)).rejects.toEqual(code("forbidden"));
    await claimOrganizer(db, slug, other, organizerKey);
    expect((await getView(db, slug, other)).organizer?.isCreator).toBe(false);
    await expect(manage(db, slug, other, { action: "rotateOrganizerKey" })).rejects.toEqual(code("forbidden"));
    const { organizerKey: fresh } = await manage(db, slug, host, { action: "rotateOrganizerKey" });
    expect(fresh).not.toBe(organizerKey);
    expect((await getView(db, slug, other)).organizer).toBeNull();
    expect((await getView(db, slug, host)).organizer?.isCreator).toBe(true);
    await expect(claimOrganizer(db, slug, other, organizerKey)).rejects.toEqual(code("forbidden"));
  });
  it("caps options added after replies start", async () => {
    const { slug, host } = await setup(2);
    const add = async (cost: number) => {
      await manage(db, slug, host, { action: "addActivity", activity: activityInputSchema.parse(act("Probe", cost)) });
      const probe = (await getView(db, slug, host)).activities.at(-1)!;
      await manage(db, slug, host, { action: "removeActivity", activityId: probe.id });
    };
    for (let i = 0; i < 6; i++) await add(500 + i * 50);
    await expect(add(2000)).rejects.toEqual(code("locked"));
  });
});

describe("votes", () => {
  it("keeps one vote per person under rapid, concurrent voting", async () => {
    const { slug, a, b } = await setup(2);
    const [p1, p2] = plansOf(await getView(db, slug, a));
    await Promise.all([p1!, p2!, p1!, p2!, p1!].map((p) => vote(db, slug, a, p.key)));
    await vote(db, slug, b, p1!.key);
    let v = await getView(db, slug, a);
    expect(v.results!.votesCast).toBe(2);
    expect(Object.values(v.results!.votes).reduce((x, y) => x + y)).toBe(2);
    await vote(db, slug, a, p2!.key);
    v = await getView(db, slug, a);
    expect(v.results!.votes).toEqual({ [p1!.key]: 1, [p2!.key]: 1 });
    await vote(db, slug, a, null);
    expect((await getView(db, slug, a)).results!.votesCast).toBe(1);
  });
  it("only accepts plans on the board", async () => {
    const { slug, a } = await setup(2);
    const plan = plansOf(await getView(db, slug, a))[0]!;
    await expect(vote(db, slug, a, plan.key.replace(/~\d+$/, "~1200"))).rejects.toEqual(code("conflict"));
  });
  it("keeps interest separate from votes and idempotent", async () => {
    const { slug, a } = await setup(2);
    const key = plansOf(await getView(db, slug, a))[0]!.key;
    await setInterest(db, slug, a, key, true);
    await setInterest(db, slug, a, key, true);
    expect((await getView(db, slug, a)).results).toMatchObject({ interested: { [key]: 1 }, votesCast: 0 });
  });
  it("drops votes for an activity that was removed", async () => {
    const { slug, a, host } = await setup(2);
    const plan = plansOf(await getView(db, slug, a))[0]!;
    await vote(db, slug, a, plan.key);
    await manage(db, slug, host, { action: "removeActivity", activityId: plan.activityId });
    expect((await getView(db, slug, a)).me!.vote).toBeNull();
  });
});

describe("finalizing", () => {
  const finalize = async (slug: string, s: string, planRev?: number) => {
    const v = await getView(db, slug, s);
    return manage(db, slug, s, { action: "finalize", planKey: plansOf(v)[0]!.key, planRev: planRev ?? v.planRev, venue: "Corner table", note: "" });
  };
  it("locks replies and votes, and opens RSVPs", async () => {
    const { slug, host, a, b } = await setup(2);
    const v = await getView(db, slug, a);
    const key = plansOf(v)[0]!.key;
    await finalize(slug, host);
    await expect(saveResponse(db, slug, a, prefsFor(v))).rejects.toEqual(code("locked"));
    await expect(vote(db, slug, a, key)).rejects.toEqual(code("locked"));
    const { final } = await getView(db, slug, a);
    expect(final).toMatchObject({ venue: "Corner table", going: [], declined: 0 });
    const { finalizedAt } = final!;
    await Promise.all([rsvp(db, slug, a, { status: "going", finalizedAt }), rsvp(db, slug, b, { status: "declined", finalizedAt }), rsvp(db, slug, a, { status: "going", finalizedAt })]);
    expect((await getView(db, slug, host)).final).toMatchObject({ going: [{ name: "Friend 0" }], declined: 1 });
  });
  it("lets only one of two simultaneous finalizations win", async () => {
    const { slug, host } = await setup(2);
    const results = await Promise.allSettled([finalize(slug, host), finalize(slug, host)]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
  });
  it("refuses to finalize from an outdated screen", async () => {
    const { slug, host, a } = await setup(2);
    const old = await getView(db, slug, host);
    await saveResponse(db, slug, a, prefsFor(old, { budget: { max: 300, hard: true } }));
    await expect(finalize(slug, host, old.planRev)).rejects.toEqual(code("conflict"));
    await finalize(slug, host);
  });
  it("clears confirmations on reopen and rejects an RSVP meant for the old plan", async () => {
    const { slug, host, a } = await setup(2);
    await finalize(slug, host);
    const { finalizedAt } = (await getView(db, slug, a)).final!;
    await rsvp(db, slug, a, { status: "going", finalizedAt });
    await manage(db, slug, host, { action: "reopen" });
    expect(await getView(db, slug, a)).toMatchObject({ status: "open", final: null, repliesOpen: true, replies: 3 });
    await finalize(slug, host);
    expect((await getView(db, slug, a)).me!.rsvp).toBeNull();
    await expect(rsvp(db, slug, a, { status: "going", finalizedAt })).rejects.toEqual(code("conflict"));
  });
  it("closes, cancels and reopens", async () => {
    const { slug, host, a } = await setup(2);
    const v = await getView(db, slug, a);
    await manage(db, slug, host, { action: "close" });
    await expect(saveResponse(db, slug, a, prefsFor(v))).rejects.toEqual(code("locked"));
    await vote(db, slug, a, plansOf(v)[0]!.key);
    await manage(db, slug, host, { action: "cancel" });
    await expect(join(db, slug, await session(), { name: "Late", avatar })).rejects.toEqual(code("locked"));
    await manage(db, slug, host, { action: "reopen" });
    expect((await getView(db, slug, a)).status).toBe("open");
  });
});

describe("schedule and options", () => {
  it("treats a changed time range as new instead of reusing old answers", async () => {
    const { slug, host, a } = await setup(2);
    const old = await getView(db, slug, host);
    await manage(db, slug, host, { action: "setSchedule", basedOn: scheduleKey(old.dates, old.windows), dates: [D1], windows: [{ id: "t1110x1320", label: "Evening", start: 1110, end: 1320 }] });
    const v = await getView(db, slug, a);
    expect(v.me!.needsUpdate).toBe(true);
    expect(v.results!.board).toMatchObject({ state: "impossible", closest: null });
  });
  it("keeps an option unanswered when it was added while someone was still filling in the form", async () => {
    const { slug, host, a } = await setup(2);
    const old = await getView(db, slug, a);
    const D3 = addDays(D2, 1);
    await manage(db, slug, host, { action: "addActivity", activity: activityInputSchema.parse(act("New thing", 400)) });
    await manage(db, slug, host, { action: "setSchedule", basedOn: scheduleKey(old.dates, old.windows), dates: [D1, D2, D3], windows: old.windows });
    await saveResponse(db, slug, a, prefsFor(old, { ratings: Object.fromEntries(old.activities.map((x) => [x.id, "love" as const])) }));
    let v = await getView(db, slug, a);
    const added = v.activities.at(-1)!.id;
    expect(v.me).toMatchObject({ needsUpdate: true, prefs: { availability: { [D3]: {} } } });
    expect(v.me!.prefs!.ratings).not.toHaveProperty(added);
    await saveResponse(db, slug, a, prefsFor(v, { ratings: Object.fromEntries(v.activities.map((x) => [x.id, "ok" as const])) }));
    v = await getView(db, slug, a);
    expect(v.me!.needsUpdate).toBe(false);
  });
  it("refuses a schedule edit that started from an older schedule", async () => {
    const { slug, host } = await setup(0, {}, false);
    const old = await getView(db, slug, host);
    const basedOn = scheduleKey(old.dates, old.windows);
    const D3 = addDays(D2, 1);
    await manage(db, slug, host, { action: "setSchedule", basedOn, dates: [D1, D2, D3], windows: old.windows });
    expect((await getView(db, slug, host)).deadlineAt).toBeNull();
    await expect(manage(db, slug, host, { action: "setSchedule", basedOn, dates: [D1], windows: old.windows })).rejects.toEqual(code("conflict"));
    expect((await getView(db, slug, host)).dates).toEqual([D1, D2, D3]);
  });
  it("never leaves the deadline after the last date", async () => {
    const { slug, host } = await setup(0, {}, false);
    const old = await getView(db, slug, host);
    await expect(manage(db, slug, host, { action: "setDeadline", deadlineDay: addDays(D2, 1) })).rejects.toEqual(code("invalid"));
    await manage(db, slug, host, { action: "setDeadline", deadlineDay: D2 });
    await manage(db, slug, host, { action: "setSchedule", basedOn: scheduleKey(old.dates, old.windows), dates: [D1], windows: old.windows });
    expect(manilaDay(new Date((await getView(db, slug, host)).deadlineAt!))).toBe(D1);
  });
  it("stops replies after the deadline and allows them after reopening", async () => {
    const { slug, host, a } = await setup(2);
    const v = await getView(db, slug, a);
    await db.query("update gameka.hangouts set deadline_at = now() - interval '1 minute' where slug = $1", [slug]);
    await expect(saveResponse(db, slug, a, prefsFor(v))).rejects.toEqual(code("locked"));
    await manage(db, slug, host, { action: "reopen" });
    await saveResponse(db, slug, a, prefsFor(v));
  });
  it("rejects past dates and activities that can't fit", async () => {
    const host = await session();
    const make = (over: Partial<CreateHangoutInput>) => createHangout(db, host, createHangoutSchema.parse({ ...base, ...over }));
    await expect(make({ dates: [addDays(manilaDay(), -1)] })).rejects.toEqual(code("invalid"));
    await expect(make({ activities: [{ ...act("Marathon", 0), durationMin: 600 }] })).rejects.toEqual(code("invalid"));
    await expect(make({ deadlineDay: addDays(D2, 1) })).rejects.toEqual(code("invalid"));
  });
  it("reads dates back exactly as stored", async () => {
    const { slug, host } = await setup(0, {}, false);
    expect((await getView(db, slug, host)).dates).toEqual([D1, D2]);
  });
});

describe("database access", () => {
  it("lets one process at a time use a data folder and recovers from a crash", () => {
    const parent = mkdtempSync(path.join(tmpdir(), "gameka-"));
    const dir = path.join(parent, "pg");
    const markers = () => readdirSync(parent).filter((f) => f.startsWith("pg.lock-") && f !== "pg.lock-backup");
    const backupKept = () => readdirSync(parent).includes("pg.lock-backup");
    writeFileSync(path.join(parent, "pg.lock-999999"), "");
    writeFileSync(path.join(parent, "pg.lock-backup"), "mine");
    claimFolder(dir);
    expect(markers()).toEqual([`pg.lock-${process.pid}`]);
    // The parent process is alive, so it stands in for a second server.
    expect(() => claimFolder(dir, process.ppid)).toThrow(/already open/);
    expect(backupKept()).toBe(true);
    expect(markers()).toEqual([`pg.lock-${process.pid}`]);
  });
  it("gives Supabase's public roles nothing", async () => {
    await db.tx(async (tx) => {
      await tx.query("reset role");
      for (const role of ["anon", "authenticated"]) {
        await tx.query(`do $$ begin if not exists (select 1 from pg_roles where rolname = '${role}') then create role ${role}; end if; end $$`);
        const [r] = await tx.query<{ n: number }>(
          `select count(*)::int as n from pg_class c where c.relnamespace = 'gameka'::regnamespace and c.relkind = 'r' and
             (has_table_privilege('${role}', c.oid, 'select') or has_table_privilege('${role}', c.oid, 'insert'))`);
        expect(r!.n).toBe(0);
        const [s] = await tx.query<{ ok: boolean }>(`select has_schema_privilege('${role}', 'gameka', 'usage') as ok`);
        expect(s!.ok).toBe(false);
      }
      const [open] = await tx.query<{ n: number }>("select count(*)::int as n from pg_tables where schemaname = 'gameka' and not rowsecurity");
      expect(open!.n).toBe(0);
      await tx.query("set role gameka_app");
    });
  });
  it("announces changes with a version number only", async () => {
    const { slug, a } = await setup(2);
    const seen: string[] = [];
    await db.listen("gameka", (m) => seen.push(m));
    await join(db, slug, a, { name: "Ping", avatar });
    await expect.poll(() => seen.length).toBeGreaterThan(0);
    expect(seen.at(-1)).toMatch(/^[0-9a-f-]{36}:\d+$/);
  });
});

describe("demo hangouts", () => {
  it("seeds three full, future events and can reset them", async () => {
    await ensureDemos(db, true);
    const views = await Promise.all(DEMOS.map((d) => getView(db, d.slug, null)));
    expect(views.map((v) => v.people.length)).toEqual([8, 10, 12]);
    for (const v of views) expect(v.dates.every((d) => d > manilaDay())).toBe(true);
    expect(views[2]).toMatchObject({ status: "finalized" });
    expect(views[2]!.final!.going.length).toBeGreaterThanOrEqual(6);
  });
  it("shows three distinct plans and real suggestions", async () => {
    for (const d of DEMOS.slice(0, 2)) {
      const me = await session();
      const invite = await getView(db, d.slug, null);
      await playAs(db, d.slug, me, invite.people[1]!.id);
      const v = await getView(db, d.slug, me);
      expect(new Set(plansOf(v).slice(0, 3).map((p) => p.activityId)).size).toBe(3);
      const board = v.results!.board;
      expect(board.state === "ready" && board.suggestions.length).toBeGreaterThan(0);
    }
  });
  it("moves organizer rights with the host character and refuses real hangouts", async () => {
    const me = await session();
    const { slug } = DEMOS[0];
    const v = await getView(db, slug, null);
    await playAs(db, slug, me, v.people.find((p) => p.isOrganizer)!.id);
    expect((await getView(db, slug, me)).organizer).not.toBeNull();
    await playAs(db, slug, me, v.people.find((p) => !p.isOrganizer)!.id);
    expect(await getView(db, slug, me)).toMatchObject({ organizer: null });
    expect((await getView(db, slug, me)).people).toHaveLength(8);
    const real = await setup(1);
    const target = (await getView(db, real.slug, real.host)).people[0]!.id;
    await expect(playAs(db, real.slug, me, target)).rejects.toEqual(code("not_found"));
  });
});
