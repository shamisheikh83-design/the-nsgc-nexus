/**
 * Nexus themes. Each theme is a hue + a softness; the whole palette is derived from those two numbers so
 * every theme keeps the same contrast rules (checked in themes.test.ts). The CSS for all themes is generated
 * from this file (`bun run themes` -> src/themes.generated.css), so nothing here can drift from what ships.
 *
 * "Slight mid-level colours": backgrounds are soft tints, never white-hot or black, and the accent colour sits in
 * the middle of its range.
 */
export type ThemeMode = "light" | "dark";
export interface ThemeDef {
  id: string;
  label: string;
  mode: ThemeMode;
  /** hue 0-360 */
  h: number;
  /** softness / saturation 0-100 */
  s: number;
  /** light page with a deep-coloured navigation panel and bolder accents */
  deep?: boolean;
  /** white page, panel and cards: flat, or with cards raised on a soft shadow */
  white?: "flat" | "raised";
}

export const DEFAULT_LIGHT = "nexus";
export const DEFAULT_DARK = "midnight";

export const THEMES: ThemeDef[] = [
  { id: "nexus", label: "Nexus (default)", mode: "light", h: 214, s: 30 },
  // 15 light
  { id: "sage", label: "Sage Mist", mode: "light", h: 140, s: 26 },
  { id: "sky", label: "Sky Haze", mode: "light", h: 205, s: 46 },
  { id: "lavender", label: "Lavender Dusk", mode: "light", h: 262, s: 38 },
  { id: "peach", label: "Peach Cream", mode: "light", h: 22, s: 62 },
  { id: "rose", label: "Coral Rose", mode: "light", h: 6, s: 52 },
  { id: "seafoam", label: "Seafoam", mode: "light", h: 168, s: 38 },
  { id: "sand", label: "Sand Dune", mode: "light", h: 38, s: 42 },
  { id: "mint", label: "Mint Breeze", mode: "light", h: 152, s: 44 },
  { id: "periwinkle", label: "Periwinkle", mode: "light", h: 232, s: 46 },
  { id: "honey", label: "Honey", mode: "light", h: 44, s: 58 },
  { id: "aqua", label: "Aqua Wash", mode: "light", h: 186, s: 46 },
  { id: "burgundy", label: "Burgundy Blush", mode: "light", h: 336, s: 40 },
  { id: "steel", label: "Steel Blue", mode: "light", h: 214, s: 24 },
  { id: "lilac", label: "Lilac Grey", mode: "light", h: 290, s: 22 },
  { id: "olive", label: "Olive Grove", mode: "light", h: 76, s: 32 },
  // 6 deep-colour light themes: a light page, a dark-coloured panel, bolder accents
  { id: "ink", label: "Ink Navy", mode: "light", h: 222, s: 46, deep: true },
  { id: "pine", label: "Pine Forest", mode: "light", h: 152, s: 38, deep: true },
  { id: "claret", label: "Claret Wine", mode: "light", h: 345, s: 44, deep: true },
  { id: "lagoon", label: "Lagoon Teal", mode: "light", h: 194, s: 50, deep: true },
  { id: "amethyst", label: "Amethyst", mode: "light", h: 275, s: 36, deep: true },
  { id: "cocoa", label: "Cocoa Brown", mode: "light", h: 24, s: 34, deep: true },
  // 3 white themes: everything white, in the default text colours or burgundy
  { id: "white", label: "Pure White", mode: "light", h: 214, s: 30, white: "flat" },
  { id: "white-raised", label: "White Raised", mode: "light", h: 214, s: 30, white: "raised" },
  { id: "white-burgundy", label: "White Burgundy", mode: "light", h: 345, s: 60, white: "raised" },
  // 5 dark
  { id: "midnight", label: "Midnight Slate", mode: "dark", h: 222, s: 38 },
  { id: "deepteal", label: "Deep Teal", mode: "dark", h: 180, s: 44 },
  { id: "plum", label: "Plum Night", mode: "dark", h: 300, s: 30 },
  { id: "forest", label: "Forest Dusk", mode: "dark", h: 146, s: 32 },
  { id: "espresso", label: "Espresso", mode: "dark", h: 24, s: 28 },
];
export const LIGHT_THEMES = THEMES.filter((t) => t.mode === "light" && !t.deep && !t.white);
export const WHITE_THEMES = THEMES.filter((t) => t.white);
export const DEEP_THEMES = THEMES.filter((t) => t.deep);
export const DARK_THEMES = THEMES.filter((t) => t.mode === "dark");
export const themeById = (id: string | undefined) => THEMES.find((t) => t.id === id);

