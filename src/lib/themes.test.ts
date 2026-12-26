import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  BACKGROUNDS,
  DARK_THEMES,
  DEEP_THEMES,
  LIGHT_THEMES,
  RAISED,
  THEMES,
  WHITE_THEMES,
  backgroundColor,
  contrast,
  palette,
  themeCss,
  themeVars,
} from "./themes";

describe("themes", () => {
  it("has the default, 15 soft light, 6 deep-colour light, 3 white and 5 dark themes, all with unique ids and names", () => {
    expect(LIGHT_THEMES).toHaveLength(16); // 15 soft + the default Nexus theme
    expect(DEEP_THEMES).toHaveLength(6);
    expect(WHITE_THEMES).toHaveLength(3);
    expect(DARK_THEMES).toHaveLength(5);
    expect(THEMES).toHaveLength(30);
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(30);
    expect(new Set(THEMES.map((t) => t.label)).size).toBe(30);
    for (const t of DEEP_THEMES) expect(t.mode).toBe("light");
  });

  it("keeps src/themes.generated.css in step with the definitions (run `bun run themes`)", () => {
    expect(readFileSync("src/themes.generated.css", "utf8")).toBe(themeCss());
  });

  it("gives every theme a distinct look (no two share a background)", () => {
    const lightAll = [...LIGHT_THEMES, ...DEEP_THEMES];
    const light = new Set(lightAll.map((t) => palette(t).bg));
    const dark = new Set(DARK_THEMES.map((t) => palette(t).bg));
    expect(light.size).toBe(lightAll.length);
    expect(dark.size).toBe(DARK_THEMES.length);
  });

  it("offers 12 distinct background palettes in light and dark", () => {
    expect(BACKGROUNDS).toHaveLength(12);
    for (const mode of ["light", "dark"] as const)
      expect(new Set(BACKGROUNDS.map((b) => backgroundColor(b, mode))).size).toBe(12);
  });

  describe.each(THEMES.map((t) => [t.label, t] as const))("%s", (_label, t) => {
    const p = palette(t);
    it("has readable text everywhere it is used", () => {
      for (const bg of [p.bg, p.surface]) {
        expect(contrast(p.navy, bg), "main text").toBeGreaterThanOrEqual(7);
        expect(contrast(p.slate, bg), "secondary text").toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(p.navy, p.lightGrey), "text on hover fill").toBeGreaterThanOrEqual(7);
      expect(contrast(p.slate, p.lightGrey), "secondary text on hover fill").toBeGreaterThanOrEqual(
        4.5,
      );
      expect(
        contrast(p.navy, p.softBlue),
        "text on selected row / active nav",
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(p.slate, p.softBlue),
        "secondary text on selected row",
      ).toBeGreaterThanOrEqual(4.5);
    });
    it("has a button colour with readable label text and a visible focus ring", () => {
      expect(contrast(p.primaryFg, p.primary), "button label").toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.primary, p.bg), "button against page").toBeGreaterThanOrEqual(3);
      expect(contrast(p.ring, p.bg), "focus ring").toBeGreaterThanOrEqual(3);
    });
    it("themes the navigation panel with readable text and a visible selected item", () => {
      expect(contrast(p.sideFg, p.side), "text on panel").toBeGreaterThanOrEqual(7);
      expect(contrast(p.sideMuted, p.side), "secondary text on panel").toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.sideFg, p.sideAccent), "selected item").toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.sideMuted, p.sideAccent), "secondary on selected").toBeGreaterThanOrEqual(
        4.5,
      );
      expect(contrast(p.sideBtnFg, p.sideBtn), "panel button label").toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.sideBtn, p.side), "panel button against panel").toBeGreaterThanOrEqual(3);
      if (!t.white) expect(p.side).not.toBe(p.bg);
      expect(contrast(p.sideAccent, p.side), "selected item visible").toBeGreaterThan(1.12);
    });
    it("stays readable on every page background palette for its mode", () => {
      for (const b of BACKGROUNDS) {
        const bg = backgroundColor(b, t.mode);
        expect(contrast(p.navy, bg), `${b.id}: text`).toBeGreaterThanOrEqual(7);
        expect(contrast(p.slate, bg), `${b.id}: secondary text`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(p.primary, bg), `${b.id}: button`).toBeGreaterThanOrEqual(3);
        expect(contrast(p.ring, bg), `${b.id}: focus ring`).toBeGreaterThanOrEqual(3);
        expect(bg, `${b.id}: card stands out`).not.toBe(p.surface);
      }
    });
    it("keeps surfaces distinguishable from the page", () => {
      // white themes are white on white by design: the border (and shadow) marks the card
      if (!t.white) expect(p.bg).not.toBe(p.surface);
      expect(contrast(p.border, p.surface)).toBeGreaterThan(1.05);
    });
  });
});

describe("deep-colour light themes", () => {
  it("have a dark panel under a light page, and flip the panel's colour tokens", () => {
    for (const t of DEEP_THEMES) {
      const p = palette(t);
      expect(contrast(p.navy, p.bg), `${t.id}: page text`).toBeGreaterThanOrEqual(7);
      expect(contrast(p.side, "#ffffff"), `${t.id}: panel is dark`).toBeGreaterThanOrEqual(8);
      expect(themeCss()).toContain(`html[data-theme="${t.id}"] .side-scope`);
    }
  });
});

describe("white themes", () => {
  it("are white everywhere, raised only where asked, with the default or burgundy text", () => {
    const [flat, raised, burgundy] = WHITE_THEMES;
    for (const t of WHITE_THEMES) {
      const p = palette(t);
      expect([p.bg, p.surface, p.side]).toEqual(["#ffffff", "#ffffff", "#ffffff"]);
    }
    expect(themeVars(flat!)["--shadow-card"]).toBe("none");
    expect(themeVars(raised!)["--shadow-card"]).toBe(RAISED);
    expect(themeVars(burgundy!)["--shadow-card"]).toBe(RAISED);
    const usual = palette(THEMES[0]!);
    expect(palette(flat!).navy).toBe(usual.navy);
    expect(palette(raised!).slate).toBe(usual.slate);
    expect(palette(burgundy!).navy).toBe("#800020");
  });
});
