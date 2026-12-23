import "server-only";
import {
  MIN_REPLIES, buildBoard, buildHeatmap, generateCandidates, longestStretch, type EngineEvent,
} from "@/lib/engine";
import type { AreaId, Category, CoverId, Need } from "@/lib/shared/catalog";
import { scheduleKey } from "@/lib/shared/schemas";
import type {
  ActivityInput, Avatar, Prefs, TimeWindow, createHangoutSchema, joinSchema, manageSchema, rsvpSchema,
} from "@/lib/shared/schemas";
import { addDays, manilaDay, manilaInstant, type Day } from "@/lib/shared/time";
import type { ActivityView, FinalPlan, HangoutView, PersonView, Status } from "@/lib/shared/view";
import type { z } from "zod";
import type { Db, Tx } from "./db";
import { AppError } from "./errors";
import { hashToken, newToken } from "./session";

/** All reads and writes for a hangout. Every function takes the database and the caller's session id explicitly. */

const MAX_PEOPLE = 50;
const MAX_ACTIVITIES = 8;
/** Lifetime cap on options added once replies exist, so prices can't be used to feel out budgets. */
const MAX_LATE_OPTIONS = 6;

type HangoutRow = {
  id: string; slug: string; title: string; description: string; cover: CoverId; area: AreaId; windows: TimeWindow[];
  min_attendance: number; deadline_at: Date | null; allow_names: boolean; status: Status; final_plan: FinalPlan | null;
  version: number; plan_rev: number; late_options: number; is_demo: boolean; organizer_key_hash: string;
};
type ParticipantRow = { id: string; session_id: string; name: string; avatar: Avatar; is_organizer: boolean };
type ActivityRow = {
  id: string; name: string; category: Category; cost: number; duration_min: number; areas: AreaId[]; venue: string; supports: Need[];
};

const HANGOUT_COLS = `id, slug, title, description, cover, area, windows, min_attendance, deadline_at, allow_names, status,
  final_plan, version, plan_rev, late_options, is_demo, organizer_key_hash`;

async function findHangout(tx: Tx, slug: string, lock = false): Promise<HangoutRow> {
  const [row] = slug.length > 64 ? [] : await tx.query<HangoutRow>(
    `select ${HANGOUT_COLS} from gameka.hangouts where slug = $1 ${lock ? "for update" : ""}`, [slug]);
  if (!row) throw new AppError("not_found", "We couldn't find that hangout. Ask for the link again.");
  return row;
}

async function loadOptions(tx: Tx, h: HangoutRow): Promise<{ dates: Day[]; activities: ActivityView[] }> {
  const dates = await tx.query<{ day: Day }>("select day from gameka.candidate_dates where hangout_id = $1 order by day", [h.id]);
  const activities = await tx.query<ActivityRow>(
    `select id, name, category, cost, duration_min, areas, venue, supports from gameka.activities where hangout_id = $1 order by position`, [h.id]);
  return {
    dates: dates.map((d) => d.day),
    activities: activities.map(({ duration_min, ...a }) => ({ ...a, durationMin: duration_min })),
  };
}

const engineEvent = (h: HangoutRow, o: { dates: Day[]; activities: ActivityView[] }): EngineEvent => ({
  dates: o.dates,
  windows: h.windows,
  activities: o.activities,
  minAttendance: h.min_attendance,
  // Times that already passed can't be recommended or finalized.
  after: new Date(),
});

const repliesOpen = (h: HangoutRow) => h.status === "open" && (!h.deadline_at || h.deadline_at.getTime() > Date.now());

async function loadGroup(tx: Tx, h: HangoutRow) {
  const people = await tx.query<ParticipantRow>(
    "select id, session_id, name, avatar, is_organizer from gameka.participants where hangout_id = $1 order by joined_at, id", [h.id]);
  const responses = await tx.query<{ participant_id: string; prefs: Prefs }>(
    "select participant_id, prefs from gameka.responses where hangout_id = $1 order by participant_id", [h.id]);
  const votes = await tx.query<{ participant_id: string; plan_key: string }>(
    "select participant_id, plan_key from gameka.votes where hangout_id = $1", [h.id]);
  return { people, responses, votes };
}

