import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, Segmented } from "@/components/app/bits";
import {
  ConfirmDelete,
  FormDialog,
  Listing,
  ModulePage,
  usePeople,
  type FormField,
} from "@/components/pms/kit";
import { LoginDialog } from "@/components/pms/Login";
import { Key, Pencil, Plus } from "@/lib/icons";
import {
  deleteRow,
  MODULES,
  one,
  upsertRow,
  useMayDelete,
  usePms,
  useSave,
  type Row,
} from "@/lib/pms";
import { useLookups, useSession } from "@/lib/session";
import { accessLabel, isAdminTier, roleLabel } from "@/lib/types";

export const Route = createFileRoute("/people")({
  head: () => ({ meta: [{ title: "Team — The NSGC Nexus" }] }),
  component: People,
});

function People() {
  const { scope } = useSession();
  const people = usePeople();
  const { run, busy } = useSave();
  const [tab, setTab] = useState<"team" | "companies" | "departments" | "groups">("team");
  const [person, setPerson] = useState<Row | null>(null);
  const [perms, setPerms] = useState<Row | null>(null);
  const [login, setLogin] = useState<Row | null>(null);
  const [dep, setDep] = useState<Row | "new" | null>(null);
  const [grp, setGrp] = useState<Row | "new" | null>(null);
  const [co, setCo] = useState<Row | "new" | null>(null);
  const mayDelete = useMayDelete();
  const companies = usePms(["companies"], (sb) =>
    sb.from("companies").select("*").order("sort_order").order("name"),
  );
  const admin = isAdminTier(scope);
  const team = usePms(["team"], (sb) =>
    sb
      .from("team_members")
      .select("*")
      .eq("is_active", true)
      .order("seniority", { ascending: false })
      .order("full_name"),
  );
  const deps = usePms(["departments"], (sb) =>
    sb.from("departments").select("*").order("sort_order").order("name"),
  );
  const groups = usePms(["groups"], (sb) => sb.from("member_groups").select("*").order("name"));
  const depOf = (id: unknown) => deps.data?.find((d) => d.id === id);
  const fields: FormField[] = [
    {
      key: "department_id",
      label: "Department",
      type: "select",
      options: (deps.data ?? []).map((d) => ({ value: d.id, label: String(d.name) })),
    },
    { key: "phone", label: "Phone" },
    { key: "leadership_role", label: "Leadership role" },
    { key: "staff_role", label: "Staff role" },
    { key: "evaluator_id", label: "Evaluator", type: "member" },
    {
      key: "weekly_capacity",
      label: "Weekly hours",
      type: "number",
      min: 0,
      max: 168,
      required: true,
    },
    {
      key: "seniority",
      label: "Seniority (higher first)",
      type: "number",
      step: 1,
      min: 0,
      max: 1000,
      required: true,
    },
    { key: "attendance_enabled", label: "Include in attendance", type: "bool" },
    { key: "skills", label: "Skills", wide: true },
  ];
  return (
    <ModulePage
      title="Team"
      actions={
        tab === "companies" && admin ? (
          <Button variant="outline" onClick={() => setCo("new")}>
            <Plus />
            Company
          </Button>
        ) : tab === "departments" && admin ? (
          <Button variant="outline" onClick={() => setDep("new")}>
            <Plus />
            Department
          </Button>
        ) : tab === "groups" ? (
          <Button variant="outline" onClick={() => setGrp("new")}>
            <Plus />
            Group
          </Button>
        ) : undefined
      }
    >
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "team", label: "People" },
          { value: "companies", label: "Companies" },
          { value: "departments", label: "Departments" },
          { value: "groups", label: "My groups" },
        ]}
        className="whitespace-nowrap max-md:flex max-md:[&>button]:flex-auto max-md:[&>button]:px-1"
      />
      {tab === "team" && (
        <Listing q={team} empty="No team members yet. Add them in Settings.">
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {(team.data ?? []).map((m) => (
              <li
                key={m.id}
                className="card-surface space-y-2.5 p-4"
                style={{
                  borderLeft: `3px solid ${String(depOf(m.department_id)?.color ?? "transparent")}`,
                }}
              >
                <div className="flex items-center gap-3">
                  <Avatar name={String(m.full_name)} size={38} />
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-[14.5px] font-semibold">{String(m.full_name)}</h2>
                    <p className="meta truncate">
                      {String(m.leadership_role ?? m.staff_role ?? roleLabel(String(m.role)))}
                    </p>
                  </div>
                  {admin && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit ${m.full_name}`}
                      onClick={() => setPerson(m)}
                    >
                      <Pencil />
                    </Button>
                  )}
                  {scope?.access === "super_user" &&
                    !["super_user", "admin"].includes(String(m.access)) && (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Permissions for ${m.full_name}`}
                        onClick={() => setPerms(m)}
                      >
                        <Key />
                      </Button>
                    )}
                </div>
                <dl className="grid grid-cols-2 gap-1.5 text-[13px]">
                  <div>
                    <dt className="meta">Department</dt>
                    <dd>{String(depOf(m.department_id)?.name ?? "—")}</dd>
                  </div>
                  <div>
                    <dt className="meta">Access</dt>
                    <dd>{accessLabel(String(m.access))}</dd>
                  </div>
                  <div>
                    <dt className="meta">Responsible to</dt>
                    <dd>{people.name(m.responsible_to_id)}</dd>
                  </div>
                  <div>
                    <dt className="meta">Phone</dt>
                    <dd>{String(m.phone ?? "—")}</dd>
                  </div>
                </dl>
                {!!m.skills && <p className="meta">{String(m.skills)}</p>}
                {scope?.access === "super_user" && m.id !== scope.memberId && (
                  <div className="flex items-center justify-between gap-2 border-t pt-2.5">
                    <span className="meta truncate">
                      {m.user_id ? String(m.email ?? "Has a login") : "No login yet"}
                    </span>
                    <Button variant="outline" size="sm" onClick={() => setLogin(m)}>
                      {m.user_id ? "Reset password" : "Create login"}
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Listing>
      )}
      {tab === "companies" && (
        <Listing q={companies} empty="No companies yet.">
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {(companies.data ?? []).map((c) => (
              <li
                key={c.id}
                className="card-surface space-y-2 p-4"
                style={{ borderLeft: `3px solid ${String(c.color)}` }}
              >
                <div className="flex items-start gap-3">
                  {!!c.logo_url && (
                    <img
                      src={String(c.logo_url)}
                      alt=""
                      className="size-10 rounded object-contain"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-[14.5px] font-semibold">{String(c.name)}</h2>
                    <p className="meta">
                      {[
                        c.short_code,
                        c.is_default ? "Default" : null,
                        c.is_active ? null : "Inactive",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  {admin && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit ${c.name}`}
                      onClick={() => setCo(c)}
                    >
                      <Pencil />
                    </Button>
                  )}
                  {(admin || mayDelete("companies")) && (
                    <ConfirmDelete
                      what={String(c.name)}
                      onConfirm={() => void run(deleteRow("companies", c.id), "Company deleted")}
                    />
                  )}
                </div>
                <p className="text-[13px]">
                  <span className="meta">{String(c.head_role)}</span> {people.name(c.head_id)}
                </p>
                {!!c.description && (
                  <p className="text-[13px] text-slate">{String(c.description)}</p>
                )}
              </li>
            ))}
          </ul>
        </Listing>
      )}
      {tab === "departments" && (
        <Listing q={deps} empty="No departments yet.">
          <ul className="card-surface divide-y">
            {(deps.data ?? []).map((d) => (
              <li key={d.id} className="flex items-center gap-3 px-4 py-3">
                <span
                  className="size-3 rounded-full"
                  style={{ backgroundColor: String(d.color) }}
                />
                <span className="min-w-0 flex-1">
                  <b className="text-[14px]">{String(d.name)}</b>{" "}
                  <span className="meta">
                    {String(d.description ?? "")}
                    {d.is_active ? "" : " (inactive)"}
                  </span>
                </span>
                <span className="meta tnum">
                  {(team.data ?? []).filter((m) => m.department_id === d.id).length} people
                </span>
                {admin && (
                  <>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit ${d.name}`}
                      onClick={() => setDep(d)}
                    >
                      <Pencil />
                    </Button>
                    <ConfirmDelete
                      what={String(d.name)}
                      onConfirm={() =>
                        void run(deleteRow("departments", d.id), "Department deleted")
                      }
                    />
                  </>
                )}
              </li>
            ))}
          </ul>
        </Listing>
      )}
      {tab === "groups" && (
        <Listing q={groups} empty="Groups are private to you. Use them to filter attendance.">
          <ul className="card-surface divide-y">
            {(groups.data ?? []).map((g) => (
              <li key={g.id} className="flex items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <b className="text-[14px]">{String(g.name)}</b>
                  <span className="meta block truncate">
                    {(g.member_ids as string[]).map(people.name).join(", ") || "Nobody yet"}
                  </span>
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit ${g.name}`}
                  onClick={() => setGrp(g)}
                >
                  <Pencil />
                </Button>
                <ConfirmDelete
                  what={String(g.name)}
                  onConfirm={() => void run(deleteRow("member_groups", g.id), "Group deleted")}
                />
              </li>
            ))}
          </ul>
        </Listing>
      )}
      <FormDialog
        open={!!person}
        onClose={() => setPerson(null)}
        title={String(person?.full_name ?? "")}
        fields={fields}
        initial={person ?? {}}
        busy={busy}
        onSave={(v) =>
          run(
            (sb) => one(sb.from("team_members").update(v).eq("id", person!.id).select("id")),
            "Profile saved",
          )
        }
      />
      <FormDialog
        open={!!co}
        onClose={() => setCo(null)}
        title="Company"
        busy={busy}
        fields={[
          { key: "name", label: "Name", required: true },
          { key: "short_code", label: "Short code" },
          {
            key: "head_role",
            label: "Head's title",
            type: "select",
            required: true,
            options: ["Managing Director", "Chief Executive Officer"],
          },
          { key: "head_id", label: "Head", type: "member" },
          { key: "color", label: "Colour", type: "color", required: true },
          { key: "is_active", label: "Active", type: "bool" },
          { key: "logo_url", label: "Logo web address (https)", wide: true },
          { key: "description", label: "Description", type: "textarea" },
        ]}
        initial={
          co && co !== "new"
            ? co
            : { head_role: "Managing Director", color: "#344b68", is_active: true }
        }
        onSave={(v) => {
          if (v.logo_url && !/^https:\/\//.test(String(v.logo_url))) {
            toast.error("The logo address must start with https://");
            return Promise.resolve(false);
          }
          return run(
            upsertRow("companies", v, co && co !== "new" ? co.id : undefined),
            "Company saved",
          );
        }}
      />
      <FormDialog
        open={!!dep}
        onClose={() => setDep(null)}
        title="Department"
        busy={busy}
        fields={[
          { key: "name", label: "Name", required: true },
          { key: "color", label: "Colour", type: "color", required: true },
          { key: "description", label: "Description", type: "textarea" },
          { key: "is_active", label: "Active", type: "bool" },
        ]}
        initial={dep && dep !== "new" ? dep : { color: "#4388d6", is_active: true }}
        onSave={(v) =>
          run(
            upsertRow("departments", v, dep && dep !== "new" ? dep.id : undefined),
            "Department saved",
          )
        }
      />
      <FormDialog
        open={!!grp}
        onClose={() => setGrp(null)}
        title="Group"
        busy={busy}
        fields={[
          { key: "name", label: "Name", required: true, wide: true },
          { key: "member_ids", label: "People", type: "members" },
        ]}
        initial={grp && grp !== "new" ? grp : {}}
        onSave={(v) =>
          run(
            upsertRow("member_groups", v, grp && grp !== "new" ? grp.id : undefined),
            "Group saved",
          )
        }
      />
      {login && <LoginDialog key={login.id} m={login} onClose={() => setLogin(null)} />}
      {perms && <Permissions key={perms.id} m={perms} onClose={() => setPerms(null)} />}
    </ModulePage>
  );
}

function Permissions({ m, onClose }: { m: Row; onClose: () => void }) {
  const q = usePms<Perms[]>(["perms", m.id], (sb) =>
    sb
      .from("member_permissions")
      .select("hidden_modules,can_delete,allowed_project_ids")
      .eq("member_id", m.id),
  );
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{String(m.full_name)}: permissions</DialogTitle>
          <DialogDescription>What this person can open, and extra delete rights.</DialogDescription>
        </DialogHeader>
        {q.isSuccess && !q.isPlaceholderData && (
          <PermForm id={m.id} start={q.data[0]} onClose={onClose} />
        )}
      </DialogContent>
    </Dialog>
  );
}
interface Perms {
  hidden_modules: string[];
  can_delete: string[];
  allowed_project_ids: string[];
}

function PermForm({ id, start, onClose }: { id: string; start?: Perms; onClose: () => void }) {
  const { run, busy } = useSave();
  const [hidden, setHidden] = useState(start?.hidden_modules ?? []);
  const lk = useLookups();
  const [del, setDel] = useState(start?.can_delete ?? []);
  const [only, setOnly] = useState(start?.allowed_project_ids ?? []);
  const flip = (a: string[], k: string, on: boolean) =>
    on ? [...a.filter((x) => x !== k), k] : a.filter((x) => x !== k);
  const row = (key: string, label: string, on: boolean, set: (c: boolean) => void) => (
    <label key={key} className="flex min-h-9 items-center gap-2.5 text-[13.5px] max-md:min-h-11">
      <Checkbox checked={on} onCheckedChange={(c) => set(!!c)} />
      {label}
    </label>
  );
  return (
    <>
      <div className="grid grid-cols-2 gap-x-4">
        {MODULES.map(([k, l]) =>
          row(k, l, !hidden.includes(k), (c) => setHidden((h) => flip(h, k, !c))),
        )}
      </div>
      <div className="border-t pt-2">
        {row("d-ev", "Can delete evaluations", del.includes("evaluations"), (c) =>
          setDel((d) => flip(d, "evaluations", c)),
        )}
        {row("d-re", "Can delete written reports", del.includes("reports"), (c) =>
          setDel((d) => flip(d, "reports", c)),
        )}
        {row("d-pr", "Can delete projects", del.includes("projects"), (c) =>
          setDel((d) => flip(d, "projects", c)),
        )}
        {row("d-co", "Can delete companies", del.includes("companies"), (c) =>
          setDel((d) => flip(d, "companies", c)),
        )}
      </div>
      <div className="border-t pt-2">
        <p className="text-[13.5px] font-medium">Projects this person can see</p>
        <p className="meta">
          {only.length
            ? `Only the ${only.length} ticked. Work assigned to them always shows.`
            : "All projects. Tick some to limit them."}
        </p>
        <div className="max-h-40 overflow-y-auto">
          {lk.allProjects.map((p) =>
            row(p.id, p.name, only.includes(p.id), (c) => setOnly((o) => flip(o, p.id, c))),
          )}
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          disabled={busy}
          onClick={async () => {
            if (
              await run(
                (sb) =>
                  sb.from("member_permissions").upsert({
                    member_id: id,
                    hidden_modules: hidden,
                    can_delete: del,
                    allowed_project_ids: only,
                  }),
                "Permissions saved",
              )
            )
              onClose();
          }}
        >
          Save
        </Button>
      </DialogFooter>
    </>
  );
}
