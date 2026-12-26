import { useSyncExternalStore } from "react";
import { iconPackById } from "./iconPacks";
import {
  DEFAULT_DARK,
  DEFAULT_LIGHT,
  THEMES,
  backgroundById,
  backgroundColor,
  palette,
  themeById,
  type ThemeMode,
} from "./themes";

/**
 * Light/dark mode and the chosen theme for each mode. Saved on this device (so the sign-in screen is themed too),
 * applied to <html> as data-theme / data-mode / .dark. The same logic runs in the inline script in the page head,
 * so the right theme is on screen before the first paint.
 */
export type IconPackId = "windows" | "macos" | "glass" | "linux" | "fedora" | "centos" | "classic";
export const ICON_PACK_IDS: IconPackId[] = [
  "windows",
  "macos",
  "glass",
  "linux",
  "fedora",
  "centos",
  "classic",
];
/** Where the navigation panel sits. */
/** The design of the sign-in screen (chosen in Settings, Appearance; saved on this device). */
export type LoginId =
  | "classic"
  | "split"
  | "preview"
  | "night"
  | "journey"
  | "executive"
  | "aurora"
  | "bento"
  | "team"
  | "tour";
export const LOGIN_IDS: LoginId[] = [
  "classic",
  "split",
  "preview",
  "night",
  "journey",
  "executive",
  "aurora",
  "bento",
  "team",
  "tour",
];
/** "actual": normal size (100% zoom) filling the screen, scrolling if needed. "scale": the whole design is scaled to fit the window, never scrolling. */
export type LoginFit = "actual" | "scale";
export const LOGIN_FITS: LoginFit[] = ["actual", "scale"];
export type Dock = "left" | "right" | "top" | "bottom";
export const DOCKS: Dock[] = ["left", "right", "top", "bottom"];
export interface Appearance {
  mode: ThemeMode;
  light: string;
  dark: string;
  /** icon pack for the whole app */
  icons: IconPackId;
  /** page background palette ("theme" = the theme's own background) */
  bg: string;
  /** side of the screen the navigation panel is docked to */
  dock: Dock;
  /** design of the sign-in screen */
  login: LoginId;
  /** how the sign-in design is sized on the screen */
  loginFit: LoginFit;
}
export const APPEARANCE_KEY = "nx.appearance";
export const DEFAULT_APPEARANCE: Appearance = {
  mode: "light",
  light: DEFAULT_LIGHT,
  dark: DEFAULT_DARK,
  icons: "windows",
  bg: "theme",
  dock: "left",
  login: "classic",
  loginFit: "actual",
};

/** Runs in <head> before the app: keep it tiny and dependency free. */
export const APPEARANCE_BOOT_SCRIPT = `(function(){try{var a=JSON.parse(localStorage.getItem(${JSON.stringify(APPEARANCE_KEY)})||"{}");var m=a.mode==="dark"?"dark":"light";var t=m==="dark"?(a.dark||${JSON.stringify(DEFAULT_DARK)}):(a.light||${JSON.stringify(DEFAULT_LIGHT)});var d=document.documentElement;d.setAttribute("data-theme",t);d.setAttribute("data-mode",m);if(m==="dark")d.classList.add("dark");if(a.bg&&a.bg!=="theme")d.setAttribute("data-bg",a.bg);}catch(e){}})();`;

const valid = (id: unknown, mode: ThemeMode, fallback: string) => {
  const t = typeof id === "string" ? themeById(id) : undefined;
  return t && t.mode === mode ? t.id : fallback;
};
export function normalize(raw: Partial<Appearance> | null | undefined): Appearance {
  return {
    mode: raw?.mode === "dark" ? "dark" : "light",
    light: valid(raw?.light, "light", DEFAULT_LIGHT),
    dark: valid(raw?.dark, "dark", DEFAULT_DARK),
    icons: ICON_PACK_IDS.includes(raw?.icons as IconPackId)
      ? (raw!.icons as IconPackId)
      : "windows",
    bg:
      typeof raw?.bg === "string" && (raw.bg === "theme" || backgroundById(raw.bg))
        ? raw.bg
        : "theme",
    dock: DOCKS.includes(raw?.dock as Dock) ? (raw!.dock as Dock) : "left",
    login: LOGIN_IDS.includes(raw?.login as LoginId) ? (raw!.login as LoginId) : "classic",
    loginFit: LOGIN_FITS.includes(raw?.loginFit as LoginFit)
      ? (raw!.loginFit as LoginFit)
      : "actual",
  };
}

