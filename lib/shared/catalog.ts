/** Fixed vocabularies shared by the forms, validation and the engine. */

export const CATEGORIES = {
  food: "Food trip",
  karaoke: "Karaoke",
  sports: "Sports",
  games: "Games",
  outdoors: "Outdoors",
  beach: "Beach",
  roadtrip: "Road trip",
  staycation: "Staycation",
  nightlife: "Nightlife",
  arts: "Arts and movies",
} as const;
export type Category = keyof typeof CATEGORIES;
export const CATEGORY_IDS = Object.keys(CATEGORIES) as [Category, ...Category[]];

/** Approximate centers, only used for rough travel estimates. */
export const AREAS = {
  bgc: { name: "BGC", lat: 14.551, lng: 121.05, metro: true },
  makati: { name: "Makati", lat: 14.555, lng: 121.024, metro: true },
  ortigas: { name: "Ortigas", lat: 14.587, lng: 121.061, metro: true },
  mandaluyong: { name: "Mandaluyong", lat: 14.579, lng: 121.036, metro: true },
  sanjuan: { name: "San Juan", lat: 14.602, lng: 121.035, metro: true },
  qc: { name: "Quezon City", lat: 14.651, lng: 121.035, metro: true },
  katipunan: { name: "Katipunan", lat: 14.64, lng: 121.074, metro: true },
  manila: { name: "Manila", lat: 14.59, lng: 120.982, metro: true },
  moa: { name: "Pasay and MOA", lat: 14.535, lng: 120.984, metro: true },
  pasig: { name: "Kapitolyo, Pasig", lat: 14.57, lng: 121.06, metro: true },
  marikina: { name: "Marikina", lat: 14.65, lng: 121.103, metro: true },
  paranaque: { name: "Parañaque", lat: 14.48, lng: 121.015, metro: true },
  alabang: { name: "Alabang", lat: 14.42, lng: 121.04, metro: true },
  caloocan: { name: "Caloocan", lat: 14.657, lng: 120.98, metro: true },
  antipolo: { name: "Antipolo", lat: 14.587, lng: 121.176, metro: false },
  bacoor: { name: "Bacoor, Cavite", lat: 14.43, lng: 120.96, metro: false },
  starosa: { name: "Santa Rosa, Laguna", lat: 14.27, lng: 121.08, metro: false },
  bulacan: { name: "Malolos, Bulacan", lat: 14.84, lng: 120.81, metro: false },
  tagaytay: { name: "Tagaytay", lat: 14.115, lng: 120.962, metro: false },
  batangas: { name: "Nasugbu, Batangas", lat: 14.07, lng: 120.63, metro: false },
  pampanga: { name: "Angeles, Pampanga", lat: 15.145, lng: 120.59, metro: false },
  subic: { name: "Subic", lat: 14.82, lng: 120.28, metro: false },
  launion: { name: "La Union", lat: 16.66, lng: 120.32, metro: false },
  tbd: { name: "Location to follow", lat: null, lng: null, metro: true },
} as const;
export type AreaId = keyof typeof AREAS;
export const AREA_IDS = Object.keys(AREAS) as [AreaId, ...AreaId[]];
export const areaName = (id: AreaId) => AREAS[id].name;

/**
 * Rough door-to-door minutes. Straight-line distance × 1.35 for real roads, at 14 km/h for the city part and
 * 45 km/h beyond 15 km, plus 10 minutes to get going. Returns null when either place is unknown.
 */
export function travelMinutes(from: AreaId, to: AreaId): number | null {
  const a = AREAS[from];
  const b = AREAS[to];
  if (a.lat === null || b.lat === null) return null;
  if (from === to) return 15;
  const rad = Math.PI / 180;
  const x = (b.lng - a.lng) * rad * Math.cos(((a.lat + b.lat) / 2) * rad);
  const y = (b.lat - a.lat) * rad;
  const km = Math.sqrt(x * x + y * y) * 6371 * 1.35;
  const minutes = 10 + (Math.min(km, 15) / 14) * 60 + (Math.max(0, km - 15) / 45) * 60;
  return Math.round(minutes / 5) * 5;
}

export const NEEDS = {
  vegetarian: "Vegetarian options",
  halal: "Halal options",
  seafoodfree: "Safe for seafood allergy",
  noalcohol: "Alcohol-free friendly",
  stepfree: "Step-free access",
  parking: "Parking on site",
} as const;
export type Need = keyof typeof NEEDS;
export const NEED_IDS = Object.keys(NEEDS) as [Need, ...Need[]];

export const COVERS = {
  kainan: "Kainan",
  videoke: "Videoke",
  dagat: "Dagat",
  bundok: "Ridge view",
  birthday: "Birthday",
  laro: "Game day",
  jeep: "Jeep ride",
  syudad: "City night",
} as const;
export type CoverId = keyof typeof COVERS;
export const COVER_IDS = Object.keys(COVERS) as [CoverId, ...CoverId[]];

export const AVATARS = {
  mangga: "Mangga",
  siopao: "Siopao",
  pandesal: "Pandesal",
  calamansi: "Calamansi",
  ube: "Ube",
  taho: "Taho",
  halohalo: "Halo-halo",
  sorbetes: "Sorbetes",
  parol: "Parol",
  kalabaw: "Kalabaw",
  tarsier: "Tarsier",
  itlog: "Itlog",
} as const;
export type AvatarId = keyof typeof AVATARS;
export const AVATAR_IDS = Object.keys(AVATARS) as [AvatarId, ...AvatarId[]];
export const AVATAR_COLORS = ["orange", "purple", "lime", "pink", "sky", "mango"] as const;
export type AvatarColor = (typeof AVATAR_COLORS)[number];

export const WINDOW_PRESETS = [
  { label: "Morning", start: 420, end: 660 },
  { label: "Lunch", start: 660, end: 840 },
  { label: "Afternoon", start: 840, end: 1080 },
  { label: "Evening", start: 1080, end: 1320 },
  { label: "Late night", start: 1320, end: 1560 },
] as const;

/** Slider stops. Coarse on purpose: nobody types an exact number. */
export const BUDGET_STEPS = [
  0, 200, 300, 400, 500, 600, 750, 900, 1000, 1200, 1500, 1800, 2000, 2500, 3000, 4000, 5000, 7500, 10000,
] as const;
export const TRAVEL_STEPS = [30, 45, 60, 90, 120, 180, 240] as const;

export const TEMPLATE_IDS = ["dinner", "weekend", "birthday", "karaoke", "sports", "reunion", "custom"] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];
