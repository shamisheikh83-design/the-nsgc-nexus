import { describe, expect, it } from "vitest";
import { DOCKS, LOGIN_FITS, LOGIN_IDS, normalize } from "./appearance";
import { CONCEPTS, LOGIN_SCREENS } from "@/components/app/LoginScreens";
import { ICON_PACKS, iconPackById } from "./iconPacks";

describe("appearance settings", () => {
  it("falls back to safe defaults for missing or damaged saved values", () => {
    expect(normalize(undefined)).toEqual({
      mode: "light",
      light: "nexus",
      dark: "midnight",
      icons: "windows",
      bg: "theme",
      dock: "left",
      login: "classic",
      loginFit: "actual",
    });
    const bad = normalize({
      mode: "x",
      light: "nope",
      icons: "zzz",
      bg: "zzz",
      dock: "diagonal",
    } as never);
    expect(bad.icons).toBe("windows");
    expect(bad.bg).toBe("theme");
    expect(bad.dock).toBe("left");
    expect(bad.login).toBe("classic");
  });
  it("keeps a valid login screen and offers ten distinct designs covering every id", () => {
    expect(normalize({ login: "night" } as never).login).toBe("night");
    expect(normalize({ login: "zzz" } as never).login).toBe("classic");
    expect(LOGIN_SCREENS).toHaveLength(10);
    expect(LOGIN_SCREENS.map((l) => l.id).sort()).toEqual([...LOGIN_IDS].sort());
    expect(new Set(LOGIN_SCREENS.map((l) => l.purpose)).size).toBe(10);
    expect(CONCEPTS.length).toBeGreaterThanOrEqual(8);
  });
  it("keeps valid choices", () => {
    const a = normalize({
      mode: "dark",
      dark: "plum",
      icons: "centos",
      bg: "mint",
      dock: "bottom",
    });
    expect(a).toMatchObject({
      mode: "dark",
      dark: "plum",
      icons: "centos",
      bg: "mint",
      dock: "bottom",
    });
  });
  it("keeps a valid login screen fit and defaults to 100%", () => {
    expect([...LOGIN_FITS].sort()).toEqual(["actual", "scale"]);
    expect(normalize({ loginFit: "scale" } as never).loginFit).toBe("scale");
    expect(normalize({ loginFit: "huge" } as never).loginFit).toBe("actual");
  });
  it("can dock the panel on all four sides", () => {
    expect([...DOCKS].sort()).toEqual(["bottom", "left", "right", "top"]);
  });
  it("offers the seven icon packs, Windows 11 first and as the default", () => {
    expect(ICON_PACKS.map((p) => p.id)).toEqual([
      "windows",
      "macos",
      "glass",
      "linux",
      "fedora",
      "centos",
      "classic",
    ]);
    expect(iconPackById("nope").id).toBe("windows");
    expect(iconPackById("windows").set).toBe("fluent");
  });
});
