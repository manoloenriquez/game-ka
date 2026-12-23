import "server-only";
import type { AreaId, Need } from "@/lib/shared/catalog";
import { createHangoutSchema, prefsSchema, type Avatar, type CreateHangoutInput, type Prefs } from "@/lib/shared/schemas";
import { addDays, manilaDay, nextWeekday, type Day } from "@/lib/shared/time";
import type { Db } from "./db";
import { AppError } from "./errors";
import { createHangout, getView, join, manage, rsvp, saveResponse, setInterest, vote } from "./hangouts";
import { createSessionRow } from "./session";

/** Three fictional hangouts built through the same functions real ones use. Prices are illustrative. */

export const DEMOS = [
  { slug: "demo-friday-barkada", title: "Friday Night with the Barkada" },
  { slug: "demo-weekend-escape", title: "Weekend Escape" },
  { slug: "demo-birthday-bash", title: "Tintin's 30th Birthday" },
] as const;

export const demoEnabled = () => process.env.GAMEKA_DEMO !== "off";

const EVE = { label: "Evening", start: 1080, end: 1320 };
const LATE = { label: "Late night", start: 1320, end: 1560 };
const MORNING = { label: "Morning", start: 420, end: 660 };
const LUNCH = { label: "Lunch", start: 660, end: 840 };
const AFTERNOON = { label: "Afternoon", start: 840, end: 1080 };

type Rating = "love" | "ok" | "meh" | "no";
type Friend = {
  name: string;
  avatar: Avatar;
  /** One string per date, one letter per time range: y yes, m maybe, n no. Omit when they haven't replied. */
  free?: string[];
  /** Firm unless marked flexible. null = no limit. */
  budget?: Prefs["budget"]["max"];
  flexible?: boolean;
  ratings?: Rating[];
  from?: AreaId;
  travel?: Prefs["travel"]["maxMin"];
  until?: number;
  commitment?: Prefs["commitment"];
  needs?: Need[];
  shareNeeds?: boolean;
  /** Index into the plans on the board. */
  votes?: number;
  /** Voted when only half the replies were in, for the board as it looked then. */
  votedEarly?: number;
  interested?: number[];
  rsvp?: "going" | "declined";
};
type Demo = {
  event: CreateHangoutInput;
  friends: Friend[];
  finalize?: { venue: string; note: string };
};

const av = (id: Avatar["id"], color: Avatar["color"]): Avatar => ({ id, color });