const tally = (rows: { plan_key: string }[]) => {
  const out: Record<string, number> = {};
  for (const r of rows) out[r.plan_key] = (out[r.plan_key] ?? 0) + 1;
  return out;
};

function boardFor(h: HangoutRow, options: Awaited<ReturnType<typeof loadOptions>>, group: Awaited<ReturnType<typeof loadGroup>>) {
  const votes = tally(group.votes);
  const board = buildBoard({
    event: engineEvent(h, options),
    people: group.responses,
    joined: group.people.length,
    votedKeys: Object.keys(votes).sort((a, b) => votes[b]! - votes[a]! || a.localeCompare(b)),
  });
  return { board, votes };
}

/* ---------- Reading ---------- */

/** Builds the page for exactly one viewer. Raw answers never leave this function except the viewer's own. */
export async function getView(db: Db, slug: string, sessionId: string | null): Promise<HangoutView> {
  // One transaction, so the version always matches the data next to it.
  return db.tx(async (tx) => {
    await tx.query("set transaction isolation level repeatable read");
    const h = await findHangout(tx, slug);
    const options = await loadOptions(tx, h);
    const group = await loadGroup(tx, h);
    const interests = await tx.query<{ participant_id: string; plan_key: string }>(
      "select participant_id, plan_key from gameka.interests where hangout_id = $1", [h.id]);
    const attendance = await tx.query<{ participant_id: string; status: "going" | "declined" }>(
      "select participant_id, status from gameka.attendance where hangout_id = $1 order by updated_at", [h.id]);
    const [grant] = sessionId
      ? await tx.query<{ is_creator: boolean }>("select is_creator from gameka.organizers where hangout_id = $1 and session_id = $2", [h.id, sessionId])
      : [];

    const person = ({ id, name, avatar, is_organizer }: ParticipantRow): PersonView => ({ id, name, avatar, isOrganizer: is_organizer });
    const mine = sessionId ? group.people.find((p) => p.session_id === sessionId) : undefined;
    const prefs = mine ? (group.responses.find((r) => r.participant_id === mine.id)?.prefs ?? null) : null;
    const member = Boolean(mine || grant);
    const { board, votes } = boardFor(h, options, group);

    return {
      slug: h.slug,
      version: h.version,
      planRev: h.plan_rev,
      isDemo: h.is_demo,
      title: h.title,
      description: h.description,
      cover: h.cover,
      area: h.area,
      hostName: group.people.find((p) => p.is_organizer)?.name ?? "Your friend",
      status: h.status,
      repliesOpen: repliesOpen(h),
      deadlineAt: h.deadline_at?.toISOString() ?? null,
      minAttendance: h.min_attendance,
      allowNames: h.allow_names,
      dates: options.dates,
      windows: h.windows,
      activities: options.activities,
      people: group.people.map(person),
      replies: group.responses.length,
      final: h.final_plan && {
        ...h.final_plan,
        going: attendance.filter((a) => a.status === "going").flatMap((a) => group.people.filter((p) => p.id === a.participant_id).map(person)),
        declined: attendance.filter((a) => a.status === "declined").length,
      },
      me: mine
        ? {
            id: mine.id,
            name: mine.name,
            avatar: mine.avatar,
            prefs,
            needsUpdate: Boolean(prefs) && (
              options.dates.some((d) => h.windows.some((w) => !prefs!.availability[d]?.[w.id])) ||
              options.activities.some((a) => !prefs!.ratings[a.id])),
            vote: group.votes.find((v) => v.participant_id === mine.id)?.plan_key ?? null,
            interested: interests.filter((i) => i.participant_id === mine.id).map((i) => i.plan_key),
            rsvp: attendance.find((a) => a.participant_id === mine.id)?.status ?? null,
          }
        : null,
      results: member
        ? {
            board,
            votes,
            votesCast: group.votes.length,
            interested: tally(interests),
            heatmap: buildHeatmap(
              options.dates, h.windows,
              group.responses.map((r) => {
                const p = group.people.find((x) => x.id === r.participant_id)!;
                return { id: p.id, name: p.name, avatar: p.avatar, prefs: r.prefs };
              }),
              h.allow_names,
            ),
          }
        : null,
      organizer: grant ? { isCreator: grant.is_creator, ...sharedNeeds(group.responses) } : null,
    };
  });
}

