import type { AreaId, Category, Need } from "../shared/catalog";
import type { Prefs, TimeWindow } from "../shared/schemas";
import type { Day } from "../shared/time";

export type EngineActivity = {
  id: string;
  name: string;
  category: Category;
  cost: number;
  durationMin: number;
  areas: AreaId[];
  venue: string;
  supports: Need[];
};

export type EngineEvent = {
  dates: Day[];
  windows: TimeWindow[];
  activities: EngineActivity[];
  minAttendance: number;
  /** Start times at or before this instant are over. Left out in tests and when only checking which plans exist. */
  after?: Date;
};

export type Candidate = {
  key: string;
  activity: EngineActivity;
  area: AreaId;
  date: Day;
  start: number;
  end: number;
  /** Position of the activity in the organizer's list, the last tie-breaker. */
  order: number;
};

export type Blocker = "availability" | "activity" | "budget" | "travel" | "end" | "needs";

export type PersonFit = {
  feasible: boolean;
  blockers: Blocker[];
  /** 0..1 likelihood of showing up, only meaningful when feasible. */
  weight: number;
  soft: { activity: number; budget: number; travel: number; comfort: number };
  loves: boolean;
  overBudget: boolean;
};

/** Internal and exact. Never send this to a client: use `buildBoard`. */
export type Evaluation = {
  candidate: Candidate;
  feasible: number;
  expected: number;
  score: number;
  loves: number;
  stretched: number;
  blockedBy: Record<Blocker, number>;
  /** People whose only blocker is this one. */
  soleBlocker: Record<Blocker, number>;
};

export type Respondent = { prefs: Prefs };

export type Band = { low: number; high: number; of: number };
export type Confidence = "low" | "medium" | "high";
export type PickKind = "best" | "affordable" | "popular" | "backup" | "voted" | "closest";

export type PlanView = {
  key: string;
  kinds: PickKind[];
  label: string;
  activityId: string;
  name: string;
  category: Category;
  area: AreaId;
  venue: string;
  date: Day;
  start: number;
  end: number;
  cost: number;
  attendance: Band;
  score: number;
  confidence: Confidence;
  highlights: string[];
  tradeoffs: string[];
};

export type Suggestion = {
  type: "date" | "time" | "price";
  planKey: string;
  text: string;
  before: Band;
  after: Band;
};

export type Board =
  | { state: "waiting"; needed: number }
  | { state: "no-options" }
  | { state: "impossible"; closest: PlanView | null; suggestions: Suggestion[] }
  | { state: "ready"; plans: PlanView[]; suggestions: Suggestion[]; belowMinimum: boolean };
