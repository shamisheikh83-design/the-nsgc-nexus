import { describe, expect, it } from "vitest";
import { readAnswer, retryDelay, within } from "./connect";

describe("opening the app", () => {
  it("never takes a slow or broken connection for an app without a database", () => {
    for (const r of [
      { error: { message: "TypeError: Failed to fetch", code: "" }, status: 0 },
      { error: { message: "timeout" } },
      { error: { message: "Bad gateway" }, status: 502 },
      { error: { message: "too many connections", code: "53300" }, status: 503 },
    ])
      expect(readAnswer(r)).toBe("retry");
  });
  it("knows a good answer, an old sign-in and a database that is not set up", () => {
    expect(readAnswer({ error: null, status: 200 })).toBe("ok");
    expect(readAnswer({ error: { code: "PGRST301", message: "JWT expired" }, status: 401 })).toBe(
      "sign-in",
    );
    expect(readAnswer({ error: { code: "PGRST205", message: "no table" }, status: 404 })).toBe(
      "local",
    );
  });
  it("asks again soon, then every 15 seconds, and stops waiting for an answer", async () => {
    expect([1, 2, 3, 4, 9].map(retryDelay)).toEqual([2000, 4000, 8000, 15000, 15000]);
    await expect(within(new Promise(() => {}), 10)).rejects.toThrow("timeout");
    await expect(within(Promise.resolve(1), 10)).resolves.toBe(1);
  });
});