/** Only what people chose to pass on, without names or counts, sorted so order says nothing. Held back until enough replies are in. */
function sharedNeeds(responses: { prefs: Prefs }[]): { sharedNeeds: Need[]; sharedNotes: string[] } {
  if (responses.length < MIN_REPLIES) return { sharedNeeds: [], sharedNotes: [] };
  const shared = responses.filter((r) => r.prefs.needs.shareAnonymously);
  return {
    sharedNeeds: [...new Set(shared.flatMap((r) => r.prefs.needs.tags))].sort(),
    sharedNotes: [...new Set(shared.map((r) => r.prefs.needs.note).filter(Boolean))].sort(),
  };
}

export async function getVersion(db: Db, slug: string): Promise<{ id: string; version: number }> {
  const h = await findHangout(db, slug);
  return { id: h.id, version: h.version };
}

/** What anyone with the link may see in a preview image, card or calendar file. */
export async function getPublicSummary(db: Db, slug: string) {
  const v = await getView(db, slug, null);
  return { slug: v.slug, title: v.title, description: v.description, cover: v.cover, hostName: v.hostName, status: v.status, final: v.final, people: v.people };
}

export type MyHangout = { slug: string; title: string; cover: CoverId; status: Status; people: number; replies: number; is_organizer: boolean };
export async function listMine(db: Db, sessionId: string): Promise<MyHangout[]> {
  return db.query<MyHangout>(
    `select h.slug, h.title, h.cover, h.status,
       (select count(*)::int from gameka.participants p where p.hangout_id = h.id) as people,
       (select count(*)::int from gameka.responses r where r.hangout_id = h.id) as replies,
       exists (select 1 from gameka.organizers o where o.hangout_id = h.id and o.session_id = $1) as is_organizer
     from gameka.hangouts h
     where exists (select 1 from gameka.participants p where p.hangout_id = h.id and p.session_id = $1)
        or exists (select 1 from gameka.organizers o where o.hangout_id = h.id and o.session_id = $1)
     order by h.updated_at desc limit 12`, [sessionId]);
}

/* ---------- Writing ---------- */

const bump = (tx: Tx, id: string, plansChanged: boolean) =>
  tx.query(`update gameka.hangouts set version = version + 1, plan_rev = plan_rev + $2, updated_at = now() where id = $1`, [id, plansChanged ? 1 : 0]);

/** Locks the hangout for the whole change, so two people acting at once are handled one after the other. */
function change<T>(db: Db, slug: string, fn: (tx: Tx, h: HangoutRow) => Promise<{ plansChanged: boolean; result: T } | null>): Promise<T | null> {
  return db.tx(async (tx) => {
    const h = await findHangout(tx, slug, true);
    const out = await fn(tx, h);
    if (!out) return null;
    await bump(tx, h.id, out.plansChanged);
    return out.result;
  });
}

async function requireParticipant(tx: Tx, h: HangoutRow, sessionId: string | null): Promise<string> {
  const [row] = sessionId
    ? await tx.query<{ id: string }>("select id from gameka.participants where hangout_id = $1 and session_id = $2", [h.id, sessionId])
    : [];
  if (!row) throw new AppError("forbidden", "Join the hangout first.");
  return row.id;
}

async function requireOrganizer(tx: Tx, h: HangoutRow, sessionId: string | null): Promise<{ is_creator: boolean }> {
  const [row] = sessionId
    ? await tx.query<{ is_creator: boolean }>("select is_creator from gameka.organizers where hangout_id = $1 and session_id = $2", [h.id, sessionId])
    : [];
  if (!row) throw new AppError("forbidden", "Only the organizer can do that. Open your organizer link on this browser.");
  return row;
}

function checkDates(dates: Day[], existing: Day[] = []) {
  const today = manilaDay();
  const last = addDays(today, 366);
  for (const d of dates) {
    if (existing.includes(d)) continue;
    if (d < today) throw new AppError("invalid", "One of those dates has already passed.", "dates");
    if (d > last) throw new AppError("invalid", "Pick dates within the next year.", "dates");
  }
}

