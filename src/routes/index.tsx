import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, ChevronsUpDown, FolderKanban } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Avatar,
  CategoryIcon,
  Combobox,
  DateField,
  EmptyState,
  FilterGrid,
} from "@/components/app/bits";
import { DashboardGrid, type DashCardDef } from "@/components/app/DashboardGrid";
import { PageBody, PageHeader } from "@/components/app/Page";
import { dashFromSearch, dashLink, parseDashSearch, type DashSearch } from "@/lib/filters";
import { useDashboard } from "@/lib/hooks";
import { usePrefs, useLookups, useSession } from "@/lib/session";
import {
  DEFAULT_STYLE,
  defaultOrder,
  isStyle,
  mergeLayout,
  type DashLayout,
} from "@/lib/dashboardLayout";
import { useIsMobile } from "@/hooks/use-mobile";
import { useMemo, useState, type ReactNode } from "react";
import { SlidersHorizontal } from "@/lib/icons";
import type { DashFilters } from "@/lib/queries";
import { BANDS, canCreateTasks, roleLabel, type BandKey } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>) => parseDashSearch(s),
  head: () => ({ meta: [{ title: "Dashboard — The NSGC Nexus" }] }),
  component: Dashboard,
});

function DashFilterBar({ s, set }: { s: DashSearch; set: (p: Partial<DashSearch>) => void }) {
  const lk = useLookups();
  const sel = s.status ? s.status.split(",") : [];
  const mobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const active = Object.values(s).filter(Boolean).length;
  return (
    <div className="sticky top-[calc(var(--dock-t,0px)+3.5rem)] z-10 -mx-4 border-b bg-background/95 px-4 py-2.5 backdrop-blur md:-mx-6 md:px-6 max-md:static">
      {mobile && (
        <Button
          variant="outline"
          className="min-h-11 w-full justify-between"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <span className="flex items-center gap-2">
            <SlidersHorizontal />
            Filters{active > 0 ? ` (${active})` : ""}
          </span>
        </Button>
      )}
      <FilterGrid cols={4} className={cn(mobile && (open ? "mt-2.5" : "hidden"))}>
        <div className="min-w-0">
          <Combobox
            ariaLabel="Company"
            allowClear
            placeholder="All companies"
            value={s.co}
            onChange={(v) => set({ co: v || undefined })}
            options={lk.companies.map((c) => ({ value: c.id, label: c.name }))}
          />
        </div>
        <div className="min-w-0">
          <Combobox
            ariaLabel="Assigned To"
            allowClear
            placeholder="Anyone"
            value={s.who}
            onChange={(v) => set({ who: v || undefined })}
            options={lk.members.map((m) => ({
              value: m.id,
              label: m.full_name,
              hint: m.short_code,
            }))}
          />
        </div>
        <div className="min-w-0">
          <Combobox
            ariaLabel="Category"
            allowClear
            placeholder="All categories"
            value={s.cat}
            onChange={(v) => set({ cat: v || undefined })}
            options={lk.categories.map((c) => ({ value: c.id, label: c.name }))}
          />
        </div>
        <div className="min-w-0">
          <Combobox
            ariaLabel="Priority"
            allowClear
            placeholder="Any priority"
            value={s.pri}
            onChange={(v) => set({ pri: v || undefined })}
            options={lk.priorities.map((p) => ({ value: p.id, label: p.name, color: p.color }))}
          />
        </div>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              aria-label="Status filter"
              data-field
              className="h-9 w-full justify-between rounded-lg px-3 font-normal shadow-none max-md:min-h-11"
            >
              <span className="truncate">
                {sel.length ? `${sel.length} statuses` : "All statuses"}
              </span>
              <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-56 p-2">
            {lk.statuses.map((st) => (
              <label
                key={st.id}
                className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1.5 text-[13px] hover:bg-light-grey max-md:min-h-11"
              >
                <Checkbox
                  checked={sel.includes(st.id)}
                  onCheckedChange={(c) => {
                    const n = c ? [...sel, st.id] : sel.filter((x) => x !== st.id);
                    set({ status: n.length ? n.join(",") : undefined });
                  }}
                />
                <span className="size-1.5 rounded-full" style={{ backgroundColor: st.color }} />
                {st.name}
              </label>
            ))}
          </PopoverContent>
        </Popover>
        <>
          <div className="min-w-0">
            <Combobox
              ariaLabel="Date field"
              value={s.df ?? "raised"}
              onChange={(v) => set({ df: v })}
              options={[
                { value: "raised", label: "Raised" },
                { value: "due", label: "Due" },
                { value: "closed", label: "Closed" },
              ]}
            />
          </div>
          <div className="min-w-0">
            <DateField
              ariaLabel="From date"
              placeholder="From"
              value={s.from}
              onChange={(v) => set({ from: v ?? undefined })}
            />
          </div>
          <div className="min-w-0">
            <DateField
              ariaLabel="To date"
              placeholder="To"
              value={s.to}
              onChange={(v) => set({ to: v ?? undefined })}
            />
          </div>
          {Object.values(s).some(Boolean) && (
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start max-md:min-h-11"
              onClick={() =>
                set({
                  co: undefined,
                  who: undefined,
                  cat: undefined,
                  pri: undefined,
                  status: undefined,
                  df: undefined,
                  from: undefined,
                  to: undefined,
                })
              }
            >
              Clear
            </Button>
          )}
        </>
      </FilterGrid>
    </div>
  );
}

