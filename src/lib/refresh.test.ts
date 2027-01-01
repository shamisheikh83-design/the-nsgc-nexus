// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { isBusy, REFRESH_TIMES, refreshLabel } from "./refresh";

const now = 100_000;
const busy = (html: string, last = 0) => {
  document.body.innerHTML = html;
  document.querySelector<HTMLElement>("[autofocus]")?.focus();
  return isBusy(document, last, now);
};
describe("automatic refresh", () => {
  beforeEach(() => (document.body.innerHTML = ""));
  it("offers five times, never one second", () => {
    expect(REFRESH_TIMES.map((t) => t.seconds)).toEqual([0, 15, 30, 60, 300]);
    expect(refreshLabel(300)).toBe("5 minutes");
  });
  it("waits while someone types or has something open", () => {
    expect(busy("<input autofocus>")).toBe(true);
    expect(busy("<textarea autofocus></textarea>")).toBe(true);
    expect(busy('<div role="dialog"><form></form></div>')).toBe(true);
    expect(busy('<div role="menu"></div>')).toBe(true);
  });
  it("goes on while someone only looks", () => {
    expect(busy("<p>Dashboard</p>")).toBe(false);
    expect(busy('<div role="dialog" data-live><p>Task</p></div>')).toBe(false);
    expect(busy('<input type="checkbox" autofocus>')).toBe(false);
  });
  it("waits three seconds after the last tap or scroll", () => {
    expect(busy("", now - 1000)).toBe(true);
    expect(busy("", now - 4000)).toBe(false);
  });
});
