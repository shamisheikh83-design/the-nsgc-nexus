import { Link } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { fmtDate, todayPK } from "@/lib/dates";
import { useAllTasks, useSubtasks } from "@/lib/hooks";
import {
  ArrowRight,
  Building2,
  CalendarDays,
  Check,
  ChevronRight,
  Circle,
  Columns3,
  LayoutGrid,
  ListTree,
  Network,
  Plus,
  SlidersHorizontal,
  type IconComponent,
} from "@/lib/icons";
import { useLookups, useSession } from "@/lib/session";
import {
  buildTree,
  countTasks,
  STAGES,
  stageOf,
  timeline,
  treeKeys,
  type CompanyNode,
  type ProjectNode,
  type TreeCounts,
} from "@/lib/tree";
import { canCreateTasks, type TaskView } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useActions } from "./actions";
import {
  Avatar,
  Combobox,
  EmptyState,
  FilterGrid,
  FlagBadge,
  Pill,
  StatusPill,
  tone,
} from "./bits";
import { PageBody, PageHeader } from "./Page";

type View = "tree" | "chart" | "steps" | "timeline";
const VIEWS: { key: View; label: string; icon: IconComponent; hint: string }[] = [
  {
    key: "tree",
    label: "Tree",
    icon: ListTree,
    hint: "Companies, their projects, and the tasks inside them.",
  },
  {
    key: "chart",
    label: "Flow chart",
    icon: Network,
    hint: "The same structure drawn as a chart, left to right.",
  },
  {
    key: "steps",
    label: "Steps",
    icon: Columns3,
    hint: "Each project's tasks by the step they have reached.",
  },
  {
    key: "timeline",
    label: "Timeline",
    icon: CalendarDays,
    hint: "When each task was raised, and when it is due or was closed.",
  },
];

/* ---- choices kept in this browser, per person ------------------------------------------- */
interface Prefs {
  view: View;
  state: "all" | "open" | "closed";
  empty: boolean;
  subtasks: boolean;
  /** companies and projects that are closed up */
  shut: string[];
}
const DEFAULTS: Prefs = { view: "tree", state: "all", empty: true, subtasks: true, shut: [] };
const KEY = "ops.tree.";
function load(id?: string): Prefs {
  try {
    const p = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY + id) ?? "{}") } as Prefs;
    return {
      ...p,
      view: VIEWS.some((v) => v.key === p.view) ? p.view : "tree",
      shut: Array.isArray(p.shut) ? p.shut : [],
    };
  } catch {
    return DEFAULTS;
  }
}

export interface TreeSearchValues {
  co?: string;
  proj?: string;
  who?: string;
  q?: string;
}

