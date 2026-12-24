import type { IconPackId } from "./appearance";

type PhWeight = "thin" | "light" | "regular" | "bold" | "fill" | "duotone";
export interface IconPackDef {
  id: IconPackId;
  label: string;
  hint: string;
  /** which glyph set draws the icons */
  set: "lucide" | "fluent" | "phosphor";
  weight?: PhWeight;
  stroke?: number;
  /** accent colour for navigation icons (null = follow the theme) */
  accent: string | null;
}
/**
 * Open-licensed glyph sets only: Fluent System Icons (the Windows 11 icon style), Phosphor and Lucide.
 * No operating-system artwork or brand logos are bundled: the macOS, Glass, Linux, Fedora and CentOS packs are
 * style-inspired (weight, fill and accent colour), not copies of those vendors' icons.
 */
export const ICON_PACKS: IconPackDef[] = [
  {
    id: "windows",
    label: "Windows 11",
    hint: "Fluent System Icons, the Windows 11 style",
    set: "fluent",
    accent: null,
  },
  {
    id: "macos",
    label: "macOS",
    hint: "Light, rounded strokes in the style of Apple's symbols",
    set: "phosphor",
    weight: "light",
    accent: null,
  },
  {
    id: "glass",
    label: "Glass",
    hint: "Two-tone, translucent glyphs",
    set: "phosphor",
    weight: "duotone",
    accent: "#2a8fc0",
  },
  {
    id: "linux",
    label: "Linux",
    hint: "Bold symbolic outlines, GNOME style",
    set: "lucide",
    stroke: 2.25,
    accent: null,
  },
  {
    id: "fedora",
    label: "Fedora",
    hint: "Solid glyphs with Fedora blue",
    set: "phosphor",
    weight: "fill",
    accent: "#3c6eb4",
  },
  {
    id: "centos",
    label: "CentOS",
    hint: "Heavy glyphs with CentOS purple",
    set: "phosphor",
    weight: "bold",
    accent: "#932279",
  },
  {
    id: "classic",
    label: "Classic",
    hint: "The original Nexus line icons",
    set: "lucide",
    stroke: 1.75,
    accent: null,
  },
];
export const DEFAULT_ICON_PACK: IconPackId = "windows";
export const iconPackById = (id: string) => ICON_PACKS.find((p) => p.id === id) ?? ICON_PACKS[0]!;