const TINT: Record<BandKey, string> = {
  "0-7": "",
  "8-30": "color-mix(in srgb, #e0a030 14%, var(--surface))",
  "31-60": "color-mix(in srgb, #e0a030 26%, var(--surface))",
  "61-90": "color-mix(in srgb, #e07a30 28%, var(--surface))",
  "90+": "color-mix(in srgb, #d9534f 30%, var(--surface))",
};

const KPI_DEFS = [
  {
    id: "kpi:open",
    label: "Total Open Tasks",
    key: "open",
    accent: "#4388d6",
    filter: { state: "open" },
  },
  {
    id: "kpi:mine",
    label: "My Open Tasks",
    key: "mine",
    accent: "#344b68",
    filter: { state: "open" },
  },
  {
    id: "kpi:overdue",
    label: "Overdue Tasks",
    key: "overdue",
    accent: "#d9534f",
    filter: { state: "open", flag: "Overdue" },
  },
  {
    id: "kpi:noDue",
    label: "Tasks Without Due Dates",
    key: "noDue",
    accent: "#d99a35",
    filter: { state: "open", flag: "Set Due Date" },
  },
  {
    id: "kpi:closed30",
    label: "Closed in Last 30 Days",
    key: "closed30",
    accent: "#26966f",
    filter: { state: "closed", closedWithinDays: 30 },
  },
  {
    id: "kpi:closedAll",
    label: "Closed All Time",
    key: "closedAll",
    accent: "#26966f",
    filter: { state: "closed" },
  },
] as const;
const ATT_DEFS = [
  { key: "overdue", label: "Overdue", accent: "#d9534f" },
  { key: "soon", label: "Due this week", accent: "#d99a35" },
  { key: "high", label: "High-priority open", accent: "#d9534f" },
  { key: "nodue", label: "No due date", accent: "#d99a35" },
  { key: "stale", label: "No recent update", accent: "#8792a2" },
  { key: "long", label: "Open a long time", accent: "#d99a35" },
] as const;

