import type { Board } from "../engine/types";
import type { Heatmap } from "../engine/heatmap";
import type { AreaId, Category, CoverId, Need } from "./catalog";
import type { Avatar, Prefs, TimeWindow } from "./schemas";
import type { Day } from "./time";

export type Status = "open" | "closed" | "finalized" | "cancelled";

export type ActivityView = {
  id: string; name: string; category: Category; cost: number; durationMin: number;
  areas: AreaId[]; venue: string; supports: Need[];
};

export type PersonView = { id: string; name: string; avatar: Avatar; isOrganizer: boolean };

export type FinalPlan = {
  key: string; name: string; category: Category; cost: number; area: AreaId; venue: string; note: string;
  date: Day; start: number; end: number; finalizedAt: string;
};

/** Everything a given viewer may know. Built on the server for one person; private answers appear only in `me`. */
export type HangoutView = {
  slug: string;
  version: number;
  planRev: number;
  isDemo: boolean;
  title: string;
  description: string;
  cover: CoverId;
  area: AreaId;
  hostName: string;
  status: Status;
  repliesOpen: boolean;
  deadlineAt: string | null;
  minAttendance: number;
  allowNames: boolean;
  dates: Day[];
  windows: TimeWindow[];
  activities: ActivityView[];
  people: PersonView[];
  replies: number;
  final: (FinalPlan & { going: PersonView[]; declined: number }) | null;
  /** Null until you join. */
  me: {
    id: string; name: string; avatar: Avatar;
    prefs: Prefs | null;
    /** Options were added after this person replied. */
    needsUpdate: boolean;
    vote: string | null;
    interested: string[];
    rsvp: "going" | "declined" | null;
  } | null;
  /** Null until you join. */
  results: {
    board: Board;
    heatmap: Heatmap;
    votes: Record<string, number>;
    interested: Record<string, number>;
    votesCast: number;
  } | null;
  /** Null unless this browser has organizer access. */
  organizer: { isCreator: boolean; sharedNeeds: Need[]; sharedNotes: string[] } | null;
};
