import { describe, expect, it } from "vitest";
import { ALL_QUOTAS, limitOf, quotaLevel, quotaPercent, quotaWarnings, showAmount } from "./quota";

const MB = 1024 ** 2;
describe("quota monitor", () => {
  it("shows amounts as people read them", () => {
    expect(showAmount(15_414_963, "bytes")).toBe("15 MB");
    expect(showAmount(958_490, "bytes")).toBe("0.9 MB");
    expect(showAmount(5 * 1024 * MB, "bytes")).toBe("5 GB");
    expect(showAmount(50_000, "count")).toBe("50,000");
    expect(quotaPercent(2, 50_000)).toBe("under 1%");
    expect(quotaPercent(0, 10)).toBe("0%");
  });
  it("turns amber at 70% and red at 90%", () => {
    expect([69, 70, 89, 90, 120].map((n) => quotaLevel(n, 100))).toEqual([
      "ok",
      "high",
      "high",
      "full",
      "full",
    ]);
  });
  it("warns only about what is known and high, against the Super User's own limits", () => {
    expect(quotaWarnings({ database: 15 * MB, transfer: null }, {})).toEqual([]);
    expect(quotaWarnings({ database: 360 * MB }, {})).toMatchObject([
      { key: "database", level: 70 },
    ]);
    expect(quotaWarnings({ database: 360 * MB }, { database: 400 * MB })[0]!.level).toBe(90);
    expect(quotaWarnings({ database: 360 * MB }, { database: 8000 * MB })).toEqual([]);
  });
  it("has keys the database accepts", () => {
    for (const d of ALL_QUOTAS) expect(d.key).toMatch(/^[a-z_]{2,40}$/);
    expect(limitOf(ALL_QUOTAS[0]!, { database: 0 })).toBe(500 * MB);
  });
});
