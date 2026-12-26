import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronDown, Plus } from "@/lib/icons";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useActions } from "@/components/app/actions";
import { EmptyState, FlagBadge, VoiceTag } from "@/components/app/bits";
import { PageBody, PageHeader } from "@/components/app/Page";
import { QuickAddRow } from "@/components/app/QuickAdd";
import { StatusMenu } from "@/components/app/TaskTable";
import { fmtDate } from "@/lib/dates";
import { invalidateData, useMySubtasks, useMyTasks, useTasks } from "@/lib/hooks";
import { MY_GROUPS, type MyGroupKey } from "@/lib/queries";
import { useLookups, useSession } from "@/lib/session";
import { useQueryClient } from "@tanstack/react-query";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { canCreateTasks, type Project, type TaskView } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/my-tasks")({
  head: () => ({ meta: [{ title: "My Projects / Tasks — The NSGC Nexus" }] }),
  component: MyTasks,
});

function Row({ t }: { t: TaskView }) {
  const act = useActions();
  const { scope } = useSession();
  // tasks in "my projects" may belong to other people: only their owner (or a manager) can act on them
  const canAct =
    !!scope &&
    scope.role !== "guest" &&
    (canCreateTasks(scope) || t.assigned_to_id === scope.memberId);
  const [note, setNote] = useState("");
  return (
    <li className="space-y-2 px-3.5 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <Link
          to="/tasks/$code"
          params={{ code: t.task_code }}
          className="min-h-11 min-w-0 flex-1 basis-60 max-md:flex max-md:flex-col max-md:justify-center"
        >
          <span className="meta font-medium">
            {t.task_code} · {t.category_name}
          </span>
          <span
            className={cn(
              "block text-[14px] font-medium leading-snug",
              t.state === "Closed" && "text-muted-foreground",
            )}
          >
            {t.title}
          </span>
        </Link>
        <span className="text-[13px] text-slate tnum">
          {t.due_date ? fmtDate(t.due_date) : "No due date"}
        </span>
        <FlagBadge flag={t.flag} />
        {t.source === "voice" && <VoiceTag />}
        {canAct ? (
          <StatusMenu task={t} />
        ) : (
          <span className="meta">
            {t.assignee_name} · {t.status_name}
          </span>
        )}
        {canAct && t.state === "Open" && (
          <Button
            size="sm"
            variant="outline"
            className="max-md:min-h-11"
            onClick={() => void act.complete(t)}
          >
            Done
          </Button>
        )}
      </div>
      <form
        hidden={!canAct}
        onSubmit={async (e) => {
          e.preventDefault();
          if (note.trim() && (await act.addProgress(t, note))) setNote("");
        }}
      >
        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          aria-label={`Add update to ${t.task_code}`}
          placeholder={t.latest_update ? `Last: ${t.latest_update}` : "Add update — press Enter"}
          className="h-8 text-[13px] max-md:min-h-11"
        />
      </form>
    </li>
  );
}

/** A project assigned to me, with the tasks under it. */
function ProjectCard({ p }: { p: Project }) {
  const lk = useLookups();
  const q = useTasks({ projectId: p.id, state: "all" }, "default", "asc", 1, 100);
  const rows = q.data?.rows ?? [];
  const open = rows.filter((t) => t.state === "Open").length;
  const [shut, setShut] = useState(false);
  return (
    <section className="card-surface overflow-hidden" data-project={p.id}>
      <button
        type="button"
        aria-expanded={!shut}
        onClick={() => setShut((x) => !x)}
        className="flex min-h-11 w-full items-center gap-2 px-3.5 py-2.5 text-left hover:bg-light-grey/60"
      >
        <ChevronDown
          className={cn("size-4 text-slate transition-transform", shut && "-rotate-90")}
        />
        <span className="min-w-0 flex-1">
          <span className="section-title block truncate">{p.name}</span>
          <span className="meta block truncate">
            {lk.allCompanies.find((c) => c.id === p.company_id)?.name ?? "—"}
          </span>
        </span>
        <span className="rounded-md bg-light-grey px-1.5 text-xs font-medium text-slate tnum">
          {open} open · {rows.length} total
        </span>
      </button>
      {!shut &&
        (q.isLoading ? (
          <Skeleton className="m-3 h-10" />
        ) : rows.length ? (
          <ul className="divide-y border-t">
            {rows.map((t) => (
              <Row key={t.id} t={t} />
            ))}
          </ul>
        ) : (
          <p className="border-t px-3.5 py-4 text-[13px] text-muted-foreground">
            No tasks in this project yet.
          </p>
        ))}
    </section>
  );
}