function demos(today: Day): Record<string, Demo> {
  const fri = nextWeekday(today, 5);
  const sat = addDays(fri, 1);
  const sun = addDays(fri, 2);
  const sat2 = nextWeekday(today, 6, 1);
  const replyBy = addDays(fri, -1) < today ? today : addDays(fri, -1);

  return {
    "demo-friday-barkada": {
      event: {
        title: "Friday Night with the Barkada", template: "karaoke", cover: "videoke", area: "bgc",
        description: "Sweldo week! Matagal na tayong hindi kumpleto. Pick what works for you, no pressure.",
        organizerName: "Bea", organizerAvatar: av("mangga", "purple"),
        dates: [fri, sat, sun], windows: [EVE, LATE], minAttendance: 4, deadlineDay: replyBy, allowNames: true,
        activities: [
          { name: "Bowling and dinner", category: "sports", cost: 900, durationMin: 210, areas: ["makati", "ortigas"], supports: ["parking", "seafoodfree"] },
          { name: "Karaoke", category: "karaoke", cost: 750, durationMin: 180, areas: ["qc", "makati"], supports: ["parking"] },
          { name: "Golf simulator", category: "sports", cost: 1500, durationMin: 120, areas: ["bgc"], supports: ["parking", "stepfree", "noalcohol"] },
          { name: "Dinner in BGC", category: "food", cost: 1200, durationMin: 150, areas: ["bgc"], supports: ["vegetarian", "stepfree", "parking"] },
        ],
      },
      friends: [
        { name: "Bea", avatar: av("mangga", "purple"), free: ["yy", "yy", "yn"], budget: 1500, ratings: ["ok", "love", "ok", "ok"], from: "makati", travel: 60, commitment: "g", votes: 0 },
        { name: "Migs", avatar: av("kalabaw", "lime"), free: ["yy", "ym", "yn"], budget: 1000, ratings: ["ok", "love", "love", "ok"], from: "qc", travel: 120, commitment: "g", votes: 0, interested: [0] },
        { name: "Carlo", avatar: av("siopao", "orange"), free: ["yy", "yn", "nn"], budget: 900, ratings: ["love", "ok", "love", "meh"], from: "ortigas", travel: 90, commitment: "likely", votedEarly: 1 },
        { name: "Trisha", avatar: av("halohalo", "pink"), free: ["my", "yy", "yy"], budget: 1200, ratings: ["ok", "love", "meh", "love"], from: "sanjuan", travel: 90, commitment: "g", votes: 0 },
        { name: "Paolo", avatar: av("pandesal", "sky"), free: ["yy", "nn", "yn"], budget: 1000, ratings: ["love", "ok", "love", "ok"], from: "bgc", travel: 60, commitment: "likely", until: 1440 },
        { name: "Jaja", avatar: av("ube", "mango"), free: ["ym", "yy", "yn"], budget: 900, flexible: true, ratings: ["ok", "love", "ok", "ok"], from: "mandaluyong", travel: 90, commitment: "maybe", needs: ["seafoodfree"], shareNeeds: true },
        { name: "Enzo", avatar: av("tarsier", "lime"), free: ["yn", "ym", "yy"], budget: null, ratings: ["ok", "ok", "love", "love"], from: "alabang", travel: 120, commitment: "g", votes: 1 },
        { name: "Kim", avatar: av("calamansi", "purple") },
      ],
    },
    "demo-weekend-escape": {
      event: {
        title: "Weekend Escape", template: "weekend", cover: "dagat", area: "tagaytay",
        description: "One weekend out of the city. Day trip or overnight, basta tuloy.",
        organizerName: "Nico", organizerAvatar: av("sorbetes", "sky"),
        dates: [sat2, addDays(sat2, 1), addDays(sat2, 7), addDays(sat2, 8)], windows: [MORNING, LUNCH, AFTERNOON, EVE],
        minAttendance: 5, deadlineDay: addDays(sat2, -2), allowNames: false,
        activities: [
          { name: "Tagaytay day trip", category: "roadtrip", cost: 1200, durationMin: 600, areas: ["tagaytay"], supports: ["parking", "vegetarian"] },
          { name: "Batangas beach trip", category: "beach", cost: 1800, durationMin: 660, areas: ["batangas"], supports: ["parking"] },
          { name: "Staycation", category: "staycation", cost: 2800, durationMin: 600, areas: ["makati", "moa"], supports: ["stepfree", "parking", "vegetarian", "halal"] },
          { name: "Pampanga food trip", category: "food", cost: 1500, durationMin: 540, areas: ["pampanga"], supports: ["parking"] },
        ],
      },
      friends: [
        { name: "Nico", avatar: av("sorbetes", "sky"), free: ["yyyy", "yyyn", "yyyy", "yyyn"], budget: 3000, ratings: ["ok", "love", "ok", "ok"], from: "makati", travel: 240, commitment: "g", votes: 0 },
        { name: "Aya", avatar: av("parol", "orange"), free: ["yyyy", "nnnn", "yyyy", "nnnn"], budget: 2000, ratings: ["love", "ok", "ok", "love"], from: "qc", travel: 180, commitment: "g", votes: 0 },
        { name: "Luis", avatar: av("taho", "mango"), free: ["yyym", "yyyn", "nnnn", "yyyn"], budget: 1800, ratings: ["ok", "love", "ok", "love"], from: "marikina", travel: 240, commitment: "likely", votedEarly: 0 },
        { name: "Ria", avatar: av("ube", "pink"), free: ["yyyy", "yyyy", "yyyy", "yyyy"], budget: 1500, ratings: ["love", "love", "ok", "ok"], from: "paranaque", travel: 180, commitment: "g", votes: 0, interested: [0, 1] },
        { name: "Jomar", avatar: av("kalabaw", "purple"), free: ["yyyn", "yyyn", "nyyy", "nnnn"], budget: 2000, ratings: ["ok", "love", "meh", "ok"], from: "alabang", travel: 180, commitment: "likely", votes: 1 },
        { name: "Sofie", avatar: av("mangga", "lime"), free: ["yyyy", "mmmn", "yyyy", "yyyy"], budget: 5000, ratings: ["ok", "love", "love", "ok"], from: "bgc", travel: 240, commitment: "g", votes: 1, interested: [1] },
        { name: "Dan", avatar: av("itlog", "sky"), free: ["nnnn", "yyyy", "yyyy", "yyyy"], budget: 1500, flexible: true, ratings: ["love", "ok", "no", "love"], from: "caloocan", travel: 180, commitment: "maybe" },
        { name: "Mika", avatar: av("calamansi", "pink"), free: ["yyyy", "yyyn", "yyyn", "mmmn"], budget: 1500, ratings: ["love", "ok", "ok", "love"], from: "ortigas", travel: 180, commitment: "g", until: 1320, needs: ["vegetarian"], shareNeeds: true },
        { name: "Gab", avatar: av("pandesal", "orange") },
        { name: "Tetet", avatar: av("tarsier", "mango") },
      ],
    },
    "demo-birthday-bash": {
      event: {
        title: "Tintin's 30th Birthday", template: "birthday", cover: "birthday", area: "makati",
        description: "Thirty, flirty, and finally free on a weekend. Come hungry.",
        organizerName: "Tintin", organizerAvatar: av("halohalo", "pink"),
        dates: [sat, sun, sat2], windows: [LUNCH, AFTERNOON, EVE, LATE], minAttendance: 6, deadlineDay: null, allowNames: true,
        activities: [
          { name: "Boodle fight at home", category: "food", cost: 500, durationMin: 240, areas: ["makati"], supports: ["parking", "vegetarian", "noalcohol"] },
          { name: "Private dining room", category: "food", cost: 1800, durationMin: 180, areas: ["bgc", "makati"], supports: ["stepfree", "vegetarian", "halal"] },
          { name: "KTV party room", category: "karaoke", cost: 950, durationMin: 240, areas: ["qc", "makati"], supports: ["parking"] },
          { name: "Pottery workshop", category: "arts", cost: 1500, durationMin: 180, areas: ["makati"], supports: ["noalcohol", "stepfree"] },
        ],
      },
      finalize: { venue: "Tintin's place, Legazpi Village", note: "Wear something you can eat with your hands in. Lola is making leche flan." },
      friends: [
        { name: "Tintin", avatar: av("halohalo", "pink"), free: ["yyyy", "yyyn", "yyyy"], budget: null, ratings: ["love", "love", "love", "ok"], from: "makati", commitment: "g", rsvp: "going" },
        { name: "Marco", avatar: av("siopao", "purple"), free: ["nyyy", "yyyn", "yyyy"], budget: 1000, ratings: ["love", "ok", "ok", "meh"], from: "pasig", travel: 90, commitment: "g", rsvp: "going" },
        { name: "Isay", avatar: av("ube", "lime"), free: ["yyyn", "yyyn", "yyyn"], budget: 600, ratings: ["love", "ok", "ok", "ok"], from: "qc", travel: 120, commitment: "g", until: 1320, rsvp: "going" },
        { name: "Bong", avatar: av("kalabaw", "orange"), free: ["nnyy", "nnyy", "nnyy"], budget: 1500, ratings: ["ok", "ok", "love", "no"], from: "manila", travel: 90, commitment: "likely", rsvp: "going" },
        { name: "Cha", avatar: av("mangga", "sky"), free: ["yyyy", "nnnn", "yyyy"], budget: 1000, flexible: true, ratings: ["ok", "love", "love", "love"], from: "bgc", travel: 60, commitment: "g", rsvp: "going" },
        { name: "Anton", avatar: av("taho", "lime"), free: ["mmyy", "yyyn", "nnnn"], budget: 750, ratings: ["love", "meh", "ok", "ok"], from: "alabang", travel: 120, commitment: "likely", rsvp: "going" },
        { name: "Lian", avatar: av("parol", "mango"), free: ["yyyn", "yyyn", "yyyn"], budget: 1500, ratings: ["ok", "ok", "meh", "love"], from: "sanjuan", travel: 60, commitment: "g", needs: ["vegetarian"], shareNeeds: true, rsvp: "going" },
        { name: "Patrick", avatar: av("pandesal", "pink"), free: ["nnyy", "nnnn", "nyyy"], budget: 1200, ratings: ["ok", "ok", "love", "meh"], from: "mandaluyong", travel: 60, commitment: "maybe", rsvp: "declined" },
        { name: "Ysa", avatar: av("sorbetes", "purple"), free: ["yyyy", "yyyn", "nnnn"], budget: 900, ratings: ["love", "ok", "ok", "ok"], from: "makati", travel: 60, commitment: "g", rsvp: "going" },
        { name: "Kuya Jun", avatar: av("tarsier", "orange"), free: ["yynn", "yyyn", "yynn"], budget: 500, ratings: ["love", "meh", "meh", "ok"], from: "bacoor", travel: 180, commitment: "likely", until: 1260 },
        { name: "Dette", avatar: av("calamansi", "sky"), free: ["nyyy", "yyyy", "nyyy"], budget: 2000, ratings: ["ok", "love", "love", "ok"], from: "ortigas", travel: 90, commitment: "g" },
        { name: "Rob", avatar: av("itlog", "lime") },
      ],
    },
  };
}