let cache: Appearance | null = null;
const listeners = new Set<() => void>();

function read(): Appearance {
  if (typeof window === "undefined") return DEFAULT_APPEARANCE;
  try {
    return normalize(JSON.parse(window.localStorage.getItem(APPEARANCE_KEY) ?? "{}"));
  } catch {
    return DEFAULT_APPEARANCE;
  }
}
export const getAppearance = () => (cache ??= read());
export const activeThemeId = (a: Appearance) => (a.mode === "dark" ? a.dark : a.light);

/** Put the appearance on the page (attributes, dark class, browser bar colour). */
export function applyAppearance(a: Appearance) {
  if (typeof document === "undefined") return;
  const id = activeThemeId(a);
  const d = document.documentElement;
  d.setAttribute("data-theme", id);
  d.setAttribute("data-mode", a.mode);
  d.classList.toggle("dark", a.mode === "dark");
  if (a.bg !== "theme") d.setAttribute("data-bg", a.bg);
  else d.removeAttribute("data-bg");
  d.setAttribute("data-dock", a.dock);
  const accent = iconPackById(a.icons).accent;
  if (accent) d.style.setProperty("--nav-icon", `color-mix(in srgb, ${accent} 72%, var(--navy))`);
  else d.style.removeProperty("--nav-icon");
  const t = themeById(id);
  const meta = document.querySelector('meta[name="theme-color"]');
  const bgDef = backgroundById(a.bg);
  if (t && meta)
    meta.setAttribute("content", bgDef ? backgroundColor(bgDef, a.mode) : palette(t).bg);
}

export function setAppearance(patch: Partial<Appearance>) {
  cache = normalize({ ...getAppearance(), ...patch });
  try {
    window.localStorage.setItem(APPEARANCE_KEY, JSON.stringify(cache));
  } catch {
    /* private mode: the choice lasts for this visit */
  }
  applyAppearance(cache);
  listeners.forEach((l) => l());
}
/** Pick a theme: it becomes the theme for its own mode, and the app switches to that mode. */
export function chooseTheme(id: string) {
  const t = THEMES.find((x) => x.id === id);
  if (!t) return;
  setAppearance({
    ...(t.mode === "dark" ? { mode: "dark", dark: id } : { mode: "light", light: id }),
    // a white theme means a white page, so a background colour picked earlier is dropped
    ...(t.white && { bg: "theme" }),
  });
}
export const toggleDarkMode = (on: boolean) => setAppearance({ mode: on ? "dark" : "light" });

/** Call once on the client: apply the saved choice and follow changes made in other tabs. */
export function initAppearance() {
  if (typeof window === "undefined") return () => {};
  cache = read();
  applyAppearance(cache);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== APPEARANCE_KEY) return;
    cache = read();
    applyAppearance(cache);
    listeners.forEach((l) => l());
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

export const subscribeAppearance = (l: () => void) => (listeners.add(l), () => listeners.delete(l));
export const setIconPack = (icons: IconPackId) => setAppearance({ icons });
export const setBackground = (bg: string) => setAppearance({ bg });
export const setDock = (dock: Dock) => setAppearance({ dock });
export const setLoginFit = (loginFit: LoginFit) => setAppearance({ loginFit });
export const setLogin = (login: LoginId) => setAppearance({ login });

export function useAppearance() {
  const a = useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    getAppearance,
    () => DEFAULT_APPEARANCE,
  );
  return a;
}
