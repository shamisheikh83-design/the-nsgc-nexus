import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Combobox, DateField, FilterGrid } from "@/components/app/bits";
import {
  ConfirmDelete,
  FormDialog,
  Listing,
  ModulePage,
  Table,
  usePeople,
  type FormField,
} from "@/components/pms/kit";
import { addDays, fmtDate, startOfWeek, todayPK } from "@/lib/dates";
import { exportReportsXlsx } from "@/lib/export";
import { Download, Pencil, Plus } from "@/lib/icons";
import { deleteRow, upsertRow, usePms, useSave, type Row } from "@/lib/pms";
import { useLookups, useSession } from "@/lib/session";
import { canCreateTasks, isAdminTier } from "@/lib/types";

export const Route = createFileRoute("/time")({
  head: () => ({ meta: [{ title: "Time — The NSGC Nexus" }] }),
  component: TimePage,
});

/** Tasks to choose from: the open ones this person can see. */
export function useTaskOptions() {
  const q = usePms<{ id: string; task_code: string; title: string }[]>(["task-options"], (sb) =>
    sb
      .from("tasks_v")
      .select("id,task_code,title")
      .eq("status_closed", false)
      .order("task_code")
      .limit(1000),
  );
  return (q.data ?? []).map((t) => ({ value: t.id, label: `${t.task_code} · ${t.title}` }));
}

function TimePage() {
  const { scope } = useSession();
  const lk = useLookups();
  const people = usePeople();
  const tasks = useTaskOptions();
  const { run, busy } = useSave();
  const today = todayPK();
  const [from, setFrom] = useState(startOfWeek(today));
  const [to, setTo] = useState(addDays(startOfWeek(today), 6));
  const [who, setWho] = useState("");
  const [edit, setEdit] = useState<Row | "new" | null>(null);
  const all = canCreateTasks(scope);
  const admin = isAdminTier(scope);
  const q = usePms(["time", from, to, who], (sb) => {
    let x = sb
      .from("time_entries")
      .select("*, tasks(task_code,title)")
      .gte("work_date", from)
      .lte("work_date", to);
    if (who) x = x.eq("member_id", who);
    return x
      .order("work_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1000);
  });
  const rows = q.data ?? [];
  const byMember = new Map<string, number>();
  for (const r of rows)
    byMember.set(String(r.member_id), (byMember.get(String(r.member_id)) ?? 0) + Number(r.hours));
  const total = rows.reduce((n, r) => n + Number(r.hours), 0);
  const project = (id: unknown) => lk.allProjects.find((p) => p.id === id)?.name ?? "—";
  const task = (r: Row) => r.tasks as { task_code: string; title: string } | null;
  const editing = edit && edit !== "new" ? edit : null;
  const extra =
    editing?.task_id && !tasks.some((t) => t.value === editing.task_id) && task(editing)
      ? [
          {
            value: String(editing.task_id),
            label: `${task(editing)!.task_code} · ${task(editing)!.title}`,
          },
        ]
      : [];
  const fields: FormField[] = [
    ...(admin
      ? [{ key: "member_id", label: "Person", type: "member", required: true } as FormField]
      : []),
    { key: "work_date", label: "Date", type: "date", required: true },
    { key: "hours", label: "Hours", type: "number", min: 0.05, max: 24, required: true },
    { key: "task_id", label: "Task", type: "select", options: [...extra, ...tasks], wide: true },
    { key: "project_id", label: "Project (when there is no task)", type: "project", wide: true },
    { key: "notes", label: "Notes", type: "textarea" },
  ];
  return (
    <ModulePage
      title="Time"
      module="time"
      actions={
        <>
          <Button
            variant="outline"
            disabled={!rows.length}
            onClick={() =>
              exportReportsXlsx(
                [
                  {
                    id: "time",
                    title: "Time",
                    head: ["Person", "Date", "Hours", "Task", "Project", "Notes"],
                    body: rows.map((r) => [
                      people.name(r.member_id),
                      fmtDate(r.work_date as string),
                      Number(r.hours),
                      task(r)?.task_code ?? "",
                      project(r.project_id),
                      String(r.notes ?? ""),
                    ]),
                  },
                ],
                [`${fmtDate(from)} to ${fmtDate(to)}`],
                `time-${from}.xlsx`,
              )
            }
          >
            <Download />
            Excel
          </Button>
          {scope?.role !== "guest" && (
            <Button variant="outline" onClick={() => setEdit("new")}>
              <Plus />
              Log time
            </Button>
          )}
        </>
      }
    >
      <FilterGrid cols={3} active={who ? 1 : 0}>
        <DateField
          ariaLabel="From"
          value={from}
          onChange={(v) => v && setFrom(v)}
          clearable={false}
        />
        <DateField ariaLabel="To" value={to} onChange={(v) => v && setTo(v)} clearable={false} />
        {all && (
          <Combobox
            ariaLabel="Person"
            allowClear
            placeholder="Everyone"
            value={who}
            onChange={setWho}
            options={people.options}
          />
        )}
      </FilterGrid>
      <div className="flex flex-wrap gap-2">
        <span className="card-surface px-3.5 py-2 text-[13px]">
          Total <b className="tnum">{Math.round(total * 100) / 100} h</b>
        </span>
        {[...byMember].map(([id, h]) => (
          <span key={id} className="card-surface px-3.5 py-2 text-[13px]">
            {people.name(id)} <b className="tnum">{Math.round(h * 100) / 100} h</b>
          </span>
        ))}
      </div>
      <Listing q={q} empty="No time logged in these dates.">
        <Table head={["Date", "Person", "Task", "Project", "Hours", "Notes", ""]}>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="whitespace-nowrap">{fmtDate(r.work_date as string)}</td>
              <td>{people.name(r.member_id)}</td>
              <td>
                {task(r) ? (
                  <Link
                    to="/tasks/$code"
                    params={{ code: task(r)!.task_code }}
                    className="text-st-blue hover:underline"
                  >
                    {task(r)!.task_code} · {task(r)!.title}
                  </Link>
                ) : (
                  "—"
                )}
              </td>
              <td>{project(r.project_id)}</td>
              <td className="tnum">{Number(r.hours)}</td>
              <td className="max-w-64 truncate">{String(r.notes ?? "")}</td>
              <td className="whitespace-nowrap text-right">
                {(admin || (r.member_id === scope?.memberId && scope?.role !== "guest")) && (
                  <>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 max-md:size-11"
                      aria-label="Edit time entry"
                      onClick={() => setEdit(r)}
                    >
                      <Pencil />
                    </Button>
                    <ConfirmDelete
                      what="this time entry"
                      onConfirm={() => void run(deleteRow("time_entries", r.id), "Deleted")}
                    />
                  </>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </Listing>
      <FormDialog
        open={!!edit}
        onClose={() => setEdit(null)}
        title={editing ? "Edit time" : "Log time"}
        busy={busy}
        fields={fields}
        initial={editing ?? { member_id: scope?.memberId, work_date: today }}
        onSave={(v) =>
          run(
            upsertRow(
              "time_entries",
              {
                member_id: scope!.memberId,
                ...(editing ? { member_id: editing.member_id } : {}),
                ...v,
              },
              editing?.id,
            ),
            "Time saved",
          )
        }
      />
    </ModulePage>
  );
}
