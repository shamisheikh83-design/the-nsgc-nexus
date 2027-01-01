import { describe, expect, it } from "vitest";
import { holderOf, reportRights, saveButtons, seenAt } from "./reports";
import type { Row } from "./pms";

const r = (status: string, x: object = {}) =>
  ({ id: "r", author_id: "w", reviewer_id: "h", informed_ids: ["i"], status, ...x }) as Row;
const who = (id: string, role = "user", access = "member") => ({ id, role, access });

describe("report flow", () => {
  it("is with one person at a time", () => {
    for (const s of ["submitted", "forwarded", "rerouted", "updated"])
      expect(holderOf(r(s))).toBe("h");
    for (const s of ["draft", "saved", "reverted"]) expect(holderOf(r(s))).toBe("w");
    for (const s of ["approved", "closed"]) expect(holderOf(r(s))).toBeNull();
  });
  it("only that person acts on it", () => {
    expect(reportRights(r("forwarded"), who("h"))).toMatchObject({ act: true, edit: true });
    expect(reportRights(r("forwarded"), who("i"))).toMatchObject({
      act: false,
      edit: false,
      informed: true,
      remark: true,
    });
    expect(reportRights(r("forwarded"), who("a", "admin", "admin"))).toMatchObject({
      act: false,
      edit: false,
      passOn: true,
    });
  });
  it("the writer changes it until it is closed, and may reopen it", () => {
    expect(reportRights(r("updated"), who("w"))).toMatchObject({ act: false, edit: true });
    expect(reportRights(r("closed"), who("w"))).toMatchObject({
      edit: false,
      remark: false,
      reopen: true,
    });
    expect(reportRights(r("closed"), who("h")).reopen).toBe(false);
    expect(reportRights(r("closed"), who("s", "admin", "super_user")).reopen).toBe(true);
  });
  it("offers the ways to save that fit", () => {
    const k = (x: Row | null) => saveButtons(x).map((b) => b.key);
    expect(k(null)).toEqual(["draft", "save"]);
    expect(k(r("draft"))).toEqual(["update", "save"]);
    expect(k(r("reverted"))).toEqual(["update", "save"]);
    expect(k(r("forwarded"))).toEqual(["update"]);
  });
  it("counts seen only since the last change", () => {
    const h = [{ id: "1", action: "seen", actor_id: "i", at: "2027-01-01T10:00:00Z" }] as Row[];
    expect(seenAt(h, "i", "2027-01-01T09:00:00+00:00")).toBeTruthy();
    expect(seenAt(h, "i", "2027-01-01T11:00:00+00:00")).toBeNull();
  });
});
