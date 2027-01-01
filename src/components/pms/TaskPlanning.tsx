import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Pill } from "@/components/app/bits";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, Pencil, Plus } from "@/lib/icons";
import { addDays, fmtDate, todayPK } from "@/lib/dates";
import { planHealth, planSummary, type Plan } from "@/lib/plan";
import { repeatText, titleCase, usePms, useHiddenModules, useSave, type Row } from "@/lib/pms";
import { useTaskRights } from "@/lib/mine";
import { useLookups, useSession } from "@/lib/session";
import { canCreateTasks, isAdminTier, type TaskView } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Bar, FormDialog } from "./kit";
import { RepeatForm } from "./Repeat";

interface Sub {
  id: string;
  title: string;
  hours: number;
  mark: number | null;
}
interface Blocker {
  id: string;
  task_code: string;
  title: string | null;
  is_open: boolean;
}
const HEALTH = { red: "#d9534f", amber: "#d99a35", green: "#26966f" };
const RISK = { low: "#26966f", medium: "#d99a35", high: "#d9534f" };

const useFrozen = (id: string) =>
  usePms<{ reason: string }[]>(["task-frozen", id], (sb) =>
    sb.from("task_quarantine").select("reason").eq("task_id", id),
  ).data?.[0];
const useSeries = (id: string) =>
  usePms<{ task_series: Row | null }[]>(["task-series", id], (sb) =>
    sb.from("task_series_tasks").select("task_series(*)").eq("task_id", id),
  ).data?.[0]?.task_series;

/** Which of Repeat and Quarantine the signed-in person gets in the task's three-dot menu. */
export function useTaskSpecials(task: TaskView) {
  const { scope, mode } = useSession();
  const frozen = useFrozen(task.id);
  const db = mode === "supabase";
  return { repeat: db && canCreateTasks(scope), freeze: db && isAdminTier(scope) && !frozen };
}

/** Shown above the details: the task repeats, or is in quarantine. */
export function TaskNotices({ task }: { task: TaskView }) {
  const { scope } = useSession();
  const frozen = useFrozen(task.id);
  const repeats = useSeries(task.id);
  if (!frozen && !repeats) return null;
  return (
    <div className="space-y-2" data-testid="task-notices">
      {frozen && (
        <p
          role="status"
          className="rounded-lg border border-st-amber/50 bg-st-amber/10 px-3 py-2 text-[13px]"
        >
          In quarantine: {frozen.reason}.{" "}
          {isAdminTier(scope) && (
            <Link to="/quarantine" className="font-medium text-st-blue hover:underline">
              Open quarantine
            </Link>
          )}
        </p>
      )}
      {repeats && (
        <p className="text-[13px] text-slate">
          {repeatText(repeats)}
          {!repeats.is_active && " (paused)"}
        </p>
      )}
    </div>
  );
}

/** The windows behind Repeat and Quarantine in the three-dot menu. */
export function TaskSpecialForms({
  task,
  form,
  onClose,
}: {
  task: TaskView;
  form: "repeat" | "freeze" | null;
  onClose: () => void;
}) {
  const { run, busy } = useSave();
  const repeats = useSeries(task.id);
  return (
    <>
      <RepeatForm
        open={form === "repeat"}
        onClose={onClose}
        initial={
          repeats ?? {
            title: task.title,
            details: task.details,
            category_id: task.category_id,
            priority_id: task.priority_id,
            project_id: task.project_id,
            company_id: task.company_id,
            assigned_to_id: task.assigned_to_id,
            start_date: addDays(todayPK(), 1),
          }
        }
      />
      <FormDialog
        open={form === "freeze"}
        onClose={onClose}
        title={`Quarantine ${task.task_code}`}
        busy={busy}
        saveLabel="Quarantine"
        fields={[{ key: "reason", label: "Reason", type: "textarea", required: true }]}
        initial={{}}
        onSave={(v) =>
          run(
            (sb) => sb.rpc("quarantine_task", { p_task: task.id, p_reason: v.reason }),
            "Task quarantined",
          )
        }
      />
    </>
  );
}