function Dashboard() {
  const s = Route.useSearch();
  const nav = useNavigate({ from: "/" });
  const df: DashFilters = dashFromSearch(s);
  const q = useDashboard(df);
  const d = q.data;
  const lk = useLookups();
  const { member, scope } = useSession();
  const [prefs, setPrefs] = usePrefs();
  // edit mode is entered from Settings > Appearance (?edit=1) and left with "Done"
  const editing = !!s.edit;
  const set = (p: Partial<DashSearch>) =>
    void nav({ search: ((prev: DashSearch) => ({ ...prev, ...p })) as never, replace: true });
  const highId = lk.priorities.find((p) => p.rank === 1)?.id;
  const L = (extra: Parameters<typeof dashLink>[1]) => dashLink(df, extra);
  const attentionLink = (k: string) =>
    k === "overdue"
      ? L({ state: "open", flag: "Overdue" })
      : k === "soon"
        ? L({ state: "open", flag: "Due This Week" })
        : k === "high"
          ? L({ state: "open", priorityId: highId })
          : k === "nodue"
            ? L({ state: "open", flag: "Set Due Date" })
            : k === "stale"
              ? L({ state: "open", stale: true })
              : L({ state: "open", longPending: true });

  /* ---- every card on the dashboard, as data ---- */
  const cards: DashCardDef[] = useMemo(() => {
    const out: DashCardDef[] = [];
    for (const k of KPI_DEFS) {
      const value = d?.kpis[k.key];
      out.push({
        id: k.id,
        title: k.label,
        accent: k.accent,
        content: (
          <Link
            to="/tasks"
            search={
              L({
                ...(k.filter as Parameters<typeof dashLink>[1]),
                ...(k.key === "mine" ? { assigneeId: member?.id } : {}),
              }) as never
            }
            className="block h-full rounded-[inherit] px-3.5 py-3 hover:bg-foreground/[.05]"
            aria-label={`${k.label}: ${value ?? "…"}`}
          >
            <span className="block text-[22px] font-semibold leading-none tnum">
              {value ?? <Skeleton className="h-5 w-8" />}
            </span>
            <span className="meta mt-1.5 block">{k.label}</span>
          </Link>
        ),
      });
    }
    const openIds = lk.statuses
      .filter((x) => !x.is_closed && x.system_key !== "in_progress")
      .map((x) => x.id);
    const progressId = lk.statuses.find((x) => x.system_key === "in_progress")?.id;
    const stats = (
      name: string,
      row: { open: number; inProgress: number; closed: number } | undefined,
      who: Parameters<typeof dashLink>[1],
    ) => (
      <div className="mt-2 grid grid-cols-3 gap-2">
        {(
          [
            ["Open", row?.open, { state: "open", statusIds: openIds }],
            [
              "In Progress",
              row?.inProgress,
              { state: "open", statusIds: progressId ? [progressId] : [] },
            ],
            ["Closed", row?.closed, { state: "closed" }],
          ] as [string, number | undefined, Parameters<typeof dashLink>[1]][]
        ).map(([label, value, extra]) => (
          <Link
            key={label}
            to="/tasks"
            search={L({ ...who, ...extra }) as never}
            aria-label={`${name}, ${label}: ${value ?? "…"}`}
            className="block min-w-0 rounded-md border bg-background/60 px-2 py-1.5 text-center hover:bg-foreground/[.05] max-md:min-h-11"
          >
            <span className="block text-[17px] font-semibold leading-none tnum">
              {value ?? "…"}
            </span>
            <span className="meta mt-1 block truncate">{label}</span>
          </Link>
        ))}
      </div>
    );
    const total = (
      name: string,
      value: number | undefined,
      who: Parameters<typeof dashLink>[1],
    ) => (
      <Link
        to="/tasks"
        search={L({ ...who, state: "all" }) as never}
        aria-label={`${name}, all tasks: ${value ?? "…"}`}
        className="min-h-11 min-w-11 rounded-md px-1.5 py-1 text-right hover:bg-foreground/[.05]"
      >
        <b className="block text-[20px] font-semibold leading-none tnum">{value ?? "…"}</b>
        <span className="meta">{value === 1 ? "task" : "tasks"}</span>
      </Link>
    );
    const late = (name: string, value: number | undefined, who: Parameters<typeof dashLink>[1]) =>
      value ? (
        <Link
          to="/tasks"
          search={L({ ...who, state: "open", flag: "Overdue" }) as never}
          aria-label={`${name}, overdue: ${value}`}
          className="font-medium text-st-red hover:underline"
        >
          {value} overdue
        </Link>
      ) : null;
    // one card per company, then one per running project (only the chosen company's, when filtered)
    const runs = lk.projects.filter((p) => !s.co || p.company_id === s.co);
    for (const c of lk.companies) {
      if (s.co && c.id !== s.co) continue;
      const row = d?.companies.find((x) => x.id === c.id);
      const n = runs.filter((p) => p.company_id === c.id).length;
      const who = { companyId: c.id };
      const color = (c as { color?: string | null }).color || "#344b68";
      out.push({
        id: `co:${c.id}`,
        title: c.name,
        accent: color,
        content: (
          <div className="h-full p-3.5">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden
                className="flex size-[30px] shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold text-white"
                style={{ backgroundColor: color }}
              >
                {(c.short_code || c.name).slice(0, 3).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium">{c.name}</span>
                <span className="meta block truncate">Company</span>
              </span>
              {total(c.name, row?.total, who)}
            </div>
            <p className="meta mt-2.5 flex justify-between gap-2">
              <span>
                Projects <b className="tnum text-navy">{n}</b> running
              </span>
              {late(c.name, row?.overdue, who)}
            </p>
            {stats(c.name, row, who)}
          </div>
        ),
      });
    }
    for (const p of runs) {
      const row = d?.projects.find((x) => x.id === p.id);
      const who = { projectId: p.id };
      const color = (p as { color?: string | null }).color || "#4388d6";
      const pct = row?.total ? Math.round((row.closed / row.total) * 100) : 0;
      const co = lk.allCompanies.find((c) => c.id === p.company_id)?.name;
      out.push({
        id: `proj:${p.id}`,
        title: p.name,
        accent: color,
        content: (
          <div className="h-full p-3.5">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden
                className="flex size-[30px] shrink-0 items-center justify-center rounded-lg text-white"
                style={{ backgroundColor: color }}
              >
                <FolderKanban className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium">{p.name}</span>
                <span className="meta block truncate">{co ? `Project · ${co}` : "Project"}</span>
              </span>
              {total(p.name, row?.total, who)}
            </div>
            <p className="meta mt-2.5 flex justify-between gap-2">
              <span>
                <b className="tnum text-navy">{pct}%</b> of tasks closed
              </span>
              {late(p.name, row?.overdue, who)}
            </p>
            <div
              className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-light-grey"
              role="img"
              aria-label={`${pct}% of tasks closed`}
            >
              <span className="block h-full bg-st-green/70" style={{ width: `${pct}%` }} />
            </div>
            {stats(p.name, row, who)}
          </div>
        ),
      });
    }
    // one card per team member (managers see everyone, others only themselves)
    for (const m of lk.members) {
      if (!canCreateTasks(scope) && m.id !== member?.id) continue;
      const row = d?.members.find((x) => x.id === m.id);
      const who = { assigneeId: m.id };
      out.push({
        id: `mem:${m.id}`,
        title: m.full_name,
        accent: "#344b68",
        content: (
          <div className="h-full p-3.5">
            <div className="flex items-center gap-2.5">
              <Avatar name={m.full_name} size={30} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium">{m.full_name}</span>
                <span className="meta block truncate">{roleLabel(m.role)}</span>
              </span>
              {total(m.full_name, row?.total, who)}
            </div>
            <p className="meta mt-2.5">
              Projects <b className="tnum text-navy">{row?.projects ?? "…"}</b> · Subtasks{" "}
              <b className="tnum text-navy">{row?.subtasks ?? "…"}</b> open
            </p>
            {stats(m.full_name, row, who)}
          </div>
        ),
      });
    }
    for (const c of lk.categories) {
      const row = d?.categories.find((x) => x.category.id === c.id);
      const open = row?.open ?? 0,
        closed = row?.closed ?? 0,
        total = row?.total ?? 0;
      out.push({
        id: `cat:${c.id}`,
        title: c.name,
        accent: c.color,
        content: (
          <Link
            to="/categories/$id"
            params={{ id: c.id }}
            className="block h-full rounded-[inherit] p-3.5 hover:bg-foreground/[.05]"
          >
            <div className="flex items-center gap-2.5">
              <CategoryIcon name={c.icon} color={c.color} />
              <span className="truncate text-[14px] font-medium">{c.name}</span>
            </div>
            {d ? (
              <>
                <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[13px]">
                  <span>
                    <b className="text-[18px] font-semibold tnum">{open}</b>{" "}
                    <span className="text-slate">open</span>
                  </span>
                  <span>
                    <b className="font-semibold tnum">{closed}</b>{" "}
                    <span className="text-slate">closed</span>
                  </span>
                  <span className="ml-auto text-slate">
                    <b className="font-semibold tnum text-navy">{total}</b> total
                  </span>
                </div>
                <div
                  className="mt-2.5 flex h-1.5 overflow-hidden rounded-full bg-light-grey"
                  role="img"
                  aria-label={`${open} open, ${closed} closed`}
                >
                  {total > 0 && (
                    <>
                      <span className="bg-st-blue" style={{ width: `${(open / total) * 100}%` }} />
                      <span
                        className="bg-st-green/70"
                        style={{ width: `${(closed / total) * 100}%` }}
                      />
                    </>
                  )}
                </div>
              </>
            ) : (
              <Skeleton className="mt-3 h-10 w-full" />
            )}
          </Link>
        ),
      });
    }
    out.push({
      id: "ageing",
      title: "Task ageing analysis",
      accent: "#4388d6",
      content: (
        <div className="p-4">
          <h2 className="section-title mb-3">
            Task ageing analysis{" "}
            <span className="meta font-normal">(open tasks, days since raised)</span>
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[460px] border-collapse text-[13px]">
              <thead>
                <tr className="text-left text-[12px] text-slate">
                  <th className="py-2 pr-3 font-medium" scope="col">
                    Responsible to
                  </th>
                  {BANDS.map((b) => (
                    <th key={b.key} scope="col" className="px-2 py-2 text-right font-medium">
                      {b.label}
                    </th>
                  ))}
                  <th scope="col" className="px-2 py-2 text-right font-medium">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {(d?.ageing ?? []).map((row) => {
                  const g = row.group === "Total" ? undefined : (row.groupId ?? "none");
                  return (
                    <tr
                      key={row.group}
                      className={cn("border-t", row.group === "Total" && "font-semibold")}
                    >
                      <th scope="row" className="py-1 pr-3 text-left font-medium text-navy">
                        {row.group}
                      </th>
                      {BANDS.map((b) => (
                        <td key={b.key} className="p-0.5 text-right">
                          <Link
                            to="/tasks"
                            search={L({ state: "open", responsibleToId: g, band: b.key }) as never}
                            aria-label={`${row.group}, ${b.label} days: ${row.bands[b.key]}`}
                            className="block min-w-11 rounded-md px-2 py-2 tnum hover:ring-1 hover:ring-st-blue/50 max-md:py-3.5"
                            style={{
                              backgroundColor: row.bands[b.key] ? TINT[b.key] : undefined,
                              color: row.bands[b.key] && TINT[b.key] ? "var(--navy)" : undefined,
                            }}
                          >
                            {row.bands[b.key]}
                          </Link>
                        </td>
                      ))}
                      <td className="p-0.5 text-right">
                        <Link
                          to="/tasks"
                          search={L({ state: "open", responsibleToId: g }) as never}
                          aria-label={`${row.group} total: ${row.total}`}
                          className="block min-w-11 rounded-md px-2 py-2 tnum hover:ring-1 hover:ring-st-blue/50 max-md:py-3.5"
                        >
                          {row.total}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!d && <Skeleton className="mt-2 h-24 w-full" />}
          </div>
        </div>
      ),
    });
    for (const a of ATT_DEFS) {
      const g = d?.attention.find((x) => x.key === a.key);
      const label = g?.label ?? a.label;
      out.push({
        id: `att:${a.key}`,
        title: label,
        accent: a.accent,
        content: (
          <div className="p-3.5">
            <div className="mb-1 flex items-center justify-between">
              <h3 className="text-[14px] font-semibold">
                {label}{" "}
                {g && (
                  <span className="ml-1 rounded-md bg-light-grey px-1.5 text-xs font-medium tnum text-slate">
                    {g.count}
                  </span>
                )}
              </h3>
              {g && g.count > 0 && (
                <Link
                  to="/tasks"
                  search={attentionLink(a.key) as never}
                  className="inline-flex items-center gap-1 text-xs font-medium text-st-blue hover:underline max-md:min-h-11 max-md:px-2"
                >
                  View all
                  <ArrowRight className="size-3" />
                </Link>
              )}
            </div>
            {!g ? (
              <Skeleton className="h-24 w-full" />
            ) : g.items.length === 0 ? (
              <p className="py-3 text-[13px] text-muted-foreground">
                {a.key === "overdue" ? "No overdue tasks." : "Nothing here."}
              </p>
            ) : (
              <ul className="divide-y">
                {g.items.map((t) => (
                  <li key={t.id}>
                    <Link
                      to="/tasks/$code"
                      params={{ code: t.task_code }}
                      className="flex min-h-10 items-center gap-2.5 py-1.5 text-[13px] hover:bg-light-grey/60 max-md:min-h-11"
                    >
                      <span className="w-14 shrink-0 font-medium text-slate">{t.task_code}</span>
                      <span className="min-w-0 flex-1 truncate">{t.title}</span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <Avatar name={t.assignee_name} size={20} />
                        <span className="meta w-8">{t.assignee_code}</span>
                      </span>
                      <span className="meta min-w-[84px] shrink-0 whitespace-nowrap text-right font-medium">
                        {g.figure(t)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ),
      });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    d,
    lk.categories,
    lk.companies,
    lk.allCompanies,
    lk.projects,
    lk.members,
    lk.statuses,
    scope,
    member?.id,
    s.co,
    s.who,
    s.cat,
    s.pri,
    s.status,
    s.df,
    s.from,
    s.to,
    highId,
  ]);

  const ids = useMemo(() => cards.map((c) => c.id), [cards]);
  const layout: DashLayout = useMemo(
    () =>
      mergeLayout(
        prefs.dashLayout,
        defaultOrder({
          kpis: ids.filter((i) => i.startsWith("kpi:")),
          companies: ids.filter((i) => i.startsWith("co:")),
          projects: ids.filter((i) => i.startsWith("proj:")),
          members: ids.filter((i) => i.startsWith("mem:")),
          categories: ids.filter((i) => i.startsWith("cat:")),
          attention: ids.filter((i) => i.startsWith("att:")),
        }),
      ),
    [prefs.dashLayout, ids],
  );
  const styleId = isStyle(prefs.dashStyle) ? prefs.dashStyle : DEFAULT_STYLE;
  const reset = () => setPrefs({ dashLayout: undefined, dashStyle: undefined });

  return (
    <>
      <PageHeader title="Dashboard" />
      <PageBody className="space-y-5">
        <DashFilterBar s={s} set={set} />

        {editing && (
          <div
            role="status"
            className="flex flex-wrap items-center gap-2 rounded-lg border border-st-blue/40 bg-soft-blue px-3.5 py-2.5 text-[13px] text-navy"
          >
            <span className="min-w-0 flex-1 basis-60">
              <b>Editing layout.</b> Drag the grip to move a card; drag a card&apos;s corner (or use
              its size button) to resize. Changes save automatically.
            </span>
            <Button size="sm" variant="outline" onClick={reset}>
              Reset
            </Button>
            <Button size="sm" onClick={() => set({ edit: undefined })}>
              Done
            </Button>
          </div>
        )}

        <DashboardGrid
          cards={cards}
          layout={layout}
          onLayout={(l) => setPrefs({ dashLayout: l })}
          styleId={styleId}
          editing={editing}
        />

        {d && d.kpis.open + d.kpis.closedAll === 0 && (
          <div className="card-surface">
            <EmptyState text="No tasks yet." />
          </div>
        )}
      </PageBody>
    </>
  );
}