function checkFits(activities: { name: string; durationMin: number }[], windows: TimeWindow[]) {
  const longest = longestStretch(windows);
  const tooLong = activities.find((a) => a.durationMin > longest);
  if (tooLong) {
    throw new AppError("invalid", `${tooLong.name} is longer than any time range you picked. Shorten it or add a time range next to one you have.`, "activities");
  }
}

const endOfDay = (day: Day) => manilaInstant(day, 24 * 60 - 1).toISOString();
function deadlineInstant(day: Day | null, dates: Day[]): string | null {
  if (!day) return null;
  if (day < manilaDay()) throw new AppError("invalid", "The reply deadline has already passed.", "deadlineDay");
  if (day > dates.at(-1)!) throw new AppError("invalid", "Set the reply deadline on or before your last date.", "deadlineDay");
  return endOfDay(day);
}

const insertActivity = (tx: Tx, hangoutId: string, a: ActivityInput, position: number) =>
  tx.query<{ id: string }>(
    `insert into gameka.activities (hangout_id, name, category, cost, duration_min, areas, venue, supports, position)
     values ($1, $2, $3, $4, $5, $6::jsonb, $7, $8::jsonb, $9) returning id`,
    [hangoutId, a.name, a.category, a.cost, a.durationMin, JSON.stringify(a.areas), a.venue, JSON.stringify(a.supports), position]);

const insertDates = (tx: Tx, hangoutId: string, dates: Day[]) =>
  tx.query(`insert into gameka.candidate_dates (hangout_id, day)
    select $1, d::date from jsonb_array_elements_text($2::jsonb) d on conflict do nothing`, [hangoutId, JSON.stringify(dates)]);

export type CreateOptions = { slug?: string; isDemo?: boolean };

export async function createHangout(db: Db, sessionId: string, input: z.output<typeof createHangoutSchema>, opts: CreateOptions = {}) {
  checkDates(input.dates);
  checkFits(input.activities, input.windows);
  const deadline = deadlineInstant(input.deadlineDay, input.dates);
  const slug = opts.slug ?? newToken(16);
  const organizerKey = newToken(32);
  return db.tx(async (tx) => {
    const [h] = await tx.query<{ id: string }>(
      `insert into gameka.hangouts (slug, organizer_key_hash, title, description, cover, template, area, windows, min_attendance, deadline_at, allow_names, is_demo)
       values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12) returning id`,
      [slug, hashToken(organizerKey), input.title, input.description, input.cover, input.template, input.area,
        JSON.stringify(input.windows), input.minAttendance, deadline, input.allowNames, opts.isDemo ?? false]);
    const id = h!.id;
    await insertDates(tx, id, input.dates);
    const activityIds: string[] = [];
    for (const [i, a] of input.activities.entries()) activityIds.push((await insertActivity(tx, id, a, i))[0]!.id);
    await tx.query("insert into gameka.organizers (hangout_id, session_id, is_creator) values ($1, $2, true)", [id, sessionId]);
    await tx.query(
      "insert into gameka.participants (hangout_id, session_id, name, avatar, is_organizer) values ($1, $2, $3, $4::jsonb, true)",
      [id, sessionId, input.organizerName, JSON.stringify(input.organizerAvatar)]);
    return { id, slug, organizerKey, activityIds };
  });
}

/** Joining again from the same browser updates your name and avatar. It never makes a second person. */
export async function join(db: Db, slug: string, sessionId: string, input: z.output<typeof joinSchema>) {
  return change(db, slug, async (tx, h) => {
    if (h.status === "cancelled") throw new AppError("locked", "This hangout was cancelled.");
    const [{ n, mine }] = (await tx.query<{ n: number; mine: number }>(
      "select count(*)::int as n, count(*) filter (where session_id = $2)::int as mine from gameka.participants where hangout_id = $1",
      [h.id, sessionId])) as [{ n: number; mine: number }];
    if (!mine && n >= MAX_PEOPLE) throw new AppError("locked", `This hangout is full at ${MAX_PEOPLE} people.`);
    const [p] = await tx.query<{ id: string }>(
      `insert into gameka.participants (hangout_id, session_id, name, avatar) values ($1, $2, $3, $4::jsonb)
       on conflict (hangout_id, session_id) do update set name = excluded.name, avatar = excluded.avatar returning id`,
      [h.id, sessionId, input.name, JSON.stringify(input.avatar)]);
    return { plansChanged: false, result: { participantId: p!.id } };
  });
}

