import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "@/lib/icons";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { DocsViewer } from "@/components/app/DocsViewer";
import { CollapsibleSection } from "@/components/app/Section";
import { AccessPanel, VersionPanel } from "@/components/app/SettingsPanels";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  CATEGORY_ICONS,
  CategoryIcon,
  Combobox,
  EmptyState,
  Field,
  Pill,
} from "@/components/app/bits";
import { AppearancePanel } from "@/components/app/Appearance";
import { AppLockPanel } from "@/components/pms/AppLock";
import { PasswordPanel } from "@/components/pms/Login";
import { VoiceAiPanel } from "@/components/pms/VoiceAI";
import { useHiddenModules } from "@/lib/pms";
import { ImportWizard } from "@/components/app/ImportWizard";
import { PageBody, PageHeader } from "@/components/app/Page";
import { fmtDateTime } from "@/lib/dates";
import { invalidateData } from "@/lib/hooks";
import { useLookups, useSession } from "@/lib/session";
import { useQuery } from "@tanstack/react-query";
import { uid } from "@/lib/store";
import { MEMBER_ROLES, accessLabel, defaultCompanyId, roleLabel } from "@/lib/types";
import type { Role } from "@/lib/types";

export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [{ title: "Settings — The NSGC Nexus" }] }),
  component: SettingsPage,
});

const COLORS = ["#4388d6", "#26966f", "#d99a35", "#d9534f", "#8792a2", "#344b68"];
type Table = "categories" | "companies" | "projects" | "priorities" | "statuses" | "members";
type FieldDef = {
  key: string;
  label: string;
  type: "text" | "number" | "select" | "color" | "switch" | "member" | "company";
  options?: { value: string; label: string }[];
  required?: boolean;
  createOnly?: boolean;
};
const CONFIG: Record<
  Table,
  { title: string; fields: FieldDef[]; reorderable: boolean; deletable: boolean; nameKey: string }
> = {
  categories: {
    title: "Category",
    reorderable: true,
    deletable: true,
    nameKey: "name",
    fields: [
      { key: "name", label: "Name", type: "text", required: true },
      {
        key: "icon",
        label: "Icon",
        type: "select",
        options: Object.keys(CATEGORY_ICONS).map((k) => ({ value: k, label: k })),
      },
      { key: "color", label: "Colour", type: "color" },
      { key: "is_active", label: "Active", type: "switch" },
    ],
  },
  companies: {
    title: "Company",
    reorderable: true,
    deletable: true,
    nameKey: "name",
    fields: [
      { key: "name", label: "Name", type: "text", required: true },
      { key: "short_code", label: "Short code", type: "text" },
      { key: "is_default", label: "Default company", type: "switch" },
      { key: "is_active", label: "Active", type: "switch" },
    ],
  },
  projects: {
    title: "Project",
    reorderable: true,
    deletable: true,
    nameKey: "name",
    fields: [
      { key: "name", label: "Project name", type: "text", required: true },
      { key: "company_id", label: "Company", type: "company", required: true },
      { key: "assigned_to_id", label: "Assigned to (project lead)", type: "member" },
      { key: "is_active", label: "Active", type: "switch" },
    ],
  },
  priorities: {
    title: "Priority",
    reorderable: false,
    deletable: true,
    nameKey: "name",
    fields: [
      { key: "name", label: "Name", type: "text", required: true },
      { key: "rank", label: "Rank (1 = highest)", type: "number" },
      { key: "color", label: "Colour", type: "color" },
      { key: "is_active", label: "Active", type: "switch" },
    ],
  },
  statuses: {
    title: "Status",
    reorderable: true,
    deletable: true,
    nameKey: "name",
    fields: [
      { key: "name", label: "Name", type: "text", required: true },
      { key: "color", label: "Colour", type: "color" },
      { key: "is_closed", label: "Closes the task", type: "switch", createOnly: true },
      { key: "is_active", label: "Active", type: "switch" },
    ],
  },
  members: {
    title: "Team member",
    reorderable: false,
    deletable: false,
    nameKey: "full_name",
    fields: [
      { key: "full_name", label: "Full name", type: "text", required: true },
      { key: "short_code", label: "Short code (e.g. EHT)", type: "text", required: true },
      { key: "email", label: "Email", type: "text" },
      {
        key: "role",
        label: "Functional role",
        type: "select",
        options: MEMBER_ROLES.map((r) => ({ value: r.value, label: r.label })),
      },
      { key: "responsible_to_id", label: "Responsible To", type: "member" },
      { key: "login", label: "Can sign in (linked login)", type: "switch" },
      { key: "is_active", label: "Active", type: "switch" },
    ],
  },
};