function toPrefs(f: Friend, view: { dates: Day[]; windows: { id: string }[]; activities: { id: string }[] }): Prefs {
  const answer = { y: "yes", m: "maybe", n: "no" } as const;
  return prefsSchema.parse({
    availability: Object.fromEntries(view.dates.map((d, i) => [d, Object.fromEntries(view.windows.map((w, j) => [w.id, answer[f.free![i]![j] as "y"]]))])),
    budget: { max: f.budget ?? null, hard: !f.flexible && f.budget != null },
    likedCategories: [],
    ratings: Object.fromEntries(view.activities.map((a, i) => [a.id, f.ratings?.[i] ?? "ok"])),
    travel: { from: f.from ?? null, maxMin: f.travel ?? null, hard: false, preferredAreas: [] },
    latestEnd: { at: f.until ?? null, hard: f.until != null },
    needs: { tags: f.needs ?? [], note: "", hard: false, shareAnonymously: f.shareNeeds ?? false },
    commitment: f.commitment ?? "likely",
    showMyAvailability: true,
  } satisfies Prefs);
}

async function seedOne(db: Db, slug: string, demo: Demo) {
  // Clear the old cast, but keep any real browser that also belongs to another hangout.
  await db.query(
    `delete from gameka.sessions s using gameka.participants p, gameka.hangouts h
     where p.session_id = s.id and h.id = p.hangout_id and h.slug = $1
       and not exists (select 1 from gameka.participants x where x.session_id = s.id and x.hangout_id <> h.id)
       and not exists (select 1 from gameka.organizers x where x.session_id = s.id and x.hangout_id <> h.id)`, [slug]);
  await db.query("delete from gameka.hangouts where slug = $1 and is_demo", [slug]);
  const sessions: string[] = [];
  for (const f of demo.friends) {
    const { id } = await createSessionRow(db);
    sessions.push(id);
    if (sessions.length === 1) await createHangout(db, id, createHangoutSchema.parse(demo.event), { slug, isDemo: true });
    else await join(db, slug, id, { name: f.name, avatar: f.avatar });
  }
  const options = await getView(db, slug, null);
  const castVotes = async (field: "votes" | "votedEarly") => {
    const { results } = await getView(db, slug, sessions[0]!);
    if (results?.board.state !== "ready") return [];
    const { plans } = results.board;
    for (const [i, f] of demo.friends.entries()) {
      const pick = f[field];
      if (pick !== undefined) await vote(db, slug, sessions[i]!, plans[Math.min(pick, plans.length - 1)]!.key);
    }
    return plans;
  };
  for (const [i, f] of demo.friends.entries()) {
    if (f.free) await saveResponse(db, slug, sessions[i]!, toPrefs(f, options));
    if (i === Math.floor(demo.friends.length / 2) - 1) await castVotes("votedEarly");
  }

  const plans = await castVotes("votes");
  if (!plans.length) return;
  const key = (i: number) => plans[Math.min(i, plans.length - 1)]!.key;
  for (const [i, f] of demo.friends.entries()) {
    for (const p of f.interested ?? []) await setInterest(db, slug, sessions[i]!, key(p), true);
  }
  if (!demo.finalize) return;
  const { planRev } = await getView(db, slug, null);
  await manage(db, slug, sessions[0]!, { action: "finalize", planKey: key(0), planRev, ...demo.finalize });
  const { final } = await getView(db, slug, null);
  for (const [i, f] of demo.friends.entries()) {
    if (f.rsvp) await rsvp(db, slug, sessions[i]!, { status: f.rsvp, finalizedAt: final!.finalizedAt });
  }
}

