import { describe, expect, it } from "vitest";
import {
  auditActionLabel,
  auditActions,
  auditChange,
  auditEntity,
  auditRange,
  filterAudit,
} from "./audit";

const rows = [
  { action: "create", actor_id: "a" },
  { action: "insert", actor_id: null },
  { action: "update", actor_id: "a" },
  { action: "password reset", actor_id: "b" },
];
describe("audit log filters", () => {
  it("shows added rows as one action, whoever wrote them", () => {
    expect(auditActions(rows)).toEqual(["insert", "update", "password reset"]);
    expect(rows.map((r) => auditActionLabel(r.action))).toEqual([
      "Added",
      "Added",
      "Changed",
      "Password reset",
    ]);
    expect(filterAudit(rows, { action: "insert" })).toHaveLength(2);
    expect(auditActions([], "delete")).toEqual(["delete"]);
  });
  it("filters by user, and by the system itself", () => {
    expect(filterAudit(rows, { who: "a" })).toHaveLength(2);
    expect(filterAudit(rows, { who: "system" })).toHaveLength(1);
    expect(filterAudit(rows, { who: "a", action: "update" })).toHaveLength(1);
    expect(filterAudit(rows, {})).toHaveLength(4);
  });
  it("takes whole Pakistan days, both ends included", () => {
    expect(auditRange({ from: "2026-12-31", to: "2026-12-31" })).toEqual({
      since: "2026-12-30T19:00:00.000Z",
      before: "2026-12-31T19:00:00.000Z",
    });
    expect(auditRange({})).toEqual({ since: null, before: null });
  });
  it("describes a change", () => {
    expect(auditEntity("team_members")).toBe("Team members");
    expect(
      auditChange({ old_value: { name: "A", x: null }, new_value: { name: "A", x: ["y"] } }),
    ).toBe('A · x: — → ["y"]');
  });
});