function LookupTab({ table }: { table: Table }) {
  const cfg = CONFIG[table];
  const { scope, backend, mode } = useSession();
  const qc = useQueryClient();
  const lk = useLookups();
  const source = {
    categories: lk.allCategories,
    companies: lk.allCompanies,
    projects: lk.allProjects,
    priorities: lk.allPriorities,
    statuses: lk.allStatuses,
    members: lk.allMembers,
  }[table] as unknown as Record<string, unknown>[];
  const rows = source
    .slice()
    .sort(
      (a, b) =>
        ((a.sort_order as number) ?? (a.rank as number) ?? 0) -
        ((b.sort_order as number) ?? (b.rank as number) ?? 0),
    );
  const [edit, setEdit] = useState<Record<string, unknown> | null>(null);
  const [isNew, setIsNew] = useState(false);
  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn();
      invalidateData(qc);
      if (ok) toast.success(ok);
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save.");
      return false;
    }
  };
  const openNew = () => {
    const d: Record<string, unknown> = { is_active: true };
    if (table === "categories")
      Object.assign(d, { icon: "Briefcase", color: COLORS[0], sort_order: rows.length + 1 });
    if (table === "projects")
      Object.assign(d, {
        sort_order: rows.length + 1,
        company_id: defaultCompanyId(lk.companies),
        assigned_to_id: null,
      });
    if (table === "companies")
      Object.assign(d, {
        sort_order: rows.length + 1,
        short_code: "",
        is_default: rows.length === 0,
      });
    if (table === "priorities") Object.assign(d, { color: COLORS[4], rank: rows.length + 1 });
    if (table === "statuses")
      Object.assign(d, { color: COLORS[4], is_closed: false, sort_order: rows.length + 1 });
    if (table === "members")
      Object.assign(d, {
        role: "user",
        access: "member",
        responsible_to_id: null,
        login: false,
        short_code: "",
      });
    setIsNew(true);
    setEdit(d);
  };
  const openEdit = (r: Record<string, unknown>) => {
    setIsNew(false);
    setEdit({ ...r, login: !!r.user_id });
  };
  const save = async () => {
    if (!edit) return;
    const row = { ...edit } as Record<string, unknown>;
    if (table === "members") {
      // Local mode links a login directly; with the database, a login links itself when that email signs in.
      if (mode === "local") row.user_id = row.login ? (row.user_id ?? uid()) : null;
      delete row.login;
      if (!row.email) row.email = null;
    }
    if (await run(() => backend.saveLookup(scope!, table, row), `${cfg.title} saved`))
      setEdit(null);
  };
  const move = (i: number, dir: number) => {
    const ids = rows.map((r) => r.id as string);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    void run(() => backend.reorder(scope!, table as "categories", ids));
  };
  const remove = (r: Record<string, unknown>) =>
    run(
      () => backend.deleteLookup(scope!, table as "categories", r.id as string),
      `${r[cfg.nameKey]} deleted`,
    );
  const toggleActive = (r: Record<string, unknown>) =>
    run(() => backend.saveLookup(scope!, table, { id: r.id as string, is_active: !r.is_active }));
  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button onClick={openNew}>
          <Plus />
          Add {cfg.title.toLowerCase()}
        </Button>
      </div>
      <div className="card-surface divide-y">
        {rows.map((r, i) => {
          const sys = table === "statuses" && !!r.system_key;
          return (
            <div
              key={r.id as string}
              className={`flex flex-wrap items-center gap-3 px-3.5 py-2.5 ${r.is_active === false ? "opacity-60" : ""}`}
            >
              {table === "categories" && (
                <CategoryIcon name={r.icon as string} color={r.color as string} />
              )}
              <div className="min-w-0 flex-1 basis-48">
                <p className="truncate text-[14px] font-medium">{r[cfg.nameKey] as string}</p>
                <p className="meta flex flex-wrap items-center gap-x-2">
                  {table === "members" && (
                    <>
                      {r.short_code as string} · {roleLabel(r.role as string)} ·{" "}
                      {accessLabel(r.access as string)} ·{" "}
                      {r.responsible_to_id
                        ? `reports to ${lk.allMembers.find((m) => m.id === r.responsible_to_id)?.full_name ?? "—"}`
                        : "reports to no one"}{" "}
                      · {r.user_id ? "can sign in" : "no login"}
                    </>
                  )}
                  {table === "projects" && (
                    <>
                      {lk.allCompanies.find((c) => c.id === r.company_id)?.name ?? "—"} · lead:{" "}
                      {r.assigned_to_id
                        ? (lk.allMembers.find((m) => m.id === r.assigned_to_id)?.full_name ?? "—")
                        : "not set"}
                    </>
                  )}
                  {table === "companies" && (
                    <>
                      {r.short_code as string}
                      {r.is_default ? (
                        <span className="rounded bg-soft-blue px-1.5 py-0.5 text-[11px] font-medium text-navy">
                          Default
                        </span>
                      ) : null}
                    </>
                  )}
                  {table === "priorities" && <>Rank {r.rank as number}</>}
                  {table === "statuses" && (
                    <>
                      {r.is_closed ? "Closed" : "Open"} status{sys ? " · system" : ""}
                    </>
                  )}
                  {r.is_active === false && <span>· inactive</span>}
                </p>
              </div>
              {(table === "priorities" || table === "statuses") && (
                <Pill color={r.color as string}>{r[cfg.nameKey] as string}</Pill>
              )}
              <div className="flex items-center gap-0.5">
                {cfg.reorderable && (
                  <>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Move ${r[cfg.nameKey]} up`}
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                      className="size-8"
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Move ${r[cfg.nameKey]} down`}
                      disabled={i === rows.length - 1}
                      onClick={() => move(i, 1)}
                      className="size-8"
                    >
                      <ArrowDown />
                    </Button>
                  </>
                )}
                <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center">
                  <Switch
                    checked={r.is_active !== false}
                    onCheckedChange={() => toggleActive(r)}
                    aria-label={`Active: ${r[cfg.nameKey]}`}
                  />
                </label>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit ${r[cfg.nameKey]}`}
                  onClick={() => openEdit(r)}
                  className="size-8"
                >
                  <Pencil />
                </Button>
                {cfg.deletable && !sys && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete ${r[cfg.nameKey]}`}
                    onClick={() => remove(r)}
                    className="size-8 text-st-red"
                  >
                    <Trash2 />
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <Dialog
        open={!!edit}
        onOpenChange={(o) => {
          if (!o) setEdit(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <DialogHeader>
              <DialogTitle>
                {isNew ? `Add ${cfg.title.toLowerCase()}` : `Edit ${cfg.title.toLowerCase()}`}
              </DialogTitle>
              <DialogDescription>Changes are written to the audit log.</DialogDescription>
            </DialogHeader>
            <div className="my-4 space-y-3.5">
              {cfg.fields
                .filter((f) => !(f.key === "login" && mode === "supabase"))
                .map((f) => {
                  const val = edit?.[f.key];
                  const wasDefault =
                    f.key === "is_default" &&
                    !isNew &&
                    !!lk.allCompanies.find((c) => c.id === edit?.id)?.is_default;
                  const locked = (f.createOnly && !isNew) || wasDefault;
                  if (f.type === "switch")
                    return (
                      <label
                        key={f.key}
                        className="flex min-h-11 items-center justify-between gap-3 text-[13px] font-medium text-slate"
                      >
                        {f.label}
                        {wasDefault ? (
                          <span className="meta">
                            Pick another company as the default to change this
                          </span>
                        ) : (
                          locked && <span className="meta">locked</span>
                        )}
                        <Switch
                          disabled={locked}
                          checked={!!val}
                          onCheckedChange={(c) => setEdit((e) => ({ ...e!, [f.key]: c }))}
                          aria-label={f.label}
                        />
                      </label>
                    );
                  return (
                    <Field key={f.key} label={f.label} required={f.required} htmlFor={`f-${f.key}`}>
                      {f.type === "text" && (
                        <Input
                          id={`f-${f.key}`}
                          value={(val as string) ?? ""}
                          onChange={(e) => setEdit((x) => ({ ...x!, [f.key]: e.target.value }))}
                        />
                      )}
                      {f.type === "number" && (
                        <Input
                          id={`f-${f.key}`}
                          type="number"
                          min={1}
                          value={(val as number) ?? ""}
                          onChange={(e) =>
                            setEdit((x) => ({ ...x!, [f.key]: Number(e.target.value) }))
                          }
                        />
                      )}
                      {f.type === "company" && (
                        <Combobox
                          ariaLabel={f.label}
                          value={(val as string) ?? ""}
                          onChange={(x) => setEdit((p) => ({ ...p!, [f.key]: x }))}
                          placeholder="Choose a company"
                          options={lk.allCompanies
                            .filter((c) => c.is_active || c.id === val)
                            .map((c) => ({ value: c.id, label: c.name }))}
                        />
                      )}
                      {f.type === "member" && (
                        <Combobox
                          ariaLabel={f.label}
                          value={(val as string | null) ?? ""}
                          onChange={(x) => setEdit((p) => ({ ...p!, [f.key]: x || null }))}
                          allowClear
                          placeholder="Nobody"
                          searchPlaceholder="Search team members…"
                          options={lk.allMembers
                            .filter((m) => m.id !== edit?.id && (m.is_active || m.id === val))
                            .sort((a, b) => a.full_name.localeCompare(b.full_name))
                            .map((m) => ({
                              value: m.id,
                              label: m.full_name,
                              hint: roleLabel(m.role),
                            }))}
                        />
                      )}
                      {f.type === "select" && (
                        <Combobox
                          ariaLabel={f.label}
                          value={val as string}
                          onChange={(x) => setEdit((p) => ({ ...p!, [f.key]: x }))}
                          options={f.options!}
                        />
                      )}
                      {f.type === "color" && (
                        <div className="flex gap-2">
                          {COLORS.map((c) => (
                            <button
                              key={c}
                              type="button"
                              aria-label={`Colour ${c}`}
                              aria-pressed={val === c}
                              onClick={() => setEdit((p) => ({ ...p!, [f.key]: c }))}
                              className="size-8 rounded-full border-2 max-md:size-11"
                              style={{
                                backgroundColor: c,
                                borderColor: val === c ? "#17243a" : "transparent",
                              }}
                            />
                          ))}
                        </div>
                      )}
                    </Field>
                  );
                })}
            </div>
            {table === "members" && (
              <p className="meta mb-2">
                <b>{roleLabel(String(edit?.role ?? "user"))}:</b>{" "}
                {MEMBER_ROLES.find((r) => r.value === edit?.role)?.hint}. This is the job role; what
                the person may do in the app is set separately under Access Control.
              </p>
            )}
            {table === "members" && mode === "supabase" && (
              <p className="meta mb-3">
                To let this person sign in, save them here, then use Create login on the Team page.
                Leave the email blank for someone who only receives tasks.
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEdit(null)}>
                Cancel
              </Button>
              <Button type="submit">Save</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SettingsForm({ kind }: { kind: "taskid" | "dashboard" }) {
  const lk = useLookups();
  const { scope, backend } = useSession();
  const qc = useQueryClient();
  const s = lk.settings;
  const [f, setF] = useState({ ...s });
  useEffect(() => setF({ ...s }), [s, lk.v]);
  const maxQ = useQuery({
    queryKey: ["data", "maxno", lk.v],
    queryFn: () => backend.maxTaskNumber(),
  });
  const max = maxQ.data ?? 0;
  const save = async () => {
    try {
      await backend.saveSettings(
        scope!,
        kind === "taskid"
          ? { task_code_prefix: f.task_code_prefix, next_task_number: Number(f.next_task_number) }
          : {
              due_soon_days: Number(f.due_soon_days),
              stale_update_days: Number(f.stale_update_days),
              long_pending_days: Number(f.long_pending_days),
            },
      );
      invalidateData(qc);
      toast.success("Settings saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save.");
    }
  };
  const num = (
    k: "due_soon_days" | "stale_update_days" | "long_pending_days" | "next_task_number",
  ) => (
    <Input
      type="number"
      min={1}
      value={f[k]}
      onChange={(e) => setF((x) => ({ ...x, [k]: e.target.value as unknown as number }))}
    />
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      className="card-surface max-w-xl space-y-4 p-5"
    >
      {kind === "taskid" && (
        <>
          <Field label="Prefix" htmlFor="s-prefix">
            <Input
              id="s-prefix"
              value={f.task_code_prefix}
              onChange={(e) => setF((x) => ({ ...x, task_code_prefix: e.target.value }))}
            />
          </Field>
          <Field
            label={`Next number (can't go below ${Math.max(max + 1, s.next_task_number)})`}
            htmlFor="s-next"
          >
            {num("next_task_number")}
          </Field>
          <p className="meta">
            The next task will be {f.task_code_prefix}
            {String(f.next_task_number).padStart(3, "0")}. Existing Task IDs never change.
          </p>
        </>
      )}
      {kind === "dashboard" && (
        <>
          <Field label="“Due this week” window (days)" htmlFor="s-soon">
            {num("due_soon_days")}
          </Field>
          <Field label="Stale update after (days)" htmlFor="s-stale">
            {num("stale_update_days")}
          </Field>
          <Field label="Long pending after (days)" htmlFor="s-long">
            {num("long_pending_days")}
          </Field>
        </>
      )}
      <Button type="submit">Save</Button>
    </form>
  );
}

function AuditTab() {
  const { scope, backend } = useSession();
  const q = useQuery({ queryKey: ["data", "audit"], queryFn: () => backend.audit(scope!) });
  const rows = q.data ?? [];
  if (!rows.length)
    return (
      <div className="card-surface">
        <EmptyState text="No settings changes yet." />
      </div>
    );
  return (
    <div className="card-surface overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-[13px]">
        <thead>
          <tr className="border-b text-left text-[12px] text-slate">
            <th className="px-3 py-2 font-medium">When</th>
            <th className="px-3 py-2 font-medium">Who</th>
            <th className="px-3 py-2 font-medium">Entity</th>
            <th className="px-3 py-2 font-medium">Action</th>
            <th className="px-3 py-2 font-medium">Change</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((a) => {
            const nv = a.new_value as Record<string, unknown> | null;
            const ov = a.old_value as Record<string, unknown> | null;
            const name = (nv?.name ?? nv?.full_name ?? ov?.name ?? ov?.full_name ?? "") as string;
            const diff =
              nv && ov && typeof nv === "object"
                ? Object.keys(nv)
                    .filter((k) => JSON.stringify(nv[k]) !== JSON.stringify(ov[k]))
                    .map((k) => `${k}: ${String(ov[k] ?? "—")} → ${String(nv[k] ?? "—")}`)
                    .join("; ")
                : "";
            return (
              <tr key={a.id} className="border-b last:border-0 align-top">
                <td className="whitespace-nowrap px-3 py-2">{fmtDateTime(a.occurred_at)}</td>
                <td className="px-3 py-2">{a.actor_name}</td>
                <td className="px-3 py-2">{a.entity}</td>
                <td className="px-3 py-2 capitalize">{a.action}</td>
                <td className="px-3 py-2 text-slate">
                  {name} {diff}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Sections of Settings > Setup, in the order they appear. */
const SETUP: { id: string; title: string; hint: string; render: () => React.ReactNode }[] = [
  {
    id: "companies",
    title: "Companies",
    hint: "The businesses tasks belong to",
    render: () => <LookupTab table="companies" />,
  },
  {
    id: "projects",
    title: "Projects",
    hint: "Each project belongs to a company and can be assigned to a team member; tasks are linked to projects",
    render: () => <LookupTab table="projects" />,
  },
  {
    id: "members",
    title: "Team Members",
    hint: "People, their functional role and who they are responsible to",
    render: () => <LookupTab table="members" />,
  },
  {
    id: "categories",
    title: "Categories",
    hint: "How tasks are grouped",
    render: () => <LookupTab table="categories" />,
  },
  {
    id: "priorities",
    title: "Priorities",
    hint: "Priority names, order and colours",
    render: () => <LookupTab table="priorities" />,
  },
  {
    id: "statuses",
    title: "Statuses",
    hint: "Task statuses and whether they close a task",
    render: () => <LookupTab table="statuses" />,
  },
  {
    id: "taskid",
    title: "Task ID",
    hint: "Prefix and next number",
    render: () => <SettingsForm kind="taskid" />,
  },
  {
    id: "dashboard",
    title: "Dashboard Rules",
    hint: "Thresholds behind the dashboard flags",
    render: () => <SettingsForm kind="dashboard" />,
  },
];
export const SETUP_SECTION_ORDER = SETUP.map((x) => x.id);

/** Everyone opens Setup for their own Credentials; the company-wide sections are for Admins and Super Users. */
function SetupTab({ isAdmin }: { isAdmin: boolean }) {
  return (
    <div className="space-y-4">
      <CollapsibleSection
        id="setup-credentials"
        title="Credentials"
        hint="Your password, and a PIN lock for this device"
        defaultOpen={false}
      >
        <div className="space-y-4">
          <PasswordPanel />
          <AppLockPanel />
        </div>
      </CollapsibleSection>
      {(isAdmin ? SETUP : []).map((x, i) => (
        <CollapsibleSection
          key={x.id}
          id={`setup-${x.id}`}
          title={x.title}
          hint={x.hint}
          defaultOpen={i === 0}
        >
          {x.render()}
        </CollapsibleSection>
      ))}
    </div>
  );
}

function SettingsPage() {
  const { scope } = useSession();
  const isAdmin = scope?.role === "admin";
  // Appearance, Setup (Credentials only) and Version & Build are open to everyone; the rest is for Admins and Super Users.
  const voice = !useHiddenModules().has("voice") && scope?.role !== "guest";
  const [tab, setTab] = useState(() =>
    window.location.hash === "#voice" ? "voice" : "appearance",
  );
  const tabs: [string, string][] = [
    ["appearance", "Appearance"],
    ["setup", "Setup"],
    ...(isAdmin
      ? ([
          ["access", "Access Control"],
          ["import", "Data Import"],
          ["audit", "Audit Log"],
        ] as [string, string][])
      : []),
    ...(voice ? ([["voice", "Voice & AI"]] as [string, string][]) : []),
    ["version", "Version & Build"],
    ["manual", "User Manual"],
    ["tutorial", "Tutorial"],
  ];
  return (
    <>
      <PageHeader title="Settings" />
      <PageBody>
        <Tabs value={tab} onValueChange={setTab}>
          <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
            <TabsList className="h-auto w-max flex-nowrap bg-light-grey">
              {tabs.map(([v, l]) => (
                <TabsTrigger key={v} value={v} className="max-md:min-h-11">
                  {l}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          <TabsContent value="appearance" className="mt-4">
            <AppearancePanel />
          </TabsContent>
          <TabsContent value="setup" className="mt-4">
            <SetupTab isAdmin={isAdmin} />
          </TabsContent>
          {isAdmin && (
            <>
              <TabsContent value="access" className="mt-4">
                <AccessPanel />
              </TabsContent>
              <TabsContent value="import" className="mt-4">
                <ImportWizard />
              </TabsContent>
              <TabsContent value="audit" className="mt-4">
                <AuditTab />
              </TabsContent>
            </>
          )}
          {voice && (
            <TabsContent value="voice" className="mt-4">
              <VoiceAiPanel />
            </TabsContent>
          )}
          <TabsContent value="version" className="mt-4">
            <VersionPanel />
          </TabsContent>
          <TabsContent value="manual" className="mt-4">
            <DocsViewer kind="manual" />
          </TabsContent>
          <TabsContent value="tutorial" className="mt-4">
            <DocsViewer kind="tutorial" />
          </TabsContent>
        </Tabs>
      </PageBody>
    </>
  );
}
export type { Role };
