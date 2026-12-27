import {
  AlertTriangle,
  FileText,
  LayoutGrid,
  Megaphone,
  RotateCcw,
  ShieldCheck,
  Users,
  type IconComponent,
} from "@/lib/icons";
import { useHiddenModules, type ModuleKey } from "@/lib/pms";
import { useSession } from "@/lib/session";
import type { Role } from "@/lib/types";

interface Entry {
  to: string;
  label: string;
  icon: IconComponent;
  module?: ModuleKey;
  tiers?: Role[];
}
const ENTRIES: Entry[] = [
  { to: "/projects", label: "Projects", icon: LayoutGrid },
  { to: "/repeating", label: "Repeating tasks", icon: RotateCcw, tiers: ["admin", "manager"] },
  { to: "/people", label: "Team", icon: Users },
  { to: "/report-desk", label: "Written reports", icon: FileText, module: "reports" },
  {
    to: "/reviews",
    label: "Management reviews",
    icon: ShieldCheck,
    module: "reviews",
    tiers: ["admin", "manager"],
  },
  { to: "/voice", label: "Voice", icon: Megaphone, module: "voice" },
  { to: "/quarantine", label: "Quarantine", icon: AlertTriangle, tiers: ["admin"] },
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
];
export const groupOf = (path: string) =>
  PAGE_GROUPS.find((g) => g.tabs.some((t) => t.to === path.replace(/(.)\/$/, "$1")));

/** The PMS pages this person can open. */
export function usePmsNav(): Entry[] {
  const { scope } = useSession();
  const hidden = useHiddenModules();
  return ENTRIES.filter(
    (e) =>
      (!e.module || !hidden.has(e.module)) &&
      (!e.tiers || (!!scope && e.tiers.includes(scope.role))),
  );
}
