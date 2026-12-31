import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Combobox, FilterGrid } from "@/components/app/bits";
import {
  Bar,
  ConfirmDelete,
  FormDialog,
  Listing,
  ModulePage,
  Table,
  Tag,
  usePeople,
  type FormField,
} from "@/components/pms/kit";
import { useViewMode, ViewSwitch, type ViewDef } from "@/components/pms/ViewMode";
import { fmtDate } from "@/lib/dates";
import {
  AlertTriangle,
  Building2,
  ChevronDown,
  Columns3,
  LayoutGrid,
  Pencil,
  Plus,
  Rows3,
} from "@/lib/icons";
import {
  deleteRow,
  one,
  pkr,
  projectProgress,
  titleCase,
  useMayDelete,
  usePms,
  useSave,
  type ProjectStat,
  type Row,
} from "@/lib/pms";
import { useLookups, useSession } from "@/lib/session";
import { isAdminTier } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/projects")({
  validateSearch: (s: Record<string, unknown>): { co?: string } => ({
    co: typeof s.co === "string" ? s.co : undefined,
  }),
  head: () => ({ meta: [{ title: "Projects — The NSGC Nexus" }] }),
  component: Projects,
});

const STATUS = ["planning", "active", "on_hold", "completed", "cancelled"] as const;
const VIEWS: ViewDef<"cards" | "company" | "board" | "list">[] = [
  { key: "cards", label: "Cards", icon: LayoutGrid },
  { key: "company", label: "By company", icon: Building2 },
  { key: "board", label: "Board", icon: Columns3 },
  { key: "list", label: "List", icon: Rows3 },
];
const GRID = "grid grid-cols-1 items-start gap-2.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4";
const FIELDS: FormField[] = [
  { key: "name", label: "Project name", required: true, wide: true },
  { key: "code", label: "Project code" },
  { key: "company_id", label: "Company", type: "company", required: true },
  { key: "assigned_to_id", label: "Project manager", type: "member" },
  { key: "director_id", label: "Project director", type: "member" },
  { key: "status", label: "Status", type: "select", options: STATUS, required: true },
  {
    key: "priority",
    label: "Priority",
    type: "select",
    options: ["low", "medium", "high", "critical"],
    required: true,
  },
  { key: "start_date", label: "Start date", type: "date" },
  { key: "end_date", label: "End date", type: "date" },
  { key: "budget", label: "Budget (PKR)", type: "number", min: 0 },
  { key: "spent", label: "Spent (PKR)", type: "number", min: 0 },
  { key: "client", label: "Client" },
  { key: "color", label: "Colour", type: "color" },
  { key: "auto_progress", label: "Work out progress from tasks", type: "bool" },
  { key: "progress", label: "Progress % (when typed in)", type: "number", min: 0, max: 100 },
  { key: "description", label: "Description", type: "textarea" },
  { key: "members", label: "Project team", type: "members" },
];

