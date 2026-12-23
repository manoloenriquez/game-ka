import { z } from "zod";
import {
  AREA_IDS, AVATAR_COLORS, AVATAR_IDS, BUDGET_STEPS, CATEGORY_IDS, COVER_IDS, NEED_IDS, TEMPLATE_IDS, TRAVEL_STEPS,
} from "./catalog";
import { isValidDay } from "./time";

/** Strips control and bidirectional-override characters, which can disguise text. React escapes the rest. */
const clean = (s: string) =>
  s.replace(/[\u0000-\u0009\u000B-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "").trim();
const text = (max: number) => z.string().max(max * 2).transform(clean).pipe(z.string().max(max, `Keep it under ${max} characters`));
const requiredText = (max: number, message: string) =>
  z.string().max(max * 2).transform(clean).pipe(z.string().min(1, message).max(max, `Keep it under ${max} characters`));

export const daySchema = z.string().refine(isValidDay, "Pick a valid date");

export const avatarSchema = z.strictObject({ id: z.enum(AVATAR_IDS), color: z.enum(AVATAR_COLORS) });
export type Avatar = z.infer<typeof avatarSchema>;

/** The id comes from the times, so changing a range makes it a new, unanswered slot instead of reusing old answers. */
export const windowId = (start: number, end: number) => `t${start}x${end}`;

export const windowSchema = z
  .object({
    label: requiredText(24, "Name this time range"),
    start: z.int().min(0).max(1410).multipleOf(30),
    end: z.int().min(30).max(1800).multipleOf(30),
  })
  .refine((w) => w.end > w.start, "The end has to be after the start")
  .transform((w) => ({ id: windowId(w.start, w.end), ...w }));
export type TimeWindow = z.output<typeof windowSchema>;

export const windowsSchema = z
  .array(windowSchema)
  .min(1, "Pick at least one time range")
  .max(6, "Six time ranges is the most we can fit")
  .transform((ws) => [...ws].sort((a, b) => a.start - b.start))
  .refine((ws) => ws.every((w, i) => i === 0 || w.start >= ws[i - 1]!.end), "Time ranges can't overlap");

export const datesSchema = z
  .array(daySchema)
  .min(1, "Pick at least one date")
  .max(10, "Ten dates is plenty")
  .transform((ds) => [...new Set(ds)].sort());

/** Identifies one exact set of dates and time ranges. */
export const scheduleKey = (dates: string[], windows: { start: number; end: number; label: string }[]) =>
  JSON.stringify([dates, windows.map((w) => [w.start, w.end, w.label])]);

export const activityInputSchema = z.strictObject({
  name: requiredText(60, "Give the activity a name"),
  category: z.enum(CATEGORY_IDS),
  cost: z.int("Enter a whole peso amount").min(0, "Cost can't be negative").max(100_000, "That's more than ₱100,000 each").multipleOf(50, "Round the cost to the nearest ₱50"),
  durationMin: z.int().min(30).max(1440).multipleOf(30),
  areas: z.array(z.enum(AREA_IDS)).min(1, "Pick at least one area").max(3, "Three areas at most").transform((a) => [...new Set(a)]),
  venue: text(120).default(""),
  supports: z.array(z.enum(NEED_IDS)).max(NEED_IDS.length).default([]).transform((a) => [...new Set(a)]),
});
export type ActivityInput = z.infer<typeof activityInputSchema>;

export const createHangoutSchema = z.strictObject({
  title: requiredText(80, "Give your hangout a name"),
  description: text(600).default(""),
  cover: z.enum(COVER_IDS),
  template: z.enum(TEMPLATE_IDS),
  area: z.enum(AREA_IDS),
  organizerName: requiredText(30, "Tell your friends who's inviting"),
  organizerAvatar: avatarSchema,
  dates: datesSchema,
  windows: windowsSchema,
  activities: z.array(activityInputSchema).min(1, "Add at least one activity").max(8, "Eight activities at most"),
  minAttendance: z.int().min(2).max(50).default(2),
  deadlineDay: daySchema.nullable().default(null),
  allowNames: z.boolean().default(false),
});
export type CreateHangoutInput = z.input<typeof createHangoutSchema>;

export const joinSchema = z.strictObject({ name: requiredText(30, "Add a name your friends will recognize"), avatar: avatarSchema });

export const RATINGS = ["love", "ok", "meh", "no"] as const;
export const AVAILABILITY = ["yes", "maybe", "no"] as const;
export const COMMITMENTS = ["g", "likely", "maybe"] as const;

export const prefsSchema = z.strictObject({
  /** day -> window id -> answer */
  availability: z.record(daySchema, z.record(z.string().max(16), z.enum(AVAILABILITY))),
  budget: z.strictObject({
    max: z.literal([...BUDGET_STEPS]).nullable(),
    hard: z.boolean(),
  }),
  likedCategories: z.array(z.enum(CATEGORY_IDS)).max(CATEGORY_IDS.length),
  ratings: z.record(z.uuid(), z.enum(RATINGS)),
  travel: z.strictObject({
    from: z.enum(AREA_IDS).nullable(),
    maxMin: z.literal([...TRAVEL_STEPS]).nullable(),
    hard: z.boolean(),
    preferredAreas: z.array(z.enum(AREA_IDS)).max(AREA_IDS.length),
  }),
  latestEnd: z.strictObject({ at: z.int().min(720).max(1800).multipleOf(30).nullable(), hard: z.boolean() }),
  needs: z.strictObject({
    tags: z.array(z.enum(NEED_IDS)).max(NEED_IDS.length),
    note: text(200),
    hard: z.boolean(),
    /** Off by default. On = the organizer sees the need, without a name. */
    shareAnonymously: z.boolean(),
  }),
  commitment: z.enum(COMMITMENTS),
  /** Off by default. On = your avatar may appear on the availability map. */
  showMyAvailability: z.boolean(),
});
export type Prefs = z.infer<typeof prefsSchema>;

export const planKeySchema = z.string().regex(/^[0-9a-f-]{36}~[a-z]{2,16}~\d{4}-\d{2}-\d{2}~\d{1,4}$/);
export const voteSchema = z.strictObject({ planKey: planKeySchema.nullable() });
export const interestSchema = z.strictObject({ planKey: planKeySchema, interested: z.boolean() });
export const rsvpSchema = z.strictObject({ status: z.enum(["going", "declined"]), finalizedAt: z.iso.datetime() });

export const manageSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("addActivity"), activity: activityInputSchema }),
  z.strictObject({ action: z.literal("removeActivity"), activityId: z.uuid() }),
  z.strictObject({ action: z.literal("setSchedule"), dates: datesSchema, windows: windowsSchema,
    /** The schedule the organizer started editing from, so two organizers can't undo each other. */
    basedOn: z.string().max(2000) }),
  z.strictObject({ action: z.literal("setDeadline"), deadlineDay: daySchema.nullable() }),
  z.strictObject({ action: z.literal("close") }),
  z.strictObject({ action: z.literal("reopen") }),
  z.strictObject({ action: z.literal("cancel") }),
  z.strictObject({ action: z.literal("removeParticipant"), participantId: z.uuid() }),
  z.strictObject({ action: z.literal("rotateOrganizerKey") }),
  z.strictObject({
    action: z.literal("finalize"),
    planKey: planKeySchema,
    venue: text(120).default(""),
    note: text(200).default(""),
    /** The plan revision the organizer was looking at. A newer one means the plans changed under them. */
    planRev: z.int(),
  }),
]);
export type ManageInput = z.input<typeof manageSchema>;