/** Removes the person and, by cascade, everything they submitted. */
export async function leave(db: Db, slug: string, sessionId: string | null) {
  return change(db, slug, async (tx, h) => {
    const id = await requireParticipant(tx, h, sessionId);
    const [p] = await tx.query<{ is_organizer: boolean }>("select is_organizer from gameka.participants where id = $1", [id]);
    if (p!.is_organizer) throw new AppError("locked", "You're hosting, so you can't leave. You can cancel the hangout instead.");
    await tx.query("delete from gameka.participants where id = $1", [id]);
    return { plansChanged: true, result: null };
  });
}

export async function saveResponse(db: Db, slug: string, sessionId: string | null, prefs: Prefs) {
  return change(db, slug, async (tx, h) => {
    const id = await requireParticipant(tx, h, sessionId);
    if (!repliesOpen(h)) throw new AppError("locked", "Replies are closed for this hangout. Ask the organizer to reopen it.");
    const options = await loadOptions(tx, h);
    // Keep only answers about options that exist. Anything they weren't shown stays unanswered, so they get asked about it.
    const pick = <T,>(from: Record<string, T> | undefined, ids: string[]) =>
      Object.fromEntries(ids.flatMap((id) => (from?.[id] === undefined ? [] : [[id, from[id]] as [string, T]])));
    const clean: Prefs = {
      ...prefs,
      availability: Object.fromEntries(options.dates.map((d) => [d, pick(prefs.availability[d], h.windows.map((w) => w.id))])),
      ratings: pick(prefs.ratings, options.activities.map((a) => a.id)),
    };
    await tx.query(
      `insert into gameka.responses (participant_id, hangout_id, prefs) values ($1, $2, $3::jsonb)
       on conflict (participant_id) do update set prefs = excluded.prefs, updated_at = now()`,
      [id, h.id, JSON.stringify(clean)]);
    return { plansChanged: true, result: null };
  });
}

function assertVotingOpen(h: HangoutRow) {
  if (h.status !== "open" && h.status !== "closed") throw new AppError("locked", "Voting has ended for this hangout.");
}

/** Only plans on the board can be voted on, so votes can't be used to look up other combinations. */
async function assertOnBoard(tx: Tx, h: HangoutRow, planKey: string) {
  const { board } = boardFor(h, await loadOptions(tx, h), await loadGroup(tx, h));
  const plans = board.state === "ready" ? board.plans : board.state === "impossible" && board.closest ? [board.closest] : [];
  if (!plans.some((p) => p.key === planKey)) {
    throw new AppError("conflict", "The plans just changed. Here's the latest, so pick again.");
  }
}

export async function vote(db: Db, slug: string, sessionId: string | null, planKey: string | null) {
  return change(db, slug, async (tx, h) => {
    const id = await requireParticipant(tx, h, sessionId);
    assertVotingOpen(h);
    if (planKey) {
      await assertOnBoard(tx, h, planKey);
      await tx.query(
        `insert into gameka.votes (participant_id, hangout_id, plan_key) values ($1, $2, $3)
         on conflict (participant_id) do update set plan_key = excluded.plan_key, updated_at = now()`, [id, h.id, planKey]);
    } else await tx.query("delete from gameka.votes where participant_id = $1", [id]);
    return { plansChanged: false, result: null };
  });
}

export async function setInterest(db: Db, slug: string, sessionId: string | null, planKey: string, interested: boolean) {
  return change(db, slug, async (tx, h) => {
    const id = await requireParticipant(tx, h, sessionId);
    assertVotingOpen(h);
    if (interested) {
      await assertOnBoard(tx, h, planKey);
      await tx.query("insert into gameka.interests (participant_id, hangout_id, plan_key) values ($1, $2, $3) on conflict do nothing", [id, h.id, planKey]);
    } else await tx.query("delete from gameka.interests where participant_id = $1 and plan_key = $2", [id, planKey]);
    return { plansChanged: false, result: null };
  });
}