function Projects() {
  const { scope } = useSession();
  const lk = useLookups();
  const people = usePeople();
  const { run, busy } = useSave();
  const admin = isAdminTier(scope);
  const mayDelete = useMayDelete();
  const [status, setStatus] = useState("");
  // the chosen company is part of the address, so Companies can link to its projects
  const company = Route.useSearch().co ?? "";
  const nav = Route.useNavigate();
  const setCompany = (co: string) => void nav({ search: { co: co || undefined }, replace: true });
  const held = usePms<{ task_id: string }[]>(
    ["quarantine-count"],
    (sb) => sb.from("task_quarantine").select("task_id"),
    admin,
  );
  const [edit, setEdit] = useState<Row | "new" | null>(null);
  const q = usePms(["projects"], (sb) =>
    sb.from("projects").select("*").order("sort_order").order("name"),
  );
  const st = usePms<ProjectStat[]>(["project-stats"], (sb) => sb.rpc("project_stats"));
  const team = usePms<{ project_id: string; member_id: string }[]>(["project-members"], (sb) =>
    sb.from("project_members").select("*"),
  );
  const rows = (q.data ?? []).filter(
    (p) => (!status || p.status === status) && (!company || p.company_id === company),
  );
  const teamOf = (id: string) =>
    (team.data ?? []).filter((t) => t.project_id === id).map((t) => t.member_id);

  const [view, setView] = useViewMode("projects", VIEWS);
  const [more, setMore] = useState<string[]>([]);
  const info = (p: Row) => {
    const s = st.data?.find((x) => x.project_id === p.id);
    return {
      s,
      pct: projectProgress(p as { auto_progress?: boolean; progress?: number }, s),
      crew: teamOf(p.id),
      over: p.budget !== null && Number(p.spent) > Number(p.budget),
      company: lk.allCompanies.find((c) => c.id === p.company_id)?.name ?? "—",
    };
  };
  const tools = (p: Row) =>
    admin || mayDelete("projects") ? (
      <span className="inline-flex shrink-0 align-middle">
        {admin && (
          <Button
            variant="ghost"
            size="icon"
            className="size-8 max-md:size-11"
            aria-label={`Edit ${p.name}`}
            onClick={() => setEdit(p)}
          >
            <Pencil />
          </Button>
        )}
        <ConfirmDelete
          what={String(p.name)}
          onConfirm={() => void run(deleteRow("projects", p.id), "Project deleted")}
        />
      </span>
    ) : null;
  const links = (p: Row) => (
    <span className="inline-flex gap-3 align-middle text-[13px] font-medium text-st-blue [&>a:hover]:underline max-md:[&>a]:min-h-11 max-md:[&>a]:content-center">
      <Link to="/tasks" search={{ proj: p.id, state: "all" } as never}>
        Tasks
      </Link>
      <Link to="/tree" search={{ co: String(p.company_id), proj: p.id }}>
        Tree
      </Link>
    </span>
  );
  /** A small card; "Details" opens the rest. */
  const card = (p: Row) => {
    const x = info(p);
    const open = more.includes(p.id);
    return (
      <li
        key={p.id}
        data-project={String(p.name)}
        className="card-surface min-w-0 p-3"
        style={{ borderTop: `3px solid ${String(p.color)}` }}
      >
        <div className="flex items-start gap-1">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[14px] font-semibold leading-tight" title={String(p.name)}>
              {String(p.name)}
            </h2>
            <p className="meta truncate">{[p.code, x.company].filter(Boolean).join(" · ")}</p>
          </div>
          {tools(p)}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <Tag value={String(p.status)} />
          <Tag value={String(p.priority)} />
          {!!x.s?.overdue && (
            <span className="text-[12px] font-medium text-st-red">{x.s.overdue} overdue</span>
          )}
        </div>
        <div className="mt-2">
          <div className="mb-1 flex justify-between text-[12px] text-slate">
            <span>{x.s ? `${x.s.closed} of ${x.s.total} tasks closed` : "Progress"}</span>
            <span className="tnum">{x.pct}%</span>
          </div>
          <Bar value={x.pct} color={String(p.color)} />
        </div>
        {open && (
          <>
            <dl className="mt-2.5 grid grid-cols-2 gap-1.5 text-[12.5px]">
              {(
                [
                  ["Manager", people.name(p.assigned_to_id)],
                  ["Director", people.name(p.director_id)],
                  ["Starts", p.start_date ? fmtDate(p.start_date as string) : "—"],
                  ["Ends", p.end_date ? fmtDate(p.end_date as string) : "—"],
                  ["Budget", pkr(p.budget)],
                  ["Spent", pkr(p.spent)],
                  ["Client", String(p.client ?? "—")],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="meta">{label}</dt>
                  <dd
                    className={cn("truncate", label === "Spent" && x.over && "text-st-red")}
                    title={value}
                  >
                    {value}
                  </dd>
                </div>
              ))}
              <div>
                <dt className="meta">Hours logged</dt>
                <dd className="tnum">
                  <Link to="/time" className="text-st-blue hover:underline">
                    {Number(x.s?.hours ?? 0)}
                  </Link>
                </dd>
              </div>
            </dl>
            {!!p.description && (
              <p className="mt-2 text-[12.5px] text-slate">{String(p.description)}</p>
            )}
            <p className="meta mt-2">
              {x.crew.length ? `Team: ${x.crew.map(people.name).join(", ")}` : "No team set"}
            </p>
          </>
        )}
        <div className="mt-2 flex items-center justify-between gap-2 border-t pt-2">
          <button
            type="button"
            aria-expanded={open}
            aria-label={`Details of ${p.name}`}
            onClick={() => setMore((m) => (open ? m.filter((i) => i !== p.id) : [...m, p.id]))}
            className="flex items-center gap-1 text-[13px] font-medium text-slate hover:text-navy max-md:min-h-11"
          >
            Details
            <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
          </button>
          {links(p)}
        </div>
      </li>
    );
  };

  const save = (v: Record<string, unknown>) => {
    const { members, ...row } = v as Record<string, unknown> & { members: string[] };
    row.spent ??= 0;
    row.progress ??= 0;
    row.color ??= "#4388d6";
    const id = edit !== "new" && edit ? edit.id : null;
    row.is_active = !["completed", "cancelled"].includes(String(row.status));
    return run(async (sb) => {
      const r = id
        ? await one(sb.from("projects").update(row).eq("id", id).select("id"))
        : await sb
            .from("projects")
            .insert({ ...row, sort_order: (q.data?.length ?? 0) + 1 })
            .select("id");
      if (r.error) return r;
      const pid = (r.data as { id: string }[])[0]!.id;
      const had = teamOf(pid);
      const gone = had.filter((m) => !members.includes(m));
      const added = members.filter((m) => !had.includes(m));
      if (gone.length) {
        const d = await sb
          .from("project_members")
          .delete()
          .eq("project_id", pid)
          .in("member_id", gone);
        if (d.error) return d;
      }
      return added.length
        ? sb
            .from("project_members")
            .insert(added.map((member_id) => ({ project_id: pid, member_id })))
        : r;
    }, "Project saved");
  };

  return (
    <ModulePage
      title="Projects"
      module="projects"
      actions={
        admin && (
          <>
            <Button variant="outline" asChild>
              <Link to="/quarantine">
                <AlertTriangle />
                Quarantine{held.data?.length ? ` (${held.data.length})` : ""}
              </Link>
            </Button>
            <Button variant="outline" onClick={() => setEdit("new")}>
              <Plus />
              New project
            </Button>
          </>
        )
      }
    >
      <ViewSwitch views={VIEWS} value={view} onChange={setView} />
      <FilterGrid cols={3} active={[status, company].filter(Boolean).length}>
        <Combobox
          ariaLabel="Status"
          allowClear
          placeholder="All statuses"
          value={status}
          onChange={setStatus}
          options={STATUS.map((s) => ({ value: s, label: s.replace("_", " ") }))}
        />
        <Combobox
          ariaLabel="Company"
          allowClear
          placeholder="All companies"
          value={company}
          onChange={setCompany}
          options={lk.companies.map((c) => ({ value: c.id, label: c.name }))}
        />
      </FilterGrid>
      <Listing q={{ ...q, data: q.data && rows }} empty="No projects here yet.">
        {view === "list" ? (
          <Table head={["Project", "Status", "Manager", "Ends", "Tasks", "Spent / budget", ""]}>
            {rows.map((p) => {
              const x = info(p);
              return (
                <tr key={p.id} data-project={String(p.name)}>
                  <td>
                    <span className="flex items-center gap-2">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: String(p.color) }}
                      />
                      <span className="min-w-0">
                        <b className="block truncate font-medium">{String(p.name)}</b>
                        <span className="meta block">
                          {[p.code, x.company].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                    </span>
                  </td>
                  <td>
                    <Tag value={String(p.status)} />
                  </td>
                  <td>{people.name(p.assigned_to_id)}</td>
                  <td className="whitespace-nowrap">
                    {p.end_date ? fmtDate(p.end_date as string) : "—"}
                  </td>
                  <td className="min-w-28">
                    <span className="meta tnum">
                      {x.s ? `${x.s.closed}/${x.s.total}` : ""}
                      {!!x.s?.overdue && (
                        <span className="text-st-red"> · {x.s.overdue} overdue</span>
                      )}
                    </span>
                    <Bar value={x.pct} color={String(p.color)} />
                  </td>
                  <td className="tnum whitespace-nowrap">
                    <span className={cn(x.over && "text-st-red")}>{pkr(p.spent)}</span>
                    <span className="meta block">of {pkr(p.budget)}</span>
                  </td>
                  <td className="whitespace-nowrap text-right">
                    {links(p)}
                    {tools(p)}
                  </td>
                </tr>
              );
            })}
          </Table>
        ) : view === "board" ? (
          <div className="overflow-x-auto pb-1">
            <div className="grid min-w-[1240px] grid-cols-5 items-start gap-2.5">
              {STATUS.map((st) => {
                const some = rows.filter((p) => p.status === st);
                return (
                  <section key={st} data-status={st} className="rounded-lg bg-light-grey/60 p-2">
                    <h2 className="mb-1.5 px-1 text-[12.5px] font-medium text-slate">
                      {titleCase(st)} <span className="tnum">({some.length})</span>
                    </h2>
                    <ul className="space-y-2">{some.map(card)}</ul>
                  </section>
                );
              })}
            </div>
          </div>
        ) : view === "company" ? (
          <div className="space-y-5">
            {[...new Set(rows.map((p) => String(p.company_id)))]
              .map((id) => ({ id, name: lk.allCompanies.find((c) => c.id === id)?.name ?? "—" }))
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((c) => (
                <section key={c.id} data-company={c.name}>
                  <h2 className="section-title mb-2">{c.name}</h2>
                  <ul className={GRID}>{rows.filter((p) => p.company_id === c.id).map(card)}</ul>
                </section>
              ))}
          </div>
        ) : (
          <ul className={GRID}>{rows.map(card)}</ul>
        )}
      </Listing>
      <FormDialog
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit === "new" ? "New project" : "Edit project"}
        fields={FIELDS}
        busy={busy}
        initial={
          edit && edit !== "new"
            ? { ...edit, members: teamOf(edit.id) }
            : {
                status: "planning",
                priority: "medium",
                color: "#4388d6",
                auto_progress: true,
                spent: 0,
                progress: 0,
                members: [],
                company_id: company || lk.companies.find((c) => c.is_default)?.id,
              }
        }
        onSave={save}
      />
    </ModulePage>
  );
}