/* ---- colour maths ------------------------------------------------------------------------ */
export function hsl(h: number, s: number, l: number): string {
  const S = Math.max(0, Math.min(100, s)) / 100,
    L = Math.max(0, Math.min(100, l)) / 100;
  const a = S * Math.min(L, 1 - L);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = L - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)));
    return Math.round(c * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}
const lin = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
export function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}
/** WCAG contrast ratio between two #rrggbb colours */
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

/* ---- palette ----------------------------------------------------------------------------- */
export interface Palette {
  bg: string;
  surface: string;
  border: string;
  lightGrey: string;
  softBlue: string;
  navy: string;
  slate: string;
  primary: string;
  primaryFg: string;
  ring: string;
  /** navigation panel background and its selected-item fill */
  side: string;
  sideAccent: string;
  /** text on the panel, its quieter text, and the panel's own button */
  sideFg: string;
  sideMuted: string;
  sideBtn: string;
  sideBtnFg: string;
}
/** Step a colour's lightness (down for light themes, up for dark) until it reads against every background. */
function readable(
  h: number,
  s: number,
  start: number,
  dir: 1 | -1,
  against: string[],
  min: number,
) {
  let l = start;
  for (let i = 0; i < 60; i++) {
    const c = hsl(h, s, l);
    if (against.every((bg) => contrast(c, bg) >= min)) return c;
    l += dir * 1;
  }
  return hsl(h, s, l);
}

/** The original Nexus look, kept exactly. */
const NEXUS: Palette = {
  bg: "#f5f7fa",
  surface: "#ffffff",
  border: "#e2e7ee",
  lightGrey: "#eef1f5",
  softBlue: "#e9f0f8",
  navy: "#17243a",
  slate: "#344b68",
  primary: "#17243a",
  primaryFg: "#ffffff",
  ring: "#4388d6",
  side: "#eaf0f7",
  sideAccent: "#d6e3f3",
  sideFg: "#17243a",
  sideMuted: "#344b68",
  sideBtn: "#17243a",
  sideBtnFg: "#ffffff",
};

/** White themes keep the Nexus text colours; the burgundy one swaps every text and button colour. */
const WHITE: Palette = { ...NEXUS, bg: "#ffffff", side: "#ffffff" };
const WHITE_BURGUNDY: Palette = {
  ...WHITE,
  border: "#ecdfe3",
  lightGrey: "#faf3f5",
  softBlue: "#f8e9ed",
  navy: "#800020",
  slate: "#8c3a50",
  primary: "#800020",
  ring: "#b23a55",
  sideAccent: "#f3dbe1",
  sideFg: "#800020",
  sideMuted: "#8c3a50",
  sideBtn: "#800020",
};
/** The soft shadow that lifts cards off a white page. */
export const RAISED = "0 1px 2px rgb(15 23 42 / 0.06), 0 6px 16px -4px rgb(15 23 42 / 0.16)";

