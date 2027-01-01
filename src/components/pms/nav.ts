import {
  BarChart3,
  Building2,
  CalendarDays,
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  LayoutGrid,
  ListChecks,
  ListTree,
  Megaphone,
  Settings,
  ShieldCheck,
  Users,
  type IconComponent,
} from "@/lib/icons";
import { useHiddenModules, type ModuleKey } from "@/lib/pms";
import { useSession } from "@/lib/session";
import type { Role } from "@/lib/types";

export interface MenuEntry {
  to: string;
  label: string;
  icon: IconComponent;
  module?: ModuleKey;
  tiers?: Role[];
  /** pages opened from a button on this one: the menu item stays lit there */
  also?: string[];
  /** shown as a list that opens and closes */
  list?: "categories";
}
/** The menu, in its order on every panel position and on a phone. */
export const MENU: MenuEntry[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/my-tasks", label: "My Projects / Tasks", icon: CheckSquare },
  { to: "/planner", label: "Planner & Checks", icon: CalendarDays },
  { to: "/companies", label: "Companies", icon: Building2, module: "companies" },
  {
    to: "/projects",
    label: "Projects",
    icon: LayoutGrid,
    module: "projects",
    also: ["/quarantine", "/time"],
  },
  { to: "/tasks", label: "All Tasks", icon: ListChecks, also: ["/repeating"] },
  { to: "/voice", label: "Voice", icon: Megaphone, module: "voice" },
  { to: "/categories", label: "Categories", icon: FolderKanban, list: "categories" },
  { to: "/tree", label: "Work Tree", icon: ListTree },
  {
    to: "/reviews",
    label: "Management reviews",
    icon: ShieldCheck,
    module: "reviews",
    tiers: ["admin", "manager"],
  },
  { to: "/people", label: "Team", icon: Users },
  { to: "/reports", label: "Reports", icon: BarChart3 },
  { to: "/settings", label: "Settings", icon: Settings },
];
/** Pages that share one menu item: each is a tab, and the menu opens the first. */
export const PAGE_GROUPS: {
  label: string;
  tabs: { to: string; label: string; module?: ModuleKey }[];
}[] = [
  {
    label: "Team",
    tabs: [
      { to: "/people", label: "People & groups" },
      { to: "/attendance", label: "Attendance", module: "attendance" },
      { to: "/evaluations", label: "Evaluations", module: "evaluations" },
      { to: "/activity", label: "Activity History" },
    ],
  },
  {
    label: "Planner & Checks",
    tabs: [
      { to: "/planner", label: "Planner" },
      { to: "/calendar", label: "Calendar" },
      { to: "/checklists", label: "Checklists", module: "checklists" },
    ],
  },
  {
    label: "Reports",
    tabs: [
      { to: "/reports", label: "Charts & tables" },
      { to: "/report-desk", label: "Generate Reports", module: "reports" },
    ],
  },
];
const clean = (path: string) => path.replace(/(.)\/$/, "$1");
export const groupOf = (path: string) =>
  PAGE_GROUPS.find((g) => g.tabs.some((t) => t.to === clean(path)));

/** Is this menu item the one for the page now open? */
export function isActive(e: Pick<MenuEntry, "to" | "also">, pathname: string): boolean {
  const at = clean(pathname);
  if (e.to === "/") return at === "/";
  const under = (to: string) => at === to || at.startsWith(to + "/");
  const group = groupOf(e.to);
  return under(e.to) || !!e.also?.some(under) || (!!group && groupOf(at) === group);
}

/** The menu items this person can open. */
export function useMenu(): MenuEntry[] {
  const { scope } = useSession();
  const hidden = useHiddenModules();
  return MENU.filter(
    (e) =>
      (!e.module || !hidden.has(e.module)) &&
      (!e.tiers || (!!scope && e.tiers.includes(scope.role))),
  );
}