export async function rsvp(db: Db, slug: string, sessionId: string | null, input: z.output<typeof rsvpSchema>) {
  return change(db, slug, async (tx, h) => {
    const id = await requireParticipant(tx, h, sessionId);
    if (h.status !== "finalized" || !h.final_plan) throw new AppError("locked", "There's no final plan to answer yet.");
    // A confirmation belongs to one specific final plan, never to whatever replaced it.
    if (h.final_plan.finalizedAt !== input.finalizedAt) throw new AppError("conflict", "The final plan changed. Check it, then answer again.");
    await tx.query(
      `insert into gameka.attendance (participant_id, hangout_id, status) values ($1, $2, $3)
       on conflict (participant_id) do update set status = excluded.status, updated_at = now()`, [id, h.id, input.status]);
    return { plansChanged: false, result: null };
  });
}

/** Drops votes and interest for combinations that no longer exist. */
async function dropStaleVotes(tx: Tx, h: HangoutRow, windows = h.windows) {
  const options = await loadOptions(tx, h);
  const valid = JSON.stringify(generateCandidates({ ...options, windows, minAttendance: h.min_attendance }).map((c) => c.key));
  for (const table of ["votes", "interests"]) {
    await tx.query(`delete from gameka.${table} where hangout_id = $1 and plan_key not in (select jsonb_array_elements_text($2::jsonb))`, [h.id, valid]);
  }
}