const holder = globalThis as unknown as { __gamekaSeed?: Promise<void> };

/** Creates the demos when they are missing or their dates have gone by. `force` resets them. */
export function ensureDemos(db: Db, force = false): Promise<void> {
  const run = async () => {
    const today = manilaDay();
    const all = demos(today);
    for (const { slug } of DEMOS) {
      const [row] = await db.query<{ first: Day | null; final: Day | null }>(
        `select (select min(day) from gameka.candidate_dates d where d.hangout_id = h.id) as first, h.final_plan->>'date' as final
         from gameka.hangouts h where slug = $1`, [slug]);
      const fresh = row && (row.final ?? row.first ?? "") >= today;
      if (force || !fresh) await seedOne(db, slug, all[slug]!);
    }
  };
  // One at a time, so two visitors can't seed the same demo together.
  const next = (holder.__gamekaSeed ?? Promise.resolve()).catch(() => {}).then(run);
  holder.__gamekaSeed = next;
  return next;
}

/** Lets a browser step into a demo character. Demo hangouts only. The two browsers' identities swap places. */
export async function playAs(db: Db, slug: string, sessionId: string, participantId: string) {
  await db.tx(async (tx) => {
    const [target] = await tx.query<{ hangout_id: string; session_id: string; is_organizer: boolean }>(
      `select p.hangout_id, p.session_id, p.is_organizer from gameka.participants p
       join gameka.hangouts h on h.id = p.hangout_id where h.slug = $1 and h.is_demo and p.id = $2 for update of h`, [slug, participantId]);
    if (!target) throw new AppError("not_found", "That demo character is gone. Reload the demo page.");
    if (target.session_id !== sessionId) {
      const spare = await createSessionRow(tx);
      await tx.query("update gameka.participants set session_id = $3 where hangout_id = $1 and session_id = $2", [target.hangout_id, sessionId, spare.id]);
      await tx.query("update gameka.participants set session_id = $2 where id = $1", [participantId, sessionId]);
    }
    await tx.query("delete from gameka.organizers where hangout_id = $1", [target.hangout_id]);
    await tx.query(
      `insert into gameka.organizers (hangout_id, session_id, is_creator)
       select hangout_id, session_id, true from gameka.participants where hangout_id = $1 and is_organizer`, [target.hangout_id]);
    await tx.query("update gameka.hangouts set version = version + 1 where id = $1", [target.hangout_id]);
  });
}
