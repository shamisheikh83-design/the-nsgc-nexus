import { useNavigate } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  MessageSquarePlus,
  MoreHorizontal,
  ExternalLink,
} from "@/lib/icons";
import { useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { fmtDate, fmtDateTime } from "@/lib/dates";
import { useLookups, type Prefs, useSession } from "@/lib/session";
import { useIsMobile } from "@/hooks/use-mobile";
import type { SortKey, TaskView } from "@/lib/types";
import { canWorkOn } from "@/lib/types";
import { useTaskRights } from "@/lib/mine";
import { useActions } from "./actions";
import {
  Avatar,
  CategoryIcon,
  DateField,
  FlagBadge,
  VoiceTag,
  PriorityBadge,
  StatusPill,
  EmptyState,
} from "./bits";

export const COLUMN_DEFS: { key: string; label: string; sort?: SortKey; className?: string }[] = [
  { key: "code", label: "Task ID", sort: "code", className: "w-[84px] whitespace-nowrap" },
  { key: "task", label: "Task", sort: "title", className: "min-w-[220px]" },
  { key: "category", label: "Category", sort: "category", className: "w-[150px]" },
  { key: "company", label: "Company", sort: "company", className: "w-[120px] max-w-[140px]" },
  {
    key: "assignee",
    label: "Assigned To",
    sort: "assignee",
    className: "w-[110px] whitespace-nowrap",
  },
  { key: "priority", label: "Priority", sort: "priority", className: "w-[100px]" },
  { key: "status", label: "Status", sort: "status", className: "w-[150px]" },
  { key: "latest", label: "Latest Update", sort: "latest", className: "min-w-[200px]" },
  { key: "due", label: "Due Date", sort: "due", className: "w-[120px] whitespace-nowrap" },
  { key: "flag", label: "Flag", className: "w-[120px] whitespace-nowrap" },
  {
    key: "days",
    label: "Days Open",
    sort: "days",
    className: "w-[90px] whitespace-nowrap text-right",
  },
];

export function useOpenTask() {
  const nav = useNavigate();
  return (code: string) =>
    nav({ to: "/tasks/$code", params: { code }, search: ((p: unknown) => p) as never });
}

export function StatusMenu({ task }: { task: TaskView }) {
  const lk = useLookups();
  const act = useActions();
  const { scope } = useSession();
  const [open, setOpen] = useState(false);
  const group = (closed: boolean) => lk.statuses.filter((s) => s.is_closed === closed);
  if (!canWorkOn(scope, task))
    return <StatusPill name={task.status_name} color={task.status_color} />;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Change status of ${task.task_code}`}
          className="rounded-md hover:bg-light-grey max-md:inline-flex max-md:min-h-11 max-md:items-center max-md:px-1"
          onClick={(e) => e.stopPropagation()}
        >
          <StatusPill name={task.status_name} color={task.status_color} />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-52 p-1" align="start" onClick={(e) => e.stopPropagation()}>
        {[false, true].map((closed) => (
          <div key={String(closed)}>
            <p className="px-2 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              {closed ? "Closed" : "Open"}
            </p>
            {group(closed).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setOpen(false);
                  void act.setStatus(task, s.id);
                }}
                className={cn(
                  "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-light-grey max-md:min-h-11",
                  s.id === task.status_id && "bg-soft-blue",
                )}
              >
                <span className="size-1.5 rounded-full" style={{ backgroundColor: s.color }} />
                {s.name}
              </button>
            ))}
          </div>
        ))}
      </PopoverContent>
    </Popover>
  );
}
export function PriorityMenu({ task }: { task: TaskView }) {
  const lk = useLookups();
  const act = useActions();
  const { scope } = useSession();
  const [open, setOpen] = useState(false);
  if (!canWorkOn(scope, task))
    return <PriorityBadge name={task.priority_name} color={task.priority_color} />;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Change priority of ${task.task_code}`}
          className="rounded-md hover:bg-light-grey max-md:inline-flex max-md:min-h-11 max-md:items-center max-md:px-1"
          onClick={(e) => e.stopPropagation()}
        >
          <PriorityBadge name={task.priority_name} color={task.priority_color} />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-40 p-1" align="start" onClick={(e) => e.stopPropagation()}>
        {lk.priorities.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setOpen(false);
              act.setPriority(task, p.id);
            }}
            className={cn(
              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-light-grey max-md:min-h-11",
              p.id === task.priority_id && "bg-soft-blue",
            )}
          >
            <span className="size-1.5 rounded-full" style={{ backgroundColor: p.color }} />
            {p.name}
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}
export function DueMenu({ task }: { task: TaskView }) {
  const act = useActions();
  const { scope } = useSession();
  if (!canWorkOn(scope, task))
    return <span className="px-1">{task.due_date ? fmtDate(task.due_date) : "No date"}</span>;
  return (
    <DateField value={task.due_date} chips min={undefined} onChange={(v) => act.setDue(task, v)}>
      <button
        type="button"
        aria-label={`Change due date of ${task.task_code}`}
        onClick={(e) => e.stopPropagation()}
        className="rounded-md px-1 py-0.5 text-left hover:bg-light-grey max-md:inline-flex max-md:min-h-11 max-md:items-center"
      >
        {task.due_date ? (
          fmtDate(task.due_date)
        ) : (
          <span className="text-muted-foreground">Set date</span>
        )}
      </button>
    </DateField>
  );
}
export function RowMenu({ task }: { task: TaskView }) {
  const act = useActions();
  const can = useTaskRights(task);
  const open = useOpenTask();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Actions for ${task.task_code}`}
          className="size-8 shrink-0 opacity-60 hover:opacity-100 group-hover:opacity-100 max-md:size-11"
          onClick={(e) => e.stopPropagation()}
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        {can.help && (
          <DropdownMenuItem onSelect={() => act.openProgress(task)}>
            <MessageSquarePlus />
            Update Progress
          </DropdownMenuItem>
        )}
        {can.edit && task.state === "Open" && (
          <DropdownMenuItem onSelect={() => void act.complete(task)}>
            <CheckCircle2 />
            Mark Completed
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => open(task.task_code)}>
          <ExternalLink />
          Open
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Cell({ col, t }: { col: string; t: TaskView }) {
  const muted = t.state === "Closed";
  switch (col) {
    case "code":
      return <span className="font-medium text-slate">{t.task_code}</span>;
    case "task":
      return (
        <span className="block">
          <span className={cn("line-clamp-2 font-medium", muted && "text-muted-foreground")}>
            {t.title}
          </span>
          {(t.project_name || t.subtask_total > 0 || t.source === "voice") && (
            <span className="meta mt-0.5 flex flex-wrap items-center gap-x-2">
              {t.source === "voice" && <VoiceTag />}
              {t.project_name && <span title="Project">▸ {t.project_name}</span>}
              {t.subtask_total > 0 && (
                <span title="Subtasks done">
                  {t.subtask_done}/{t.subtask_total} subtasks
                </span>
              )}
            </span>
          )}
        </span>
      );
    case "category":
      return (
        <span className="flex items-center gap-2">
          <CategoryIcon name={t.category_icon} color={t.category_color} size={22} />
          <span className="truncate">{t.category_name}</span>
        </span>
      );
    case "company":
      return <span className="truncate">{t.company_name}</span>;
    case "assignee":
      return (
        <span className="flex items-center gap-1.5" title={t.assignee_name}>
          <Avatar name={t.assignee_name} size={22} />
          {t.assignee_code}
        </span>
      );
    case "priority":
      return <PriorityMenu task={t} />;
    case "status":
      return <StatusMenu task={t} />;
    case "latest":
      return t.latest_update ? (
        <span className="block min-w-0" title={t.latest_update}>
          <span className="block truncate">{t.latest_update}</span>
          <span className="meta">{fmtDate(t.latest_update_at?.slice(0, 10))}</span>
        </span>
      ) : (
        <span className="text-muted-foreground">—</span>
      );
    case "due":
      return <DueMenu task={t} />;
    case "flag":
      return <FlagBadge flag={t.flag} />;
    case "days":
      return <span className="tnum">{t.days_open}</span>;
    default:
      return null;
  }
}

export interface Selection {
  ids: Set<string>;
  onToggle: (id: string) => void;
  onToggleMany: (ids: string[], on: boolean) => void;
}

export function TaskCard({ t, selection }: { t: TaskView; selection?: Selection }) {
  const open = useOpenTask();
  const picked = selection?.ids.has(t.id) ?? false;
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => open(t.task_code)}
      onKeyDown={(e) => {
        if (e.key === "Enter") open(t.task_code);
      }}
      className={cn(
        "card-surface block w-full cursor-pointer p-3.5 text-left",
        t.state === "Closed" && "opacity-80",
        picked && "ring-2 ring-st-blue/60",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        {selection && (
          <label
            onClick={(e) => e.stopPropagation()}
            className="-ml-2 -mt-2 flex size-11 shrink-0 cursor-pointer items-center justify-center"
          >
            <Checkbox
              checked={picked}
              onCheckedChange={() => selection.onToggle(t.id)}
              aria-label={`Select ${t.task_code}`}
              className="size-5"
            />
          </label>
        )}
        <div className="min-w-0 flex-1">
          <p className="meta font-medium">
            {t.task_code} · {t.category_name}
          </p>
          <p
            className={cn(
              "mt-0.5 text-[15px] font-medium leading-snug",
              t.state === "Closed" && "text-muted-foreground",
            )}
          >
            {t.title}
          </p>
        </div>
        <RowMenu task={t} />
      </div>
      {t.latest_update && (
        <p className="mt-1.5 line-clamp-2 text-[13px] text-slate">{t.latest_update}</p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <StatusMenu task={t} />
        <PriorityMenu task={t} />
        <FlagBadge flag={t.flag} />
        {t.source === "voice" && <VoiceTag />}
      </div>
      <div className="mt-2.5 flex items-center justify-between text-[12px] text-slate">
        <span className="flex items-center gap-1.5">
          <Avatar name={t.assignee_name} size={20} />
          {t.assignee_name}
        </span>
        <span onClick={(e) => e.stopPropagation()}>
          <DueMenu task={t} /> · {t.days_open}d
        </span>
      </div>
    </div>
  );
}

export function TaskTable({
  rows,
  loading,
  sort,
  dir,
  onSort,
  prefs,
  emptyText,
  emptyAction,
  headerExtra,
  selection,
}: {
  rows: TaskView[] | undefined;
  loading: boolean;
  sort: SortKey;
  dir: "asc" | "desc";
  onSort: (k: SortKey) => void;
  prefs: Prefs;
  emptyText?: string;
  emptyAction?: ReactNode;
  headerExtra?: ReactNode;
  /** when given, rows can be ticked for bulk actions */
  selection?: Selection;
}) {
  const open = useOpenTask();
  const mobile = useIsMobile();
  const [active, setActive] = useState(0);
  const body = useRef<HTMLTableSectionElement>(null);
  const cols = COLUMN_DEFS.filter((c) => prefs.columns.includes(c.key));
  const pad = prefs.density === "compact" ? "py-1.5" : "py-3";

  const move = (i: number) => {
    const n = Math.max(0, Math.min((rows?.length ?? 1) - 1, i));
    setActive(n);
    (body.current?.children[n] as HTMLElement | undefined)?.focus();
  };

  if (loading && !rows) {
    return (
      <div className="card-surface divide-y">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex gap-4 p-3.5">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
    );
  }
  if (!rows?.length)
    return (
      <div className="card-surface">
        <EmptyState text={emptyText ?? "No tasks match."} action={emptyAction} />
      </div>
    );

  return (
    <>
      {mobile ? (
        <div className="space-y-2.5">
          {rows.map((t) => (
            <TaskCard key={t.id} t={t} selection={selection} />
          ))}
        </div>
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full min-w-[1180px] border-collapse text-[13px]">
            <thead>
              <tr className="border-b bg-card text-left text-[12px] font-medium text-slate">
                {selection && (
                  <th className="w-10 px-3" scope="col">
                    <Checkbox
                      aria-label="Select all tasks on this page"
                      checked={
                        rows.every((r) => selection.ids.has(r.id))
                          ? true
                          : rows.some((r) => selection.ids.has(r.id))
                            ? "indeterminate"
                            : false
                      }
                      onCheckedChange={(v) =>
                        selection.onToggleMany(
                          rows.map((r) => r.id),
                          v === true,
                        )
                      }
                    />
                  </th>
                )}
                {cols.map((c) => (
                  <th
                    key={c.key}
                    scope="col"
                    className={cn("px-3 py-2.5 font-medium", c.className)}
                    aria-sort={
                      sort === c.sort ? (dir === "asc" ? "ascending" : "descending") : undefined
                    }
                  >
                    {c.sort ? (
                      <button
                        type="button"
                        onClick={() => onSort(c.sort!)}
                        className="inline-flex items-center gap-1 hover:text-navy"
                      >
                        {c.label}
                        {sort === c.sort &&
                          (dir === "asc" ? (
                            <ArrowUp className="size-3" />
                          ) : (
                            <ArrowDown className="size-3" />
                          ))}
                      </button>
                    ) : (
                      c.label
                    )}
                  </th>
                ))}
                <th className="w-10" aria-label="Actions">
                  {headerExtra}
                </th>
              </tr>
            </thead>
            <tbody
              ref={body}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  move(active + 1);
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  move(active - 1);
                }
              }}
            >
              {rows.map((t, i) => (
                <tr
                  key={t.id}
                  tabIndex={i === active ? 0 : -1}
                  data-row
                  onFocus={() => setActive(i)}
                  onClick={() => open(t.task_code)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && e.target === e.currentTarget) open(t.task_code);
                  }}
                  className={cn(
                    "group cursor-pointer border-b last:border-0 hover:bg-light-grey/70 focus-visible:bg-soft-blue focus-visible:outline-none",
                    t.state === "Closed" && "text-muted-foreground",
                    selection?.ids.has(t.id) && "bg-soft-blue/60",
                  )}
                >
                  {selection && (
                    <td className="px-3" onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        aria-label={`Select ${t.task_code}`}
                        checked={selection.ids.has(t.id)}
                        onCheckedChange={() => selection.onToggle(t.id)}
                      />
                    </td>
                  )}
                  {cols.map((c) => (
                    <td
                      key={c.key}
                      className={cn(
                        "px-3 align-middle",
                        pad,
                        c.className?.includes("text-right") && "text-right",
                        c.className?.includes("whitespace-nowrap") && "whitespace-nowrap",
                      )}
                    >
                      <Cell col={c.key} t={t} />
                    </td>
                  ))}
                  <td className={cn("px-1", pad)}>
                    <RowMenu task={t} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function Pager({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (p: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex items-center justify-between py-1 text-[13px] text-slate">
      <span>{total ? `Showing ${from}–${to} of ${total}` : "0 tasks"}</span>
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="icon"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          className="size-8 max-md:size-11"
        >
          <ChevronLeft />
        </Button>
        <span className="px-2 tnum">
          {page} / {pages}
        </span>
        <Button
          variant="outline"
          size="icon"
          aria-label="Next page"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
          className="size-8 max-md:size-11"
        >
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}
export { fmtDateTime };