function MySubtasks() {
  const q = useMySubtasks();
  const { scope, backend } = useSession();
  const qc = useQueryClient();
  const rows = q.data ?? [];
  if (!rows.length) return null;
  const open = rows.filter((s) => !s.is_done).length;
  return (
    <section className="card-surface overflow-hidden" aria-label="My subtasks">
      <div className="flex items-center gap-2 px-3.5 py-2.5">
        <h2 className="section-title">Subtasks assigned to me</h2>
        <span className="rounded-md bg-light-grey px-1.5 text-xs font-medium text-slate tnum">
          {open} open
        </span>
      </div>
      <ul className="divide-y border-t">
        {rows.map((s) => (
          <li
            key={s.id}
            className="flex flex-wrap items-center gap-3 px-3.5 py-2.5 max-md:min-h-11"
          >
            <label className="flex items-center justify-center max-md:-ml-2 max-md:size-11">
              <Checkbox
                checked={s.is_done}
                aria-label={`${s.title}: done`}
                onCheckedChange={async (c) => {
                  try {
                    await backend.updateSubtask(scope!, s.id, { is_done: c === true });
                    invalidateData(qc);
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Could not save.");
                  }
                }}
              />
            </label>
            <span
              className={cn(
                "min-w-0 flex-1 basis-48 text-[14px]",
                s.is_done && "text-muted-foreground line-through",
              )}
            >
              {s.title}
            </span>
            <Link
              to="/tasks/$code"
              params={{ code: s.task_code }}
              className="meta min-h-11 content-center hover:underline md:min-h-0"
            >
              {s.task_code} · {s.task_title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function MyTasks() {
  const { member, scope } = useSession();
  const q = useMyTasks({});
  const lk = useLookups();
  const subs = useMySubtasks();
  const act = useActions();
  const [closed, setClosed] = useState<Record<string, boolean>>({ completed: true });
  const canCreate = canCreateTasks(scope);
  const data = q.data;
  const total = data ? Object.values(data).reduce((a, g) => a + g.length, 0) : 0;
  const myProjects = lk.allProjects.filter((p) => p.is_active && p.assigned_to_id === member?.id);
  const everything = total + myProjects.length + (subs.data?.length ?? 0);
  if (!member)
    return (
      <>
        <PageHeader title="My Projects / Tasks" />
        <PageBody>
          <div className="card-surface">
            <EmptyState text="Your login isn't linked to a team member yet. Ask an admin to link it in Settings." />
          </div>
        </PageBody>
      </>
    );
  return (
    <>
      <PageHeader title="My Projects / Tasks" />
      <PageBody>
        {canCreate && <QuickAddRow />}
        {q.isLoading ? (
          <Skeleton className="h-48 w-full rounded-[10px]" />
        ) : everything === 0 ? (
          <div className="card-surface">
            <EmptyState
              text="No projects, tasks or subtasks are assigned to you right now."
              action={
                canCreate ? (
                  <Button onClick={() => act.newTask()}>
                    <Plus />
                    New Task
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            {myProjects.length > 0 && (
              <div className="space-y-3" aria-label="My projects">
                <h2 className="page-title !text-[15px]">Projects</h2>
                {myProjects.map((p) => (
                  <ProjectCard key={p.id} p={p} />
                ))}
              </div>
            )}
            {total > 0 && <h2 className="page-title !text-[15px]">Tasks</h2>}
            {MY_GROUPS.map((g) => {
              const rows = data?.[g.key as MyGroupKey] ?? [];
              if (!rows.length && g.key !== "overdue") return null;
              const collapsed = closed[g.key];
              return (
                <section key={g.key} className="card-surface overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={!collapsed}
                    onClick={() => setClosed((c) => ({ ...c, [g.key]: !c[g.key] }))}
                    className="flex min-h-11 w-full items-center gap-2 px-3.5 py-2.5 text-left hover:bg-light-grey/60"
                  >
                    <ChevronDown
                      className={cn(
                        "size-4 text-slate transition-transform",
                        collapsed && "-rotate-90",
                      )}
                    />
                    <h2 className="section-title">{g.label}</h2>
                    <span
                      className={cn(
                        "rounded-md px-1.5 text-xs font-medium tnum",
                        g.key === "overdue" && rows.length
                          ? "bg-st-red/10 text-st-red"
                          : "bg-light-grey text-slate",
                      )}
                    >
                      {rows.length}
                    </span>
                  </button>
                  {!collapsed &&
                    (rows.length ? (
                      <ul className="divide-y border-t">
                        {rows.map((t) => (
                          <Row key={t.id} t={t} />
                        ))}
                      </ul>
                    ) : (
                      <p className="border-t px-3.5 py-4 text-[13px] text-muted-foreground">
                        No overdue tasks.
                      </p>
                    ))}
                </section>
              );
            })}
            <MySubtasks />
          </>
        )}
      </PageBody>
    </>
  );
}
