import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Lock, Pencil, Plus, RotateCcw } from "@/lib/icons";
import { addDays, fmtDate, todayPK } from "@/lib/dates";
import { repeatText, usePms, useHiddenModules, useSave, type Row } from "@/lib/pms";
import { useSession } from "@/lib/session";
import { canCreateTasks, isAdminTier, type TaskView } from "@/lib/types";
import { Bar, FormDialog } from "./kit";
import { RepeatForm } from "./Repeat";

interface Extras {
  start_date: string | null;
  tags: string[];
  progress: number;
  evaluation_mark: number | null;
}
interface Sub {
  id: string;
  title: string;
  hours: number;
  mark: number | null;
}

/** Planning section of a task: start date, tags, progress, mark, logged hours, subtask hours and marks, quarantine. */
export function TaskPlanning({ task }: { task: TaskView }) {
  const { scope, mode } = useSession();
  const { run, busy } = useSave();
  const hidden = useHiddenModules();
  const [form, setForm] = useState<"edit" | "time" | "freeze" | "repeat" | null>(null);
  const [sub, setSub] = useState<Sub | null>(null);
  const x = usePms<Extras[]>(["extras", task.id], (sb) =>
    sb.from("task_extras").select("*").eq("task_id", task.id),
  );
  const t = usePms<{ hours: number }[]>(["task-time", task.id], (sb) =>
    sb.from("time_entries").select("hours").eq("task_id", task.id),
  );
  const f = usePms<{ reason: string }[]>(["task-frozen", task.id], (sb) =>
    sb.from("task_quarantine").select("reason").eq("task_id", task.id),
  );
  const subs = usePms<Sub[]>(["task-subs", task.id, task.subtask_total], (sb) =>
    sb.from("subtasks").select("id,title,hours,mark").eq("task_id", task.id).order("sort_order"),
  );
  const series = usePms<{ task_series: Row | null }[]>(["task-series", task.id], (sb) =>
    sb.from("task_series_tasks").select("task_series(*)").eq("task_id", task.id),
  );
  if (mode !== "supabase") return null;
  const repeats = series.data?.[0]?.task_series;
  const e = x.data?.[0];
  const frozen = f.data?.[0];
  const boss = canCreateTasks(scope);
  const canEdit =
    !frozen && scope?.role !== "guest" && (boss || task.assigned_to_id === scope?.memberId);
  const hours = (t.data ?? []).reduce((n, r) => n + Number(r.hours), 0);
  const mark = {
    key: "mark",
    label: "Mark (0-100)",
    type: "number" as const,
    min: 0,
    max: 100,
    step: 1,
  };
  return (
    <section aria-label="Planning" className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <p className="meta mr-auto font-medium uppercase tracking-wide">Planning</p>
        {scope?.role !== "guest" && !hidden.has("time") && (
          <Button size="sm" variant="ghost" onClick={() => setForm("time")}>
            <Plus />
            Log time
          </Button>
        )}
        {canEdit && (
          <Button size="sm" variant="ghost" onClick={() => setForm("edit")}>
            <Pencil />
            Edit
          </Button>
        )}
        {boss && (
          <Button size="sm" variant="ghost" onClick={() => setForm("repeat")}>
            <RotateCcw />
            Repeat
          </Button>
        )}
        {isAdminTier(scope) && !frozen && (
          <Button size="sm" variant="ghost" onClick={() => setForm("freeze")}>
            <Lock />
            Quarantine
          </Button>
        )}
      </div>
      {repeats && (
        <p className="text-[13px]">
          {repeatText(repeats)}
          {!repeats.is_active && " (paused)"}
        </p>
      )}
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
      <div className="flex items-center gap-3">
        <Bar value={e?.progress ?? 0} />
        <span className="tnum text-[13px]">{e?.progress ?? 0}%</span>
      </div>
      <dl className="grid grid-cols-3 gap-2 text-[13.5px]">
        <div>
          <dt className="meta">Start date</dt>
          <dd>{fmtDate(e?.start_date)}</dd>
        </div>
        <div>
          <dt className="meta">Hours logged</dt>
          <dd className="tnum">{hours}</dd>
        </div>
        <div>
          <dt className="meta">Mark</dt>
          <dd className="tnum">{e?.evaluation_mark ?? "—"}</dd>
        </div>
      </dl>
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
      )}
      <FormDialog
        open={form === "edit"}
        onClose={() => setForm(null)}
        title="Planning"
        busy={busy}
        fields={[
          { key: "start_date", label: "Start date", type: "date" },
          { key: "progress", label: "Progress %", type: "number", min: 0, max: 100, step: 1 },
          { key: "tags", label: "Tags (separate with commas)", wide: true },
          ...(boss ? [{ ...mark, key: "evaluation_mark" }] : []),
        ]}
        initial={{ ...e, tags: e?.tags.join(", ") }}
        onSave={(v) =>
          run(
            (sb) =>
              sb.from("task_extras").upsert({
                ...v,
                task_id: task.id,
                progress: v.progress ?? 0,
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
          )
        }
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
      <RepeatForm
        open={form === "repeat"}
        onClose={() => setForm(null)}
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
        onClose={() => setForm(null)}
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
