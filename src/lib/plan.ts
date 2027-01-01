import { addDays } from "./dates";

/** The Planning part of a task, as the database keeps it. */
export interface Plan {
  start_date: string | null;
  planned_finish: string | null;
  actual_start: string | null;
  estimated_hours: number | null;
  progress: number;
  auto_progress: boolean;
  depends_on: string[];
  risk: "low" | "medium" | "high" | null;
  risk_note: string | null;
  done_when: string | null;
  tags: string[];
  evaluation_mark: number | null;
}
export interface Health {
  key: "blocked" | "late" | "behind" | "over" | "ok";
  label: string;
  tone: "red" | "amber" | "green";
}
const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 864e5;

/** How far a task should be today if the work were spread evenly over its planned days. */
export function expectedProgress(from: string, to: string, today: string) {
  if (today < from) return 0;
  const all = days(from, to) + 1;
  return Math.min(100, Math.round((days(from, addDays(today, 0)) / all) * 100));
}

/** Everything that is off the plan, worst first; "On plan" when there is a plan and nothing is off. Closed tasks have none. */
export function planHealth(
  p: Partial<Plan> | undefined,
  t: {
    due: string | null;
    closed: boolean;
    notStarted: boolean;
    hours: number;
    blockedBy: string[];
  },
  today: string,
): Health[] {
  if (t.closed) return [];
  const out: Health[] = [];
  if (t.blockedBy.length)
    out.push({ key: "blocked", label: `Blocked by ${t.blockedBy.join(", ")}`, tone: "red" });
  const finish = p?.planned_finish ?? t.due;
  const planned = !!(p?.start_date || p?.planned_finish);
  const late = !!p?.start_date && p.start_date < today && t.notStarted && !p.actual_start;
  if (late) out.push({ key: "late", label: "Starts late", tone: "amber" });
  if (planned && finish) {
    const from = p?.start_date ?? p?.actual_start;
    const missed = finish < today;
    // 15 points of slack: nobody works perfectly evenly
    const slow =
      !late &&
      !!from &&
      from <= finish &&
      (p?.progress ?? 0) < expectedProgress(from, finish, today) - 15;
    if (missed || slow) out.push({ key: "behind", label: "Behind", tone: "red" });
  }
  if (p?.estimated_hours && t.hours > p.estimated_hours)
    out.push({ key: "over", label: "Over hours", tone: "red" });
  if (!out.length && (planned || p?.estimated_hours))
    out.push({ key: "ok", label: "On plan", tone: "green" });
  return out;
}

/** One line for the closed Planning section. */
export const planSummary = (p: Partial<Plan> | undefined, hours: number, health: Health[]) =>
  [
    `${p?.progress ?? 0}%`,
    p?.estimated_hours
      ? `${hours} of ${Number(p.estimated_hours)} hours`
      : hours
        ? `${hours} hours`
        : null,
    ...health.map((h) => h.label),
  ]
    .filter(Boolean)
    .join(" · ");