export function WorkTree({
  search,
  onSearch,
}: {
  search: TreeSearchValues;
  onSearch: (p: TreeSearchValues) => void;
}) {
  const { scope } = useSession();
  const lk = useLookups();
  const all = useAllTasks();
  const [prefs, setPrefs] = useState<Prefs>(() => load(scope?.memberId));
  const set = (p: Partial<Prefs>) =>
    setPrefs((old) => {
      const next = { ...old, ...p };
      try {
        localStorage.setItem(KEY + scope?.memberId, JSON.stringify(next));
      } catch {
        // storage is full or blocked: the choice still holds until the page is closed
      }
      return next;
    });
  const tree = useMemo(
    () =>
      all.data
        ? buildTree(all.data.views, all.data.d, {
            companyId: search.co,
            projectId: search.proj,
            personId: search.who,
            q: search.q,
            state: prefs.state,
            empty: prefs.empty,
          })
        : [],
    [all.data, search, prefs.state, prefs.empty],
  );
  const shut = useMemo(() => new Set(prefs.shut), [prefs.shut]);
  const toggle = (key: string) =>
    set({ shut: shut.has(key) ? prefs.shut.filter((k) => k !== key) : [...prefs.shut, key] });
  const sum = countTasks(tree.flatMap((c) => c.projects.flatMap((p) => p.tasks)));
  const nProjects = tree.reduce((n, c) => n + c.projects.filter((p) => p.id).length, 0);
  const view = VIEWS.find((v) => v.key === prefs.view)!;
  const folds = prefs.view === "tree" || prefs.view === "chart";
  const filtered = !!(search.co || search.proj || search.who || search.q || prefs.state !== "all");
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

  return (
    <>
      <PageHeader title="Work Tree" />
      <PageBody>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="View"
              className="inline-flex rounded-lg bg-light-grey p-0.5 max-md:flex max-md:w-full"
            >
              {VIEWS.map((v) => (
                <button
                  key={v.key}
                  type="button"
                  role="tab"
                  aria-selected={prefs.view === v.key}
                  title={v.hint}
                  onClick={() => set({ view: v.key })}
                  className={cn(
                    "flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-[13px] font-medium text-slate max-md:min-h-11 max-md:flex-auto max-md:px-1 max-md:text-[12.5px]",
                    prefs.view === v.key && "bg-card text-navy shadow-[0_1px_2px_rgb(0_0_0/.12)]",
                  )}
                >
                  <v.icon className="size-4 max-md:hidden" />
                  {v.label}
                </button>
              ))}
            </div>
            <div className="ml-auto flex items-center gap-2 max-md:ml-0 max-md:w-full">
              {folds && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    className="max-md:min-h-11 max-md:flex-1"
                    onClick={() => set({ shut: [] })}
                  >
                    Expand all
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="max-md:min-h-11 max-md:flex-1"
                    onClick={() => set({ shut: treeKeys(tree, "projects") })}
                  >
                    Projects only
                  </Button>
                </>
              )}
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className="max-md:min-h-11">
                    <SlidersHorizontal />
                    Options
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-72 space-y-1 p-3">
                  <Option
                    label="Show empty companies and projects"
                    on={prefs.empty}
                    set={(empty) => set({ empty })}
                  />
                  <Option
                    label="Show subtasks in the tree"
                    on={prefs.subtasks}
                    set={(subtasks) => set({ subtasks })}
                  />
                  <p className="meta border-t pt-2">
                    Your view, options and open branches are remembered in this browser.
                  </p>
                </PopoverContent>
              </Popover>
            </div>
          </div>
          <FilterGrid
            cols={5}
            active={
              [search.co, search.proj, search.who, search.q, prefs.state !== "all"].filter(Boolean)
                .length
            }
          >
            <Combobox
              ariaLabel="Company"
              allowClear
              placeholder="All companies"
              value={search.co ?? ""}
              onChange={(co) => onSearch({ co: co || undefined, proj: undefined })}
              options={lk.allCompanies.map((c) => ({ value: c.id, label: c.name }))}
            />
            <Combobox
              ariaLabel="Project"
              allowClear
              placeholder="All projects"
              value={search.proj ?? ""}
              onChange={(proj) => onSearch({ proj: proj || undefined })}
              options={lk.allProjects
                .filter((p) => !search.co || p.company_id === search.co)
                .map((p) => ({ value: p.id, label: p.name }))}
            />
            <Combobox
              ariaLabel="Person"
              allowClear
              placeholder="Anyone"
              value={search.who ?? ""}
              onChange={(who) => onSearch({ who: who || undefined })}
              options={lk.allMembers.map((m) => ({ value: m.id, label: m.full_name }))}
            />
            <Combobox
              ariaLabel="Tasks shown"
              value={prefs.state}
              onChange={(v) => set({ state: (v || "all") as Prefs["state"] })}
              options={[
                { value: "all", label: "Open and closed" },
                { value: "open", label: "Open tasks" },
                { value: "closed", label: "Closed tasks" },
              ]}
            />
            <Input
              value={search.q ?? ""}
              onChange={(e) => onSearch({ q: e.target.value || undefined })}
              placeholder="Find in the tree"
              aria-label="Find in the tree"
              className="col-span-2 h-9 md:col-span-1 max-md:min-h-11"
            />
          </FilterGrid>
          <p className="meta" data-testid="tree-summary">
            {[
              plural(tree.length, "company", "companies"),
              plural(nProjects, "project", "projects"),
              plural(sum.total, "task", "tasks"),
              `${sum.open + sum.inProgress} open`,
              `${sum.closed} closed`,
              `${sum.overdue} overdue`,
            ].join(" · ")}
            <span className="max-md:hidden"> — {view.hint}</span>
          </p>
        </div>

        {all.isLoading ? (
          <Skeleton className="h-64 w-full rounded-[10px]" />
        ) : all.error ? (
          <div className="card-surface">
            <EmptyState text="Could not load the tasks. Check your connection and try again." />
          </div>
        ) : !tree.length ? (
          <div className="card-surface">
            <EmptyState
              text={
                filtered ? "Nothing matches these filters." : "No companies, projects or tasks yet."
              }
              action={
                filtered ? (
                  <Button
                    variant="outline"
                    onClick={() => {
                      set({ state: "all" });
                      onSearch({ co: undefined, proj: undefined, who: undefined, q: undefined });
                    }}
                  >
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : prefs.view === "tree" ? (
          <TreeView tree={tree} shut={shut} toggle={toggle} subtasks={prefs.subtasks} />
        ) : prefs.view === "chart" ? (
          <ChartView tree={tree} shut={shut} toggle={toggle} />
        ) : prefs.view === "steps" ? (
          <StepsView tree={tree} />
        ) : (
          <TimelineView tree={tree} />
        )}
      </PageBody>
    </>
  );
}

function Option({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <label className="flex min-h-9 cursor-pointer items-center justify-between gap-3 text-[13.5px] max-md:min-h-11">
      {label}
      <Switch checked={on} onCheckedChange={set} aria-label={label} />
    </label>
  );
}

const Counts = ({ n }: { n: TreeCounts }) => (
  <span className="flex shrink-0 items-center gap-2 text-[12px] text-slate">
    {n.overdue > 0 && <span className="font-medium text-st-red">{n.overdue} overdue</span>}
    <span className="tnum" title="Tasks closed">
      {n.closed}/{n.total}
    </span>
    <span
      role="img"
      aria-label={`${n.pct}% of tasks closed`}
      className="h-1.5 w-16 overflow-hidden rounded-full bg-light-grey max-md:hidden"
    >
      <span className="block h-full rounded-full bg-st-green" style={{ width: `${n.pct}%` }} />
    </span>
  </span>
);

const TaskLink = ({
  t,
  className,
  children,
}: {
  t: TaskView;
  className?: string;
  children: ReactNode;
}) => (
  <Link
    to="/tasks/$code"
    params={{ code: t.task_code }}
    title={`${t.task_code} · ${t.title}`}
    data-task={t.task_code}
    className={className}
  >
    {children}
  </Link>
);

/** Adds a task straight into a branch: the project and company are already chosen. */
function AddHere({ companyId, project }: { companyId: string; project: ProjectNode }) {
  const act = useActions();
  const { scope } = useSession();
  const lk = useLookups();
  // finished projects and inactive companies take no new tasks
  const ok = project.id
    ? lk.projects.some((p) => p.id === project.id)
    : lk.companies.some((c) => c.id === companyId);
  if (!canCreateTasks(scope) || !ok) return null;
  return (
    <Button
      variant="ghost"
      size="icon"
      className="size-7 max-md:size-11"
      aria-label={`New task in ${project.name}`}
      title={`New task in ${project.name}`}
      onClick={() => act.newTask({ companyId, projectId: project.id ?? undefined })}
    >
      <Plus />
    </Button>
  );
}

/* ---- 1. Tree ------------------------------------------------------------------------------ */
function Branch({
  open,
  onToggle,
  icon,
  name,
  extra,
  right,
  strong,
  children,
}: {
  open: boolean;
  onToggle: () => void;
  icon: ReactNode;
  name: string;
  extra?: ReactNode;
  right?: ReactNode;
  strong?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <div className="flex min-h-10 items-center gap-2 rounded-lg pr-1 hover:bg-light-grey/60 max-md:min-h-12">
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="flex min-w-0 flex-1 items-center gap-2 self-stretch text-left"
        >
          <ChevronRight
            className={cn("size-4 shrink-0 text-slate transition-transform", open && "rotate-90")}
          />
          {icon}
          <span className={cn("truncate text-[14px]", strong ? "font-semibold" : "font-medium")}>
            {name}
          </span>
          {extra}
        </button>
        {right}
      </div>
      {open && children}
    </>
  );
}

const Code = ({ children }: { children?: string }) =>
  children ? <span className="meta shrink-0 max-md:hidden">{children}</span> : null;

function TreeView({
  tree,
  shut,
  toggle,
  subtasks,
}: {
  tree: CompanyNode[];
  shut: Set<string>;
  toggle: (key: string) => void;
  subtasks: boolean;
}) {
  return (
    <ul className="space-y-3" data-view="tree">
      {tree.map((c) => (
        <li key={c.key} data-company={c.name} className="card-surface p-2.5">
          <Branch
            strong
            open={!shut.has(c.key)}
            onToggle={() => toggle(c.key)}
            icon={
              <span
                className="grid size-7 shrink-0 place-items-center rounded-md text-white"
                style={{ backgroundColor: c.color }}
              >
                <Building2 className="size-4" />
              </span>
            }
            name={c.name}
            extra={<Code>{[c.code, c.active ? "" : "Inactive"].filter(Boolean).join(" · ")}</Code>}
            right={<Counts n={c} />}
          >
            <ul className="tree-kids">
              {!c.projects.length && <li className="meta py-2">No projects or tasks yet.</li>}
              {c.projects.map((p) => (
                <li key={p.key} data-project={p.name}>
                  <Branch
                    open={!shut.has(p.key)}
                    onToggle={() => toggle(p.key)}
                    icon={
                      <LayoutGrid
                        className="size-[18px] shrink-0"
                        style={{ color: tone(p.color) }}
                      />
                    }
                    name={p.name}
                    extra={
                      <Code>
                        {[p.code, p.status?.replace("_", " ")].filter(Boolean).join(" · ")}
                      </Code>
                    }
                    right={
                      <>
                        <Counts n={p} />
                        <AddHere companyId={c.id} project={p} />
                      </>
                    }
                  >
                    <ul className="tree-kids">
                      {!p.tasks.length && <li className="meta py-2">No tasks yet.</li>}
                      {p.tasks.map((t) => (
                        <li key={t.id}>
                          <TaskRow t={t} subtasks={subtasks} />
                        </li>
                      ))}
                    </ul>
                  </Branch>
                </li>
              ))}
            </ul>
          </Branch>
        </li>
      ))}
    </ul>
  );
}

function TaskRow({ t, subtasks }: { t: TaskView; subtasks: boolean }) {
  const [open, setOpen] = useState(false);
  const has = subtasks && t.subtask_total > 0;
  return (
    <>
      <div className="flex min-h-9 items-center gap-1.5 rounded-lg pr-1 hover:bg-light-grey/60">
        {has && (
          <button
            type="button"
            aria-expanded={open}
            aria-label={`Subtasks of ${t.task_code}`}
            onClick={() => setOpen((o) => !o)}
            className="grid size-6 shrink-0 place-items-center text-slate max-md:size-11"
          >
            <ChevronRight className={cn("size-4 transition-transform", open && "rotate-90")} />
          </button>
        )}
        <TaskLink
          t={t}
          className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1 py-1.5 max-md:min-h-11"
        >
          <span className="meta tnum shrink-0">{t.task_code}</span>
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-[13.5px] max-md:basis-[65%]",
              t.state === "Closed" && "text-muted-foreground line-through",
            )}
          >
            {t.title}
          </span>
          {t.subtask_total > 0 && (
            <span className="meta tnum shrink-0">
              {t.subtask_done}/{t.subtask_total} subtasks
            </span>
          )}
          <StatusPill name={t.status_name} color={t.status_color} />
          {t.state === "Open" && t.flag === "Overdue" && <FlagBadge flag={t.flag} />}
          <span className="meta tnum w-[86px] shrink-0 text-right max-md:w-auto">
            {t.state === "Closed"
              ? fmtDate(t.closed_on)
              : t.due_date
                ? fmtDate(t.due_date)
                : "No date"}
          </span>
          <span title={t.assignee_name} className="shrink-0">
            <Avatar name={t.assignee_name} size={24} />
          </span>
        </TaskLink>
      </div>
      {has && open && <Subtasks id={t.id} />}
    </>
  );
}

