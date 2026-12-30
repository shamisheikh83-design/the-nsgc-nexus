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
  Tag,
  usePeople,
  type FormField,
} from "@/components/pms/kit";
import { fmtDate } from "@/lib/dates";
import { AlertTriangle, Pencil, Plus } from "@/lib/icons";
import {
  deleteRow,
  one,
  pkr,
  projectProgress,
  useMayDelete,
  usePms,
  useSave,
  type ProjectStat,
  type Row,
} from "@/lib/pms";
import { useLookups, useSession } from "@/lib/session";
import { isAdminTier } from "@/lib/types";

export const Route = createFileRoute("/projects")({
  validateSearch: (s: Record<string, unknown>): { co?: string } => ({
    co: typeof s.co === "string" ? s.co : undefined,
  }),
  head: () => ({ meta: [{ title: "Projects — The NSGC Nexus" }] }),
  component: Projects,
});

const STATUS = ["planning", "active", "on_hold", "completed", "cancelled"] as const;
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
      <FilterGrid cols={3}>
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
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((p) => {
            const s = st.data?.find((x) => x.project_id === p.id);
            const pct = projectProgress(p as { auto_progress?: boolean; progress?: number }, s);
            const crew = teamOf(p.id);
            const over = Number(p.spent) > Number(p.budget) && p.budget !== null;
            return (
              <li
                key={p.id}
                className="card-surface space-y-3 p-4"
                style={{ borderTop: `3px solid ${String(p.color)}` }}
              >
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <h2 className="section-title truncate">{String(p.name)}</h2>
                    <p className="meta truncate">
                      {[p.code, lk.allCompanies.find((c) => c.id === p.company_id)?.name, p.client]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  {(admin || mayDelete("projects")) && (
                    <span className="flex">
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
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Tag value={String(p.status)} />
                  <Tag value={String(p.priority)} />
                  {!!s?.overdue && (
                    <span className="text-[12px] font-medium text-st-red">{s.overdue} overdue</span>
                  )}
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[12px] text-slate">
                    <span>{s ? `${s.closed} of ${s.total} tasks closed` : "Progress"}</span>
                    <span className="tnum">{pct}%</span>
                  </div>
                  <Bar value={pct} color={String(p.color)} />
                </div>
                <dl className="grid grid-cols-2 gap-2 text-[13px]">
                  <div>
                    <dt className="meta">Manager</dt>
                    <dd>{people.name(p.assigned_to_id)}</dd>
                  </div>
                  <div>
                    <dt className="meta">Director</dt>
                    <dd>{people.name(p.director_id)}</dd>
                  </div>
                  <div>
                    <dt className="meta">Dates</dt>
                    <dd>
                      {p.start_date || p.end_date
                        ? `${fmtDate(p.start_date as string)} – ${fmtDate(p.end_date as string)}`
                        : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="meta">Hours logged</dt>
                    <dd className="tnum">
                      <Link to="/time" className="text-st-blue hover:underline">
                        {Number(s?.hours ?? 0)}
                      </Link>
                    </dd>
                  </div>
                  <div>
                    <dt className="meta">Budget</dt>
                    <dd className="tnum">{pkr(p.budget)}</dd>
                  </div>
                  <div>
                    <dt className="meta">Spent</dt>
                    <dd className={over ? "tnum text-st-red" : "tnum"}>{pkr(p.spent)}</dd>
                  </div>
                </dl>
                {!!p.description && (
                  <p className="line-clamp-3 text-[13px] text-slate">{String(p.description)}</p>
                )}
                <div className="flex items-center justify-between gap-2 border-t pt-2.5">
                  <span className="meta truncate">
                    {crew.length ? crew.map(people.name).join(", ") : "No team set"}
                  </span>
                  <span className="flex shrink-0 gap-3 text-[13px] font-medium text-st-blue">
                    <Link
                      to="/tasks"
                      search={{ proj: p.id, state: "all" } as never}
                      className="hover:underline"
                    >
                      Tasks
                    </Link>
                    <Link
                      to="/tree"
                      search={{ co: String(p.company_id), proj: p.id }}
                      className="hover:underline"
                    >
                      Tree
                    </Link>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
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
