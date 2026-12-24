import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  FileText,
  History,
  LayoutGrid,
  Megaphone,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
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
  { to: "/time", label: "Time", icon: History, module: "time" },
  { to: "/attendance", label: "Attendance", icon: CheckCircle2, module: "attendance" },
  { to: "/evaluations", label: "Evaluations", icon: TrendingUp, module: "evaluations" },
  { to: "/report-desk", label: "Written reports", icon: FileText, module: "reports" },
  {
    to: "/reviews",
    label: "Management reviews",
    icon: ShieldCheck,
    module: "reviews",
    tiers: ["admin", "manager"],
  },
  { to: "/checklists", label: "My checklists", icon: CheckSquare, module: "checklists" },
  { to: "/voice", label: "Voice", icon: Megaphone, module: "voice" },
  { to: "/quarantine", label: "Quarantine", icon: AlertTriangle, tiers: ["admin"] },
];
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