function Subtasks({ id }: { id: string }) {
  const q = useSubtasks(id);
  const lk = useLookups();
  return (
    <ul className="tree-kids">
      {q.isLoading && <li className="meta py-1.5">Loading…</li>}
      {(q.data ?? []).map((s) => (
        <li key={s.id}>
          <div className="flex min-h-8 items-center gap-2 text-[13px]">
            {s.is_done ? (
              <Check className="size-4 shrink-0 text-st-green" />
            ) : (
              <Circle className="size-4 shrink-0 text-slate" />
            )}
            <span
              className={cn("min-w-0 truncate", s.is_done && "text-muted-foreground line-through")}
            >
              {s.title}
            </span>
            <span className="meta shrink-0">
              {lk.allMembers.find((m) => m.id === s.assigned_to_id)?.full_name}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

/* ---- 2. Flow chart ------------------------------------------------------------------------- */
function Box({
  color,
  kind,
  name,
  n,
  open,
  onToggle,
}: {
  color: string;
  kind: string;
  name: string;
  n: TreeCounts;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="w-48 shrink-0 rounded-lg border bg-card px-3 py-2 text-left shadow-sm hover:border-st-blue"
      style={{ borderLeft: `4px solid ${color}` }}
    >
      <span className="meta flex items-center justify-between">
        {kind}
        <ChevronRight className={cn("size-3.5 transition-transform", open && "rotate-90")} />
      </span>
      <span className="block truncate text-[13.5px] font-semibold" title={name}>
        {name}
      </span>
      <span className="meta tnum">
        {n.closed} of {n.total} closed
        {n.overdue > 0 && <b className="font-medium text-st-red"> · {n.overdue} overdue</b>}
      </span>
    </button>
  );
}

function ChartView({
  tree,
  shut,
  toggle,
}: {
  tree: CompanyNode[];
  shut: Set<string>;
  toggle: (key: string) => void;
}) {
  return (
    <div className="space-y-4" data-view="chart">
      {tree.map((c) => (
        <div key={c.key} data-company={c.name} className="card-surface overflow-x-auto p-4">
          <div className="flex w-max items-start">
            <Box
              color={c.color}
              kind="Company"
              name={c.name}
              n={c}
              open={!shut.has(c.key)}
              onToggle={() => toggle(c.key)}
            />
            {!shut.has(c.key) && c.projects.length > 0 && (
              <ul className="flow-kids">
                {c.projects.map((p) => (
                  <li key={p.key} data-project={p.name}>
                    <Box
                      color={p.color}
                      kind={p.id ? "Project" : "Tasks with"}
                      name={p.name}
                      n={p}
                      open={!shut.has(p.key)}
                      onToggle={() => toggle(p.key)}
                    />
                    {!shut.has(p.key) && p.tasks.length > 0 && (
                      <ul className="flow-kids">
                        {p.tasks.map((t) => (
                          <li key={t.id}>
                            <TaskLink
                              t={t}
                              className="flex w-[340px] items-center gap-2 rounded-lg border bg-card px-2.5 py-1.5 shadow-sm hover:border-st-blue"
                            >
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[13px] font-medium">
                                  {t.title}
                                </span>
                                <span className="meta block truncate">
                                  {t.task_code} · {t.assignee_name}
                                  {t.due_date &&
                                    t.state === "Open" &&
                                    ` · due ${fmtDate(t.due_date).slice(0, 6)}`}
                                </span>
                              </span>
                              <StatusPill name={t.status_name} color={t.status_color} />
                            </TaskLink>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---- 3. Steps ------------------------------------------------------------------------------- */
const ProjectTitle = ({ c, p }: { c: CompanyNode; p: ProjectNode }) => (
  <h2 className="flex min-w-0 items-center gap-2 text-[14px] font-semibold">
    <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
    <span className="truncate">{p.name}</span>
    <span className="meta truncate font-normal">{c.name}</span>
  </h2>
);

function StepsView({ tree }: { tree: CompanyNode[] }) {
  return (
    <div className="space-y-4" data-view="steps">
      {tree.flatMap((c) =>
        c.projects.map((p) => (
          <section
            key={p.key}
            data-company={c.name}
            data-project={p.name}
            className="card-surface p-3.5"
          >
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <ProjectTitle c={c} p={p} />
              <span className="flex items-center gap-1">
                <Counts n={p} />
                <AddHere companyId={c.id} project={p} />
              </span>
            </div>
            <div className="overflow-x-auto">
              <div className="grid min-w-[760px] grid-cols-4 gap-2.5">
                {STAGES.map((s, i) => {
                  const rows = p.tasks.filter((t) => stageOf(t) === s.key);
                  return (
                    <div key={s.key} data-stage={s.key} className="rounded-lg bg-light-grey/60 p-2">
                      <h3 className="mb-1.5 flex items-center justify-between text-[12.5px] font-medium text-slate">
                        <span>
                          {s.label} <span className="tnum">({rows.length})</span>
                        </span>
                        {i < STAGES.length - 1 && <ArrowRight className="size-3.5" />}
                      </h3>
                      <ul className="space-y-1.5">
                        {rows.map((t) => (
                          <li key={t.id}>
                            <TaskLink
                              t={t}
                              className="block rounded-md border bg-card p-2 hover:border-st-blue"
                            >
                              <span className="line-clamp-2 text-[13px] font-medium">
                                {t.title}
                              </span>
                              <span className="meta mt-0.5 block truncate">
                                {t.task_code} · {t.assignee_name}
                              </span>
                              <span className="mt-1.5 flex flex-wrap items-center gap-1">
                                <StatusPill name={t.status_name} color={t.status_color} />
                                {t.flag === "Overdue" && <FlagBadge flag={t.flag} />}
                              </span>
                            </TaskLink>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )),
      )}
    </div>
  );
}

/* ---- 4. Timeline ----------------------------------------------------------------------------- */
function TimelineView({ tree }: { tree: CompanyNode[] }) {
  const tasks = tree.flatMap((c) => c.projects.flatMap((p) => p.tasks));
  const line = timeline(tasks, todayPK());
  if (!tasks.length)
    return (
      <div className="card-surface">
        <EmptyState text="No tasks to place on a timeline yet." />
      </div>
    );
  return (
    <div className="card-surface overflow-x-auto p-3.5" data-view="timeline">
      <div className="relative min-w-[760px]">
        <div className="flex border-b pb-1.5">
          <span className="w-56 shrink-0 text-[12px] text-slate">Task</span>
          <span className="relative h-4 flex-1">
            {line.ticks.map((x) => (
              <span
                key={x.date}
                className="meta tnum absolute whitespace-nowrap"
                style={{ left: `${x.left}%` }}
              >
                {fmtDate(x.date).slice(0, 6)}
              </span>
            ))}
          </span>
        </div>
        {tree.flatMap((c) =>
          c.projects
            .filter((p) => p.tasks.length)
            .map((p) => (
              <section key={p.key} data-company={c.name} data-project={p.name}>
                <div className="pb-1 pt-3">
                  <ProjectTitle c={c} p={p} />
                </div>
                {p.tasks.map((t) => {
                  const b = line.bar(t);
                  return (
                    <TaskLink
                      key={t.id}
                      t={t}
                      className="flex min-h-8 items-center rounded hover:bg-light-grey/60 max-md:min-h-11"
                    >
                      <span className="w-56 shrink-0 truncate pr-2 text-[13px]">
                        <span className="meta tnum">{t.task_code}</span> {t.title}
                      </span>
                      <span className="relative h-5 flex-1">
                        <span
                          data-bar
                          className="absolute inset-y-0 rounded"
                          title={`${t.status_name}: raised ${fmtDate(t.raised_date)}, ${
                            t.closed_on
                              ? `closed ${fmtDate(t.closed_on)}`
                              : t.due_date
                                ? `due ${fmtDate(t.due_date)}`
                                : "no due date"
                          }`}
                          style={{
                            left: `${b.left}%`,
                            width: `${b.width}%`,
                            backgroundColor: t.status_color,
                            opacity: t.state === "Closed" ? 0.55 : 0.9,
                          }}
                        />
                        <span
                          aria-hidden
                          className="absolute -inset-y-1.5 w-px bg-st-red/60"
                          style={{ left: `${line.today}%` }}
                        />
                      </span>
                    </TaskLink>
                  );
                })}
              </section>
            )),
        )}
        <p className="meta mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t pt-2.5">
          <span>The red line is today.</span>
          {[...new Map(tasks.map((t) => [t.status_name, t.status_color])).entries()].map(
            ([name, color]) => (
              <Pill key={name} color={color}>
                {name}
              </Pill>
            ),
          )}
        </p>
      </div>
    </div>
  );
}
