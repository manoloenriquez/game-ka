import type { AreaId, Category, CoverId, TemplateId } from "./catalog";

type Range = { label: string; start: number; end: number };
export type DraftActivity = { name: string; category: Category; cost: number; durationMin: number; areas: AreaId[]; venue: string; supports: [] };
export type Template = { id: TemplateId; name: string; title: string; cover: CoverId; area: AreaId; windows: Range[]; activities: DraftActivity[] };

const MORNING = { label: "Morning", start: 420, end: 660 };
const LUNCH = { label: "Lunch", start: 660, end: 840 };
const AFTERNOON = { label: "Afternoon", start: 840, end: 1080 };
const EVENING = { label: "Evening", start: 1080, end: 1320 };
const LATE = { label: "Late night", start: 1320, end: 1560 };
const act = (name: string, category: Category, cost: number, hours: number, area: AreaId): DraftActivity =>
  ({ name, category, cost, durationMin: hours * 60, areas: [area], venue: "", supports: [] });

/** Starting points only. Prices are rough and meant to be edited. */
export const TEMPLATES: Template[] = [
  { id: "dinner", name: "Dinner with friends", title: "Dinner tayo", cover: "kainan", area: "makati", windows: [EVENING],
    activities: [act("Samgyup", "food", 600, 2, "makati"), act("Ramen and dessert", "food", 800, 2, "bgc")] },
  { id: "karaoke", name: "Karaoke night", title: "Videoke night", cover: "videoke", area: "qc", windows: [EVENING, LATE],
    activities: [act("KTV room", "karaoke", 750, 3, "qc"), act("Videoke at home", "karaoke", 300, 4, "qc")] },
  { id: "weekend", name: "Weekend getaway", title: "Weekend escape", cover: "bundok", area: "tagaytay", windows: [MORNING, LUNCH, AFTERNOON, EVENING],
    activities: [act("Tagaytay day trip", "roadtrip", 1200, 10, "tagaytay"), act("Beach in Batangas", "beach", 2000, 11, "batangas")] },
  { id: "birthday", name: "Birthday celebration", title: "Birthday ko!", cover: "birthday", area: "makati", windows: [LUNCH, AFTERNOON, EVENING],
    activities: [act("Boodle fight", "food", 500, 3, "makati"), act("Private dining room", "food", 1500, 3, "bgc")] },
  { id: "sports", name: "Sports and activities", title: "Game day", cover: "laro", area: "ortigas", windows: [MORNING, AFTERNOON],
    activities: [act("Badminton", "sports", 250, 2, "ortigas"), act("Bowling", "sports", 500, 2, "ortigas")] },
  { id: "reunion", name: "Barkada reunion", title: "Barkada reunion", cover: "jeep", area: "ortigas", windows: [LUNCH, AFTERNOON, EVENING],
    activities: [act("Lunch and catch-up", "food", 700, 3, "ortigas"), act("Board games and coffee", "games", 400, 3, "katipunan")] },
  { id: "custom", name: "Start from scratch", title: "", cover: "syudad", area: "makati", windows: [EVENING], activities: [] },
];
export const templateById = (id: TemplateId) => TEMPLATES.find((t) => t.id === id)!;
