import { describe, expect, it } from "vitest";
import {
  CARD_STYLES,
  GRID_COLS,
  MIN_HEIGHT,
  arrayMove,
  defaultOrder,
  defaultSize,
  isStyle,
  kindOf,
  mergeLayout,
  REPORT_CARDS,
  resizeCard,
} from "./dashboardLayout";

const ids = defaultOrder({
  kpis: ["kpi:open", "kpi:overdue"],
  categories: ["cat:a", "cat:b"],
  attention: ["att:overdue"],
});

describe("dashboard layout", () => {
  it("builds the default order: KPIs, categories, ageing, attention", () => {
    expect(ids).toEqual(["kpi:open", "kpi:overdue", "cat:a", "cat:b", "ageing", "att:overdue"]);
    expect(kindOf("kpi:open")).toBe("kpi");
    expect(kindOf("cat:a")).toBe("category");
    expect(kindOf("ageing")).toBe("ageing");
    expect(kindOf("att:overdue")).toBe("attention");
  });

  it("gives every card a sensible default size (8 KPIs fit one row)", () => {
    expect(defaultSize("kpi:open")).toEqual({ w: 3, h: null });
    expect(GRID_COLS / defaultSize("kpi:open").w).toBe(8);
    expect(defaultSize("ageing").w).toBe(GRID_COLS);
  });

  it("keeps a saved order, drops cards that no longer exist and puts new ones next to their neighbours", () => {
    const saved = { order: ["cat:b", "gone", "kpi:open", "cat:b"], sizes: {} };
    const l = mergeLayout(saved, ids);
    expect(l.order).toEqual(["cat:b", "ageing", "att:overdue", "kpi:open", "kpi:overdue", "cat:a"]);
  });

  it("puts company and project cards after the KPIs of a layout saved before they existed", () => {
    const now = defaultOrder({
      kpis: ["kpi:open", "kpi:overdue"],
      companies: ["co:1", "co:2"],
      projects: ["proj:1"],
      categories: ["cat:a", "cat:b"],
      attention: ["att:overdue"],
    });
    const l = mergeLayout({ order: ids, sizes: {} }, now);
    expect(l.order).toEqual(now);
    expect(kindOf("co:1")).toBe("company");
    expect(kindOf("proj:1")).toBe("project");
    expect(l.sizes["proj:1"]).toEqual({ w: 8, h: null });
    expect(Object.keys(l.sizes).sort()).toEqual([...now].sort());
  });

  it("clamps saved sizes to what the card allows", () => {
    const l = mergeLayout(
      {
        order: ids,
        sizes: {
          "kpi:open": { w: 1, h: 10 },
          ageing: { w: 99, h: 301 },
          "cat:a": { w: NaN, h: null },
        },
      },
      ids,
    );
    expect(l.sizes["kpi:open"]).toEqual({ w: 3, h: MIN_HEIGHT });
    expect(l.sizes.ageing).toEqual({ w: GRID_COLS, h: 304 });
    expect(l.sizes["cat:a"]).toEqual({ w: 6, h: null });
  });

  it("resizes one card without touching the others, and moves cards", () => {
    const l = mergeLayout(undefined, ids);
    const r = resizeCard(l, "cat:a", { w: 12, h: 160 });
    expect(r.sizes["cat:a"]).toEqual({ w: 12, h: 160 });
    expect(r.sizes["cat:b"]).toEqual(l.sizes["cat:b"]);
    expect(resizeCard(r, "cat:a", { h: null }).sizes["cat:a"]).toEqual({ w: 12, h: null });
    expect(arrayMove(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
  });

  it("offers ten distinct card styles and validates the saved one", () => {
    expect(CARD_STYLES).toHaveLength(10);
    expect(new Set(CARD_STYLES.map((s) => s.id)).size).toBe(10);
    expect(isStyle("glass")).toBe(true);
    expect(isStyle("nope")).toBe(false);
  });

  it("lays out the report cards two to a row and keeps a saved report layout", () => {
    const base = mergeLayout(undefined, REPORT_CARDS);
    expect(base.order).toEqual(REPORT_CARDS);
    expect(Object.values(base.sizes).every((s) => s.w === 12 && s.h === null)).toBe(true);
    const moved = { ...base, order: arrayMove(base.order, 0, 7) };
    const wide = resizeCard(moved, "rep:r5", { w: 24 });
    const again = mergeLayout(JSON.parse(JSON.stringify(wide)), REPORT_CARDS);
    expect(again.order.at(-1)).toBe("rep:r1");
    expect(again.sizes["rep:r5"]!.w).toBe(24);
    expect(resizeCard(base, "rep:r5", { w: 2 }).sizes["rep:r5"]!.w).toBe(8);
  });
});