export async function manage(db: Db, slug: string, sessionId: string | null, input: z.output<typeof manageSchema>): Promise<{ organizerKey?: string }> {
  const result = await change<{ organizerKey?: string }>(db, slug, async (tx, h) => {
    const { is_creator } = await requireOrganizer(tx, h, sessionId);
    const planning = () => {
      if (h.status !== "open" && h.status !== "closed") throw new AppError("locked", "Reopen planning before changing the options.");
    };
    const done = (plansChanged: boolean, r: { organizerKey?: string } = {}) => ({ plansChanged, result: r });

    switch (input.action) {
      case "addActivity": {
        planning();
        const { activities } = await loadOptions(tx, h);
        if (activities.length >= MAX_ACTIVITIES) throw new AppError("locked", `${MAX_ACTIVITIES} activities is the limit. Remove one first.`);
        checkFits([input.activity], h.windows);
        const [{ n }] = (await tx.query<{ n: number }>("select count(*)::int as n from gameka.responses where hangout_id = $1", [h.id])) as [{ n: number }];
        if (n > 0) {
          if (h.late_options >= MAX_LATE_OPTIONS) {
            throw new AppError("locked", `You've added ${MAX_LATE_OPTIONS} options since replies started, which is the limit. It keeps people's budgets private.`);
          }
          await tx.query("update gameka.hangouts set late_options = late_options + 1 where id = $1", [h.id]);
        }
        const [{ next }] = (await tx.query<{ next: number }>("select coalesce(max(position), -1)::int + 1 as next from gameka.activities where hangout_id = $1", [h.id])) as [{ next: number }];
        await insertActivity(tx, h.id, input.activity, next);
        return done(true);
      }
      case "removeActivity": {
        planning();
        const { activities } = await loadOptions(tx, h);
        if (!activities.some((a) => a.id === input.activityId)) throw new AppError("not_found", "That activity was already removed.");
        if (activities.length === 1) throw new AppError("locked", "Keep at least one activity. Add another before removing this one.");
        await tx.query("delete from gameka.activities where id = $1 and hangout_id = $2", [input.activityId, h.id]);
        await dropStaleVotes(tx, h);
        return done(true);
      }
      case "setSchedule": {
        planning();
        const { dates, activities } = await loadOptions(tx, h);
        if (input.basedOn !== scheduleKey(dates, h.windows)) {
          throw new AppError("conflict", "Another organizer just changed the dates or times. Check theirs first.");
        }
        checkDates(input.dates, dates);
        checkFits(activities, input.windows);
        await tx.query("delete from gameka.candidate_dates where hangout_id = $1", [h.id]);
        await insertDates(tx, h.id, input.dates);
        // Replies can't stay open past the last date.
        await tx.query("update gameka.hangouts set windows = $2::jsonb, deadline_at = case when deadline_at > $3::timestamptz then $3::timestamptz else deadline_at end where id = $1", [h.id, JSON.stringify(input.windows), endOfDay(input.dates.at(-1)!)]);
        await dropStaleVotes(tx, h, input.windows);
        return done(true);
      }
      case "setDeadline":
        planning();
        await tx.query("update gameka.hangouts set deadline_at = $2 where id = $1", [h.id, deadlineInstant(input.deadlineDay, (await loadOptions(tx, h)).dates)]);
        return done(false);
      case "close":
        if (h.status !== "open") throw new AppError("locked", "Replies are already closed.");
        await tx.query("update gameka.hangouts set status = 'closed' where id = $1", [h.id]);
        return done(false);
      case "reopen":
        if (repliesOpen(h)) throw new AppError("locked", "Planning is already open.");
        await tx.query("delete from gameka.attendance where hangout_id = $1", [h.id]);
        await tx.query(
          `update gameka.hangouts set status = 'open', final_plan = null,
             deadline_at = case when deadline_at < now() then null else deadline_at end where id = $1`, [h.id]);
        return done(true);
      case "cancel":
        if (h.status === "cancelled") throw new AppError("locked", "This hangout is already cancelled.");
        await tx.query("delete from gameka.attendance where hangout_id = $1", [h.id]);
        await tx.query("update gameka.hangouts set status = 'cancelled', final_plan = null where id = $1", [h.id]);
        return done(false);
      case "removeParticipant": {
        const gone = await tx.query<{ session_id: string }>(
          "delete from gameka.participants where id = $1 and hangout_id = $2 and not is_organizer returning session_id", [input.participantId, h.id]);
        if (!gone.length) throw new AppError("not_found", "That person already left, or they're the host.");
        return done(true);
      }
      case "rotateOrganizerKey": {
        if (!is_creator) throw new AppError("forbidden", "Only the person who created this hangout can replace the organizer link.");
        const organizerKey = newToken(32);
        await tx.query("update gameka.hangouts set organizer_key_hash = $2 where id = $1", [h.id, hashToken(organizerKey)]);
        await tx.query("delete from gameka.organizers where hangout_id = $1 and not is_creator", [h.id]);
        return done(false, { organizerKey });
      }
      case "finalize": {
        if (h.status === "finalized") throw new AppError("conflict", "A plan is already final. Reopen planning to pick another.");
        planning();
        if (h.plan_rev !== input.planRev) {
          throw new AppError("conflict", "Someone updated their reply or the options changed. Check the plan again, then finalize.");
        }
        const c = generateCandidates(engineEvent(h, await loadOptions(tx, h))).find((x) => x.key === input.planKey);
        if (!c) throw new AppError("conflict", "That plan is no longer one of the options.");
        const plan: FinalPlan = {
          key: c.key, name: c.activity.name, category: c.activity.category, cost: c.activity.cost, area: c.area,
          venue: input.venue || c.activity.venue, note: input.note, date: c.date, start: c.start, end: c.end,
          finalizedAt: new Date().toISOString(),
        };
        await tx.query("update gameka.hangouts set status = 'finalized', final_plan = $2::jsonb where id = $1", [h.id, JSON.stringify(plan)]);
        return done(false);
      }
    }
  });
  return result ?? {};
}

/** Exchanges the secret organizer key for organizer rights on this browser. */
export async function claimOrganizer(db: Db, slug: string, sessionId: string, key: string) {
  return change(db, slug, async (tx, h) => {
    if (hashToken(key) !== h.organizer_key_hash) throw new AppError("forbidden", "This organizer link is no longer valid. Ask the host for a new one.");
    await tx.query("insert into gameka.organizers (hangout_id, session_id) values ($1, $2) on conflict do nothing", [h.id, sessionId]);
    return { plansChanged: false, result: null };
  });
}