export function palette(t: ThemeDef): Palette {
  if (t.id === DEFAULT_LIGHT) return NEXUS;
  if (t.white) return t.id === "white-burgundy" ? WHITE_BURGUNDY : WHITE;
  const { h, s } = t;
  if (t.mode === "light") {
    const bg = hsl(h, s * 0.55 + 8, 94);
    const surface = hsl(h, s * 0.35, 99);
    const lightGrey = hsl(h, s * 0.45 + 6, 90);
    const softBlue = hsl(h, s * 0.65 + 10, 85);
    const deep = !!t.deep;
    // the navigation panel: soft tint, or (deep themes) a dark colour with light text
    const side = deep ? hsl(h, s * 0.55 + 14, 20) : hsl(h, s * 0.5 + 10, 90);
    const sideAccent = deep ? hsl(h, s * 0.55 + 12, 31) : hsl(h, s * 0.7 + 14, 81);
    const primary = readable(h, s * 0.85 + 12, deep ? 30 : 34, -1, [bg, "#ffffff"], 4.6);
    const navy = hsl(h, Math.min(s, 40) * 0.9 + 6, 14);
    const slate = readable(
      h,
      s * 0.5 + 6,
      31,
      -1,
      deep
        ? [bg, surface, lightGrey, softBlue]
        : [bg, surface, lightGrey, softBlue, side, sideAccent],
      4.6,
    );
    const sideFg = deep ? hsl(h, 30, 96) : navy;
    return {
      side,
      sideAccent,
      sideFg,
      sideMuted: deep ? readable(h, 24, 76, 1, [side, sideAccent], 4.6) : slate,
      sideBtn: deep ? sideFg : primary,
      sideBtnFg: deep ? side : "#ffffff",
      bg,
      surface,
      lightGrey,
      softBlue,
      border: hsl(h, s * 0.4 + 6, 85),
      navy,
      slate,
      primary,
      primaryFg: "#ffffff",
      ring: readable(h, s + 15, 46, -1, [bg, surface], 3.2),
    };
  }
  const bg = hsl(h, s * 0.4 + 6, 11);
  const surface = hsl(h, s * 0.36 + 6, 15);
  const lightGrey = hsl(h, s * 0.32 + 6, 21);
  const softBlue = hsl(h, s * 0.5 + 8, 28);
  const side = hsl(h, s * 0.4 + 6, 8);
  const sideAccent = hsl(h, s * 0.5 + 8, 22);
  const primaryFg = hsl(h, 40, 9);
  const navy = hsl(h, s * 0.3 + 6, 94);
  const slate = readable(
    h,
    s * 0.25 + 6,
    74,
    1,
    [bg, surface, lightGrey, softBlue, side, sideAccent],
    4.6,
  );
  const primary = readable(h, s * 0.8 + 14, 66, 1, [bg, primaryFg], 4.6);
  return {
    side,
    sideAccent,
    sideFg: navy,
    sideMuted: slate,
    sideBtn: primary,
    sideBtnFg: primaryFg,
    bg,
    surface,
    lightGrey,
    softBlue,
    border: hsl(h, s * 0.3 + 6, 27),
    navy,
    slate,
    primary,
    primaryFg,
    ring: readable(h, s + 15, 62, 1, [bg, surface], 3.2),
  };
}

/** CSS custom properties for one theme (these override the defaults in styles.css). */
export function themeVars(t: ThemeDef): Record<string, string> {
  const p = palette(t);
  return {
    "color-scheme": t.mode,
    "--background": p.bg,
    "--foreground": p.navy,
    "--card": p.surface,
    "--card-foreground": p.navy,
    "--popover": p.surface,
    "--popover-foreground": p.navy,
    "--primary": p.primary,
    "--primary-foreground": p.primaryFg,
    "--secondary": p.lightGrey,
    "--secondary-foreground": p.navy,
    "--muted": p.lightGrey,
    "--muted-foreground": p.slate,
    "--accent": p.lightGrey,
    "--accent-foreground": p.navy,
    "--border": p.border,
    "--input": p.border,
    "--ring": p.ring,
    "--sidebar": p.side,
    "--sidebar-foreground": p.sideFg,
    "--sidebar-primary": p.sideBtn,
    "--sidebar-primary-foreground": p.sideBtnFg,
    "--side-line": p.border,
    "--sidebar-accent": p.sideAccent,
    "--sidebar-accent-foreground": p.navy,
    "--sidebar-border": p.border,
    "--sidebar-ring": p.ring,
    "--navy": p.navy,
    "--slate": p.slate,
    "--soft-blue": p.softBlue,
    "--light-grey": p.lightGrey,
    "--surface": p.surface,
    ...(t.white && {
      "--shadow-card": t.white === "raised" ? RAISED : "none",
      "--shadow-dash": t.white === "raised" ? RAISED : "none",
    }),
  };
}