/** Planning section of a task: closed at first, with one line that says how the plan stands. */
export function TaskPlanning({ task }: { task: TaskView }) {
  const { scope, mode } = useSession();
  const lk = useLookups();
  const { run, busy } = useSave();
  const hidden = useHiddenModules();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<"edit" | "time" | null>(null);
  const [sub, setSub] = useState<Sub | null>(null);
  const x = usePms<Plan[]>(["extras", task.id], (sb) =>
    sb.from("task_extras").select("*").eq("task_id", task.id),
  );
  const t = usePms<{ hours: number }[]>(["task-time", task.id], (sb) =>
    sb.from("time_entries").select("hours").eq("task_id", task.id),
  );
  const subs = usePms<Sub[]>(["task-subs", task.id, task.subtask_total], (sb) =>
    sb.from("subtasks").select("id,title,hours,mark").eq("task_id", task.id).order("sort_order"),
  );
  const e = x.data?.[0];
  const waits = usePms<Blocker[]>(
    ["task-blockers", task.id, e?.depends_on?.join()],
    (sb) => sb.rpc("task_blockers", { tid: task.id }),
    !!e?.depends_on?.length,
  );
  const frozen = useFrozen(task.id);
  const can = useTaskRights(task);
  if (mode !== "supabase") return null;
  const boss = canCreateTasks(scope);
  const canEdit = !frozen && can.edit;
  const hours = Math.round((t.data ?? []).reduce((n, r) => n + Number(r.hours), 0) * 100) / 100;
  const blockers = e?.depends_on?.length ? (waits.data ?? []) : [];
  const health = planHealth(
    e,
    {
      due: task.due_date,
      closed: task.state === "Closed",
      notStarted: lk.allStatuses.find((s) => s.id === task.status_id)?.system_key === "not_started",
      hours,
      blockedBy: blockers.filter((b) => b.is_open).map((b) => b.task_code),
    },
    todayPK(),
  );
  const mark = {
    key: "mark",
    label: "Mark (0-100)",
    type: "number" as const,
    min: 0,
    max: 100,
    step: 1,
  };
  const facts: [string, React.ReactNode, boolean?][] = [
    ["Planned start", fmtDate(e?.start_date)],
    ["Planned finish", fmtDate(e?.planned_finish)],
    ["Actual start", fmtDate(e?.actual_start)],
    ["Estimated hours", e?.estimated_hours ? Number(e.estimated_hours) : "—"],
    ["Hours logged", hours, !!e?.estimated_hours && hours > Number(e.estimated_hours)],
    ["Mark", e?.evaluation_mark ?? "—"],
  ];
  return (
    <section aria-label="Planning" className="rounded-lg border">
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-light-grey/50"
          >
            <ChevronDown
              className={cn(
                "size-4 shrink-0 text-slate transition-transform",
                !open && "-rotate-90",
              )}
            />
            <span className="meta font-medium uppercase tracking-wide">Planning</span>
            <span
              data-testid="plan-summary"
              className={cn(
                "ml-auto min-w-0 truncate text-[12.5px] text-slate",
                health.some((h) => h.tone === "red") && "text-st-red",
              )}
            >
              {planSummary(e, hours, health)}
            </span>
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="space-y-3 border-t p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-auto flex flex-wrap gap-1.5">
                {health.map((h) => (
                  <Pill key={h.key} color={HEALTH[h.tone]}>
                    {h.label}
                  </Pill>
                ))}
              </span>
              {can.help && !hidden.has("time") && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="max-md:min-h-11"
                  onClick={() => setForm("time")}
                >
                  <Plus />
                  Log time
                </Button>
              )}
              {canEdit && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="max-md:min-h-11"
                  onClick={() => setForm("edit")}
                >
                  <Pencil />
                  Edit plan
                </Button>
              )}
            </div>
            <div>
              <div className="flex items-center gap-3">
                <Bar value={e?.progress ?? 0} />
                <span className="tnum text-[13px]">{e?.progress ?? 0}%</span>
              </div>
              {e?.auto_progress && <p className="meta mt-1">Worked out from the subtasks</p>}
            </div>
            <dl className="grid grid-cols-3 gap-x-2 gap-y-2.5 text-[13.5px]">
              {facts.map(([l, v, red]) => (
                <div key={l}>
                  <dt className="meta">{l}</dt>
                  <dd className={cn("tnum", red && "font-medium text-st-red")}>{v}</dd>
                </div>
              ))}
            </dl>
            {e?.done_when && (
              <div>
                <p className="meta">Done when</p>
                <p className="whitespace-pre-wrap text-[13.5px]">{e.done_when}</p>
              </div>
            )}
            {(e?.risk || e?.risk_note) && (
              <div>
                <p className="meta mb-1">Risk</p>
                <p className="flex flex-wrap items-center gap-2 text-[13.5px]">
                  {e.risk && <Pill color={RISK[e.risk]}>{titleCase(e.risk)}</Pill>}
                  <span className="min-w-0 whitespace-pre-wrap">{e.risk_note}</span>
                </p>
              </div>
            )}
            {blockers.length > 0 && (
              <div>
                <p className="meta mb-1">Depends on</p>
                <ul className="space-y-1 text-[13px]">
                  {blockers.map((b) => (
                    <li key={b.id} className="flex items-center gap-2">
                      <span
                        className={cn(
                          "size-2 shrink-0 rounded-full",
                          b.is_open ? "bg-st-red" : "bg-st-green",
                        )}
                      />
                      <span className="font-medium">{b.task_code}</span>
                      <span className="min-w-0 flex-1 truncate">
                        {b.title ?? "A task you can't open"}
                      </span>
                      <span className="meta">{b.is_open ? "Open" : "Finished"}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {!!e?.tags.length && (
              <p className="flex flex-wrap gap-1.5">
                {e.tags.map((g) => (
                  <span key={g} className="rounded-md bg-light-grey px-2 py-0.5 text-[12px]">
                    {g}
                  </span>
                ))}
              </p>
            )}
            {!!subs.data?.length && (
              <div>
                <p className="meta mb-1">Subtask hours and marks</p>
                <ul className="divide-y rounded-lg border text-[13px]">
                  {subs.data.map((s) => (
                    <li key={s.id} className="flex items-center gap-3 px-3 py-1.5">
                      <span className="min-w-0 flex-1 truncate">{s.title}</span>
                      <span className="tnum">{Number(s.hours)} h</span>
                      <span className="tnum">{s.mark ?? "–"}/100</span>
                      {canEdit && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7 max-md:size-11"
                          aria-label={`Hours and mark for ${s.title}`}
                          onClick={() => setSub(s)}
                        >
                          <Pencil />
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>
      <FormDialog
        open={form === "edit"}
        onClose={() => setForm(null)}
        title={`Planning of ${task.task_code}`}
        busy={busy}
        fields={[
          {
            key: "start_date",
            label: "Planned start",
            type: "date",
            help: "When work should begin",
          },
          {
            key: "planned_finish",
            label: "Planned finish",
            type: "date",
            help: task.due_date
              ? `Your own target, on or before ${fmtDate(task.due_date)}`
              : "Your own target",
          },
          {
            key: "actual_start",
            label: "Actual start",
            type: "date",
            help: "Filled in when the task becomes In Progress",
          },
          {
            key: "estimated_hours",
            label: "Estimated hours",
            type: "number",
            min: 0.25,
            max: 9999,
            help: `${hours} logged so far`,
          },
          {
            key: "auto_progress",
            label: "Work out progress from subtasks",
            type: "bool",
          },
          {
            key: "progress",
            label: "Progress %",
            type: "number",
            min: 0,
            max: 100,
            step: 1,
            when: (v) => !v.auto_progress,
          },
          {
            key: "depends_on",
            label: "Depends on",
            type: "tasks",
            exclude: task.id,
            help: "Tasks that must finish before this one can start",
          },
          {
            key: "risk",
            label: "Risk",
            type: "select",
            options: ["low", "medium", "high"],
            help: "How likely something goes wrong",
          },
          { key: "risk_note", label: "Risk note", help: "What could go wrong" },
          {
            key: "done_when",
            label: "Done when",
            type: "textarea",
            help: "The result that counts as finished",
          },
          { key: "tags", label: "Tags (separate with commas)", wide: !boss },
          ...(boss ? [{ ...mark, key: "evaluation_mark" }] : []),
        ]}
        initial={{ ...e, tags: e?.tags.join(", ") }}
        onSave={(v) => {
          const from = v.start_date as string | null;
          const to = v.planned_finish as string | null;
          if (from && to && to < from) {
            toast.error("The planned finish is before the planned start.");
            return Promise.resolve(false);
          }
          if (to && task.due_date && to > task.due_date && to !== e?.planned_finish) {
            toast.error(`The planned finish is after the due date (${fmtDate(task.due_date)}).`);
            return Promise.resolve(false);
          }
          return run(
            (sb) =>
              sb.from("task_extras").upsert({
                ...v,
                task_id: task.id,
                progress: v.progress ?? e?.progress ?? 0,
                depends_on: v.depends_on ?? [],
                tags: [
                  ...new Set(
                    String(v.tags ?? "")
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  ),
                ],
              }),
            "Planning saved",
          );
        }}
      />
      <FormDialog
        open={form === "time"}
        onClose={() => setForm(null)}
        title="Log time"
        busy={busy}
        fields={[
          { key: "work_date", label: "Date", type: "date", required: true },
          { key: "hours", label: "Hours", type: "number", min: 0.05, max: 24, required: true },
          { key: "notes", label: "Notes", type: "textarea" },
        ]}
        initial={{ work_date: todayPK() }}
        onSave={(v) =>
          run(
            (sb) =>
              sb
                .from("time_entries")
                .insert({ ...v, task_id: task.id, member_id: scope!.memberId }),
            "Time saved",
          )
        }
      />
      <FormDialog
        open={!!sub}
        onClose={() => setSub(null)}
        title={sub?.title ?? ""}
        busy={busy}
        fields={[
          { key: "hours", label: "Hours spent", type: "number", min: 0, max: 9999, required: true },
          ...(boss ? [mark] : []),
        ]}
        initial={{ ...sub }}
        onSave={(v) =>
          run(
            (sb) =>
              sb.rpc("set_subtask_work", {
                p_id: sub!.id,
                p_hours: v.hours,
                p_mark: v.mark ?? null,
                p_set_mark: boss,
              }),
            "Subtask saved",
          )
        }
      />
    </section>
  );
}
