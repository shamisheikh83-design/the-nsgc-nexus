/** Dashboard card layout + card styles. Pure logic, so it can be tested without a browser. */

export const GRID_COLS = 24; // desktop grid; tablet = 12 columns, phone = 12 columns (half or full width)

export interface CardSize {
  /** width in columns of the 24-column desktop grid */
  w: number;
  /** fixed height in px, or null to fit the content */
  h: number | null;
}
export interface DashLayout {
  order: string[];
  sizes: Record<string, CardSize>;
}

export type CardKind =
  "kpi" | "company" | "project" | "member" | "category" | "ageing" | "attention" | "report";
export const kindOf = (id: string): CardKind =>
  id.startsWith("kpi:")
    ? "kpi"
    : id.startsWith("co:")
      ? "company"
      : id.startsWith("proj:")
        ? "project"
        : id.startsWith("mem:")
          ? "member"
          : id.startsWith("cat:")
            ? "category"
            : id === "ageing"
              ? "ageing"
              : id.startsWith("rep:")
                ? "report"
                : "attention";

export const DEFAULT_WIDTH: Record<CardKind, number> = {
  kpi: 3,
  company: 8,
  project: 8,
  member: 8,
  category: 6,
  ageing: 24,
  attention: 12,
  report: 12,
};
export const MIN_WIDTH: Record<CardKind, number> = {
  kpi: 3,
  company: 4,
  project: 4,
  member: 4,
  category: 4,
  ageing: 8,
  attention: 6,
  report: 8,
};
export const MIN_HEIGHT = 72;
export const HEIGHT_STEP = 8;

export const defaultSize = (id: string): CardSize => ({ w: DEFAULT_WIDTH[kindOf(id)], h: null });

/** Default card order: KPIs, companies, projects, team members, categories, ageing, attention lists. */
export function defaultOrder(ids: {
  kpis: string[];
  companies?: string[];
  projects?: string[];
  members?: string[];
  categories: string[];
  attention: string[];
}) {
  return [
    ...ids.kpis,
    ...(ids.companies ?? []),
    ...(ids.projects ?? []),
    ...(ids.members ?? []),
    ...ids.categories,
    "ageing",
    ...ids.attention,
  ];
}

/** The cards of Reports, Charts & tables, in their default order. */
export const REPORT_CARDS = ["r1", "r2", "r3", "r4", "r5", "r6", "r7", "r8"].map((r) => `rep:${r}`);

const clampW = (id: string, w: number) =>
  Math.min(
    GRID_COLS,
    Math.max(MIN_WIDTH[kindOf(id)], Math.round(Number.isFinite(w) ? w : DEFAULT_WIDTH[kindOf(id)])),
  );
const clampH = (h: number | null | undefined) =>
  h === null || h === undefined || !Number.isFinite(h)
    ? null
    : Math.max(MIN_HEIGHT, Math.round(h / HEIGHT_STEP) * HEIGHT_STEP);

/**
 * Combine a saved layout with the cards that exist today: cards that no longer exist are dropped,
 * new cards (e.g. a category added later) go after the card they normally follow, sizes are kept valid.
 */
export function mergeLayout(
  saved: Partial<DashLayout> | undefined,
  currentIds: string[],
): DashLayout {
  const known = new Set(currentIds);
  const seen = new Set<string>();
  const order: string[] = [];
  for (const id of saved?.order ?? [])
    if (known.has(id) && !seen.has(id)) (seen.add(id), order.push(id));
  currentIds.forEach((id, i) => {
    if (seen.has(id)) return;
    seen.add(id);
    // the default neighbour is always placed by now, because we go through the default order
    order.splice(i ? order.indexOf(currentIds[i - 1]!) + 1 : 0, 0, id);
  });
  const sizes: Record<string, CardSize> = {};
  for (const id of order) {
    const s = saved?.sizes?.[id];
    sizes[id] = s ? { w: clampW(id, s.w), h: clampH(s.h) } : defaultSize(id);
  }
  return { order, sizes };
}

export const arrayMove = <T>(arr: T[], from: number, to: number) => {
  const next = arr.slice();
  const [x] = next.splice(from, 1);
  if (x !== undefined) next.splice(to, 0, x);
  return next;
};

export function resizeCard(layout: DashLayout, id: string, patch: Partial<CardSize>): DashLayout {
  const cur = layout.sizes[id] ?? defaultSize(id);
  return {
    ...layout,
    sizes: {
      ...layout.sizes,
      [id]: {
        w: patch.w === undefined ? cur.w : clampW(id, patch.w),
        h: patch.h === undefined ? cur.h : clampH(patch.h),
      },
    },
  };
}

export const WIDTH_PRESETS: { label: string; w: number }[] = [
  { label: "⅛", w: 3 },
  { label: "⅙", w: 4 },
  { label: "¼", w: 6 },
  { label: "⅓", w: 8 },
  { label: "½", w: 12 },
  { label: "⅔", w: 16 },
  { label: "Full", w: 24 },
];
export const HEIGHT_PRESETS: { label: string; h: number | null }[] = [
  { label: "Auto", h: null },
  { label: "Short", h: 96 },
  { label: "Medium", h: 160 },
  { label: "Tall", h: 264 },
  { label: "Extra tall", h: 384 },
];

/* ---- Card styles ---------------------------------------------------------------- */
export const CARD_STYLES = [
  { id: "classic", label: "Classic", hint: "White, thin border, soft shadow" },
  { id: "flat", label: "Flat", hint: "Light grey fill, no border" },
  { id: "outline", label: "Outline", hint: "Clear background, coloured outline" },
  { id: "elevated", label: "Elevated", hint: "Floating, deeper shadow" },
  { id: "top", label: "Accent top", hint: "Coloured bar across the top" },
  { id: "bar", label: "Accent bar", hint: "Coloured bar down the left" },
  { id: "tint", label: "Soft tint", hint: "Tinted by each card's colour" },
  { id: "glass", label: "Glass", hint: "Frosted, over a soft backdrop" },
  { id: "navy", label: "Navy", hint: "Dark cards, light text" },
  { id: "gradient", label: "Gradient", hint: "Gentle colour wash" },
] as const;
export type CardStyleId = (typeof CARD_STYLES)[number]["id"];
export const DEFAULT_STYLE: CardStyleId = "classic";
export const isStyle = (v: unknown): v is CardStyleId => CARD_STYLES.some((s) => s.id === v);
