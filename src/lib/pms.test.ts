import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { hashPin, validPin } from "./appLock";
import { encodeWav, toBase64 } from "./wav";
import {
  checklistNeedsReset,
  eventOn,
  fileExt,
  fileSize,
  MODULES,
  opensInBrowser,
  projectProgress,
  repeatText,
} from "./pms";

describe("PMS helpers", () => {
  it("works out project progress from tasks unless it is typed in", () => {
    expect(projectProgress({ auto_progress: true, progress: 90 }, { total: 4, closed: 1 })).toBe(
      25,
    );
    expect(projectProgress({ auto_progress: false, progress: 90 }, { total: 4, closed: 1 })).toBe(
      90,
    );
    expect(projectProgress({}, { total: 0, closed: 0 })).toBe(0);
  });
  it("resets recurring checklists only in a new period", () => {
    expect(checklistNeedsReset("daily", "2026-12-23", "2026-12-24")).toBe(true);
    expect(checklistNeedsReset("daily", "2026-12-24", "2026-12-24")).toBe(false);
    expect(checklistNeedsReset("weekly", "2026-12-21", "2026-12-24")).toBe(false);
    expect(checklistNeedsReset("weekly", "2026-12-20", "2026-12-21")).toBe(true);
    expect(checklistNeedsReset("monthly", "2026-12-01", "2026-12-31")).toBe(false);
    expect(checklistNeedsReset("monthly", "2026-12-31", "2027-01-01")).toBe(true);
    expect(checklistNeedsReset("personal", "2020-01-01", "2026-12-24")).toBe(false);
  });
  it("shows an event on every day it covers", () => {
    const e = { event_date: "2026-12-24", end_date: "2026-12-26" };
    expect(
      ["2026-12-23", "2026-12-24", "2026-12-26", "2026-12-27"].map((d) => eventOn(e, d)),
    ).toEqual([false, true, true, false]);
  });
});

describe("PMS migration", () => {
  const sql = readFileSync("docs/database/migrations/2026-12-24-pms-modules.sql", "utf8");
  it("turns on row level security for every table it creates", () => {
    const tables = [...sql.matchAll(/create table public\.(\w+)/g)].map((m) => m[1]);
    const rls = /foreach t in array array\[([^\]]*'notifications')\]/.exec(sql)![1]!;
    expect(tables.length).toBe(19);
    for (const t of tables) expect(rls, t).toContain(`'${t}'`);
  });
  it("knows the same modules as the app", () => {
    const now = readFileSync("docs/database/migrations/2027-01-01-team-access.sql", "utf8");
    const list = /hidden_modules <@ array\[([^\]]*)\]/.exec(now)![1]!.replace(/'/g, "").split(",");
    expect(list.sort()).toEqual(MODULES.map((m) => m[0] as string).sort());
  });
});

describe("Voice and app lock helpers", () => {
  it("writes a valid WAV", () => {
    const w = encodeWav(new Float32Array([0, 1, -1, 2]), 16000);
    expect(new TextDecoder().decode(w.slice(0, 4))).toBe("RIFF");
    const d = new DataView(w.buffer);
    expect([
      d.getUint32(24, true),
      d.getUint32(40, true),
      d.getInt16(46, true),
      d.getInt16(48, true),
      d.getInt16(50, true),
    ]).toEqual([16000, 8, 32767, -32767, 32767]);
    expect(atob(toBase64(w)).length).toBe(w.length);
  });
  it("hashes PINs with their salt", async () => {
    expect(["1234", "123456", "123", "12a4", "1234567"].map(validPin)).toEqual([
      true,
      true,
      false,
      false,
      false,
    ]);
    const h = await hashPin("1234", "a");
    expect(h).toHaveLength(64);
    expect(await hashPin("1234", "a")).toBe(h);
    expect(await hashPin("1234", "b")).not.toBe(h);
  });
});

describe("Repeating tasks and files", () => {
  it("says how a task repeats", () => {
    expect(repeatText({ freq: "daily", every: 1 })).toBe("Every day");
    expect(repeatText({ freq: "weekly", every: 2, days: [4, 1] })).toBe(
      "Every 2 weeks on Mon, Thu",
    );
    expect(repeatText({ freq: "monthly", every: 1, start_date: "2027-01-31" })).toBe(
      "Every month on day 31 (or the last day)",
    );
  });
  it("handles file names, sizes and types", () => {
    expect(["Plan.PDF", "a.tar.gz", "noext", "x.<b>", "n.verylongextension"].map(fileExt)).toEqual([
      ".pdf",
      ".gz",
      "",
      "",
      "",
    ]);
    expect([10, 2048, 5 * 1024 * 1024].map(fileSize)).toEqual(["1 KB", "2 KB", "5.0 MB"]);
    expect(["image/png", "image/svg+xml", "text/html"].map(opensInBrowser)).toEqual([
      true,
      false,
      false,
    ]);
  });
});