/* ---- page background palettes --------------------------------------------------------------- */
export interface BackgroundDef {
  id: string;
  label: string;
  h: number;
  s: number;
}
/** Colours for the page behind the cards. Light mode uses a pale tint, dark mode a deep one, from the same hue. */
export const BACKGROUNDS: BackgroundDef[] = [
  { id: "snow", label: "Snow", h: 210, s: 20 },
  { id: "ivory", label: "Ivory", h: 48, s: 42 },
  { id: "sand", label: "Sand", h: 34, s: 34 },
  { id: "peach", label: "Peach", h: 18, s: 62 },
  { id: "blush", label: "Blush", h: 345, s: 48 },
  { id: "lilac", label: "Lilac", h: 270, s: 38 },
  { id: "sky", label: "Sky", h: 205, s: 56 },
  { id: "aqua", label: "Aqua", h: 184, s: 46 },
  { id: "mint", label: "Mint", h: 150, s: 38 },
  { id: "sage", label: "Sage", h: 104, s: 24 },
  { id: "slate", label: "Slate", h: 218, s: 14 },
  { id: "graphite", label: "Graphite", h: 0, s: 0 },
];
export const backgroundById = (id: string | undefined) => BACKGROUNDS.find((b) => b.id === id);
export const backgroundColor = (b: BackgroundDef, mode: ThemeMode) =>
  mode === "light" ? hsl(b.h, b.s * 0.6, 94.5) : hsl(b.h, b.s * 0.45, 10);
export const backgroundVars = (id: string, mode: ThemeMode): Record<string, string> => {
  const b = backgroundById(id);
  return b ? { "--background": backgroundColor(b, mode) } : {};
};

/** Deep themes: inside the navigation panel the usual colour tokens flip to the panel's light-on-dark set. */
function sideScopeCss(t: ThemeDef): string {
  const p = palette(t);
  const v: Record<string, string> = {
    "color-scheme": "dark",
    "--foreground": p.sideFg,
    "--navy": p.sideFg,
    "--card-foreground": p.sideFg,
    "--popover": p.side,
    "--popover-foreground": p.sideFg,
    "--slate": p.sideMuted,
    "--muted-foreground": p.sideMuted,
    "--background": p.side,
    "--card": p.side,
    "--surface": p.side,
    "--light-grey": p.sideAccent,
    "--soft-blue": p.sideAccent,
    "--secondary": p.sideAccent,
    "--accent": p.sideAccent,
    "--accent-foreground": p.sideFg,
    "--border": p.sideAccent,
    "--input": p.sideAccent,
    "--primary": p.sideBtn,
    "--primary-foreground": p.sideBtnFg,
  };
  const body = Object.entries(v)
    .map(([k, x]) => `  ${k}: ${x};`)
    .join("\n");
  return `html[data-theme="${t.id}"] .side-scope {\n${body}\n}`;
}

export function themeCss(): string {
  const blocks = THEMES.filter((t) => t.id !== DEFAULT_LIGHT).map((t) => {
    const body = Object.entries(themeVars(t))
      .map(([k, v]) => `  ${k}: ${v};`)
      .join("\n");
    let css = `html[data-theme="${t.id}"] {\n${body}\n}`;
    // links are text too
    if (t.id === "white-burgundy")
      css += `\n\nhtml[data-theme="${t.id}"] .text-st-blue {\n  color: var(--navy);\n}`;
    if (t.deep) css += `\n\n${sideScopeCss(t)}`;
    return css;
  });
  const bgs = BACKGROUNDS.flatMap((b) => [
    `html[data-bg="${b.id}"] {\n  --background: ${backgroundColor(b, "light")};\n}`,
    `html[data-bg="${b.id}"][data-mode="dark"] {\n  --background: ${backgroundColor(b, "dark")};\n}`,
  ]);
  return `/* GENERATED by scripts/gen-themes.ts from src/lib/themes.ts. Do not edit by hand. */\n\n${blocks.join("\n\n")}\n\n/* page background palettes (after the themes so they win) */\n${bgs.join("\n")}\n`;
}
