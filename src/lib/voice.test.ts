import { describe, expect, it } from "vitest";
import { groupSent, modelName, nearLimit, sentTo, taskFromText, whoIs, type Draft } from "./voice";
import type { Row } from "./pms";

const row = (id: string, sender_id: string, recipient_id: string | null, audio_path: string) =>
  ({ id, sender_id, recipient_id, audio_path }) as unknown as Row;

describe("voice messages", () => {
  it("names a model and says when a limit is near", () => {
    expect(modelName("gemini-3.8-flash")).toBe("Gemini 3.8 Flash");
    expect([3, 4, 5].map((x) => nearLimit(x, 5))).toEqual(["ok", "near", "full"]);
    expect(nearLimit(99, null)).toBe("ok");
  });
  it("shows the sender one line for a recording sent to several people", () => {
    const g = groupSent(
      [
        row("1", "me", "a", "x"),
        row("2", "me", "b", "x"),
        row("3", "me", null, "y"),
        row("4", "a", "me", "z"),
        row("5", "me", "a", "w"),
      ],
      "me",
    );
    expect(g.map((r) => r.map((v) => v.id))).toEqual([["1", "2"], ["3"], ["4"], ["5"]]);
  });
  it("names the people briefly", () => {
    expect(sentTo(["Ali"])).toBe("Ali");
    expect(sentTo(["Ali", "Sara"])).toBe("Ali and Sara");
    expect(sentTo(["Ali", "Sara", "Omar", "Zain"])).toBe("Ali, Sara and 2 more");
  });
  it("fills the task form in the chosen style", () => {
    const d: Draft = {
      title: {
        mix: "Stock report send karna",
        roman: "Maal ki report",
        english: "Send stock report",
      },
      details: { mix: "a", roman: "b", english: "c" },
      due_date: null,
      assignee: null,
    };
    expect(taskFromText("Whole text.", d, "english", true)).toEqual({
      title: "Send stock report",
      details: "Whole text.",
    });
    expect(taskFromText("Whole text.", d, "roman", false).details).toBe("b");
    expect(taskFromText("Call Ali. Then wait.", null, "mix", true).title).toBe("Call Ali.");
    expect(taskFromText("word ".repeat(60), null, "mix", true).title.length).toBeLessThan(83);
  });
  it("matches a spoken name only when one person fits", () => {
    const p = [
      { value: "1", label: "Sir Munir" },
      { value: "2", label: "Ali Khan" },
      { value: "3", label: "Ali Raza" },
    ];
    expect(whoIs("Munir sahib", p)).toBe("1");
    expect(whoIs("Ali", p)).toBeUndefined();
    expect(whoIs("ali raza", p)).toBe("3");
    expect(whoIs(null, p)).toBeUndefined();
  });
});
