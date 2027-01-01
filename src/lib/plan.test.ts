import { describe, expect, it } from "vitest";
import { expectedProgress, planHealth, planSummary } from "./plan";

const today = "2027-01-11";
const t = { due: "2027-01-20", closed: false, notStarted: false, hours: 0, blockedBy: [] };
const keys = (...a: Parameters<typeof planHealth>) => planHealth(...a).map((h) => h.key);
describe("planning", () => {
  it("expects steady progress between the planned days", () => {
    expect(expectedProgress("2027-01-01", "2027-01-20", today)).toBe(50);
    expect(expectedProgress("2027-01-12", "2027-01-20", today)).toBe(0);
    expect(expectedProgress("2027-01-01", "2027-01-05", today)).toBe(100);
  });
  it("says nothing without a plan, or when the task is closed", () => {
    expect(keys(undefined, t, today)).toEqual([]);
    expect(
      keys({ planned_finish: "2027-01-01", progress: 0 }, { ...t, closed: true }, today),
    ).toEqual([]);
  });
  it("is on plan within 15 points, behind beyond that or after the planned finish", () => {
    const p = { start_date: "2027-01-01", planned_finish: "2027-01-20" };
    expect(keys({ ...p, progress: 36 }, t, today)).toEqual(["ok"]);
    expect(keys({ ...p, progress: 30 }, t, today)).toEqual(["behind"]);
    expect(
      keys({ start_date: "2027-01-01", planned_finish: "2027-01-10", progress: 95 }, t, today),
    ).toEqual(["behind"]);
  });
  it("starts late only while nobody has started", () => {
    const p = { start_date: "2027-01-08", planned_finish: "2027-01-20", progress: 0 };
    expect(keys(p, { ...t, notStarted: true }, today)).toEqual(["late"]);
    expect(keys({ ...p, actual_start: "2027-01-09", progress: 20 }, t, today)).toEqual(["ok"]);
  });
  it("shows blocked and over hours, and sums up in one line", () => {
    const p = { estimated_hours: 10, progress: 40 };
    const h = planHealth(p, { ...t, hours: 12, blockedBy: ["T-012"] }, today);
    expect(planSummary(p, 12, h)).toBe("40% · 12 of 10 hours · Blocked by T-012 · Over hours");
    expect(planSummary(undefined, 0, [])).toBe("0%");
  });
});
