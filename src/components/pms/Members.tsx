import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Avatar, Combobox, Field } from "@/components/app/bits";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { invalidateData } from "@/lib/hooks";
import { Key, Pencil, Plus } from "@/lib/icons";
import { MODULES, must, pmsClient, usePms, type ModuleKey, type Row } from "@/lib/pms";
import { useLookups, useSession } from "@/lib/session";
import { uid } from "@/lib/store";
import {
  ACCESS_ROLES,
  accessLabel,
  MEMBER_ROLES,
  roleLabel,
  roleRank,
  type Member,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { LoginDialog } from "./Login";

/** What a Super User can switch off for one person. Everything is on until it is switched off. */
interface Perms {
  hidden_modules: string[];
  hidden_company_ids: string[];
  hidden_project_ids: string[];
  can_delete: string[];
}
const ALL_ON: Perms = {
  hidden_modules: [],
  hidden_company_ids: [],
  hidden_project_ids: [],
  can_delete: [],
};
const DELETE_RIGHTS = [
  ["evaluations", "Delete evaluations"],
  ["reports", "Delete written reports"],
  ["projects", "Delete projects"],
  ["companies", "Delete companies"],
] as const;
const flip = (list: string[], key: string, on: boolean) =>
  on ? [...list.filter((x) => x !== key), key] : list.filter((x) => x !== key);
export const byRole = (a: Member, b: Member) =>
  roleRank(a.role) - roleRank(b.role) || a.full_name.localeCompare(b.full_name);

/** Settings, Setup, Team Members: the one place where people are added and changed. */
export function MembersTab({
  open,
  onOpen,
}: {
  /** a team member's id, "new", or nothing */
  open?: string;
  onOpen: (id: string | undefined) => void;
}) {
  const lk = useLookups();
  const { scope, backend } = useSession();
  const qc = useQueryClient();
  const people = [...lk.allMembers].sort(byRole);
  const person = people.find((m) => m.id === open);
  const setActive = async (m: Member, is_active: boolean) => {
    try {
      await backend.saveLookup(scope!, "members", { id: m.id, is_active } as never);
      invalidateData(qc);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save.");
    }
  };
  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button onClick={() => onOpen("new")}>
          <Plus />
          Add team member
        </Button>
      </div>
      <ul className="card-surface divide-y" aria-label="Team members">
        {people.map((m) => (
          <li
            key={m.id}
            className={cn("flex items-center gap-3 px-3.5 py-2.5", !m.is_active && "opacity-60")}
          >
            <Avatar name={m.full_name} size={32} />
            <button type="button" onClick={() => onOpen(m.id)} className="min-w-0 flex-1 text-left">
              <span className="block truncate text-[14px] font-medium">{m.full_name}</span>
              <span className="meta block truncate">
                {[
                  m.short_code,
                  roleLabel(m.role),
                  accessLabel(m.access),
                  m.user_id ? "can sign in" : "no login",
                  m.is_active ? "" : "inactive",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </button>
            <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center">
              <Switch
                checked={m.is_active}
                onCheckedChange={(on) => void setActive(m, on)}
                aria-label={`Active: ${m.full_name}`}
              />
            </label>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Edit ${m.full_name}`}
              onClick={() => onOpen(m.id)}
              className="size-8 max-md:size-11"
            >
              <Pencil />
            </Button>
          </li>
        ))}
      </ul>
      {(open === "new" || person) && (
        <MemberDialog
          key={person?.id ?? "new"}
          person={person}
          onClose={() => onOpen(undefined)}
          onCreated={onOpen}
        />
      )}
    </div>
  );
}

function Part({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="space-y-3 border-t pt-4 first:border-0 first:pt-0">
      <div>
        <h3 className="text-[14px] font-semibold">{title}</h3>
        {hint && <p className="meta">{hint}</p>}
      </div>
      {children}
    </section>
  );
}
function Toggle({
  label,
  on,
  set,
  disabled,
  strong,
}: {
  label: string;
  on: boolean;
  set: (on: boolean) => void;
  disabled?: boolean;
  strong?: boolean;
}) {
  return (
    <label
      className={cn(
        "flex min-h-9 items-center justify-between gap-3 text-[13.5px] max-md:min-h-11",
        strong && "font-medium",
        disabled && "text-muted-foreground",
      )}
    >
      <span className="min-w-0 truncate">{label}</span>
      <Switch checked={on} onCheckedChange={set} disabled={disabled} aria-label={label} />
    </label>
  );
}

function MemberDialog({
  person,
  onClose,
  onCreated,
}: {
  person?: Member;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const { scope, backend, mode } = useSession();
  const qc = useQueryClient();
  const isSuper = scope?.access === "super_user";
  const db = mode === "supabase";
  const [f, setF] = useState<Partial<Member>>(
    person ?? {
      role: "user",
      access: "member",
      responsible_to_id: null,
      attendance_enabled: true,
      is_active: true,
    },
  );
  const set = (p: Partial<Member>) => setF((x) => ({ ...x, ...p }));
  const [login, setLogin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const lk = useLookups();
  const deps = usePms(["departments"], (sb) =>
    sb.from("departments").select("*").order("sort_order").order("name"),
  );
  // what is switched off for this person (Super Users only)
  const saved = usePms<Perms[]>(
    ["perms", person?.id],
    (sb) =>
      sb
        .from("member_permissions")
        .select("hidden_modules,hidden_company_ids,hidden_project_ids,can_delete")
        .eq("member_id", person!.id),
    db && isSuper && !!person,
  );
  const ready = !person || !db || !isSuper || (saved.isSuccess && !saved.isPlaceholderData);
  const [perms, setPerms] = useState<Perms | null>(person ? null : ALL_ON);
  useEffect(() => {
    if (person && ready) setPerms((p) => p ?? saved.data?.[0] ?? ALL_ON);
  }, [person, ready, saved.data]);
  const p = perms ?? ALL_ON;
  const always = f.access === "super_user" || f.access === "admin";
  // an Admin may open a Super User's data but not change it: the database refuses it too
  const locked = !isSuper && person?.access === "super_user";

  const others = lk.allMembers
    .filter((m) => m.id !== person?.id)
    .sort((a, b) => a.full_name.localeCompare(b.full_name));
  const who = (value: string | null | undefined) =>
    others
      .filter((m) => m.is_active || m.id === value)
      .map((m) => ({ value: m.id, label: m.full_name, hint: roleLabel(m.role) }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!f.full_name?.trim()) return setErr("Enter the full name.");
    if (!f.short_code?.trim()) return setErr("Enter a short code, such as EHT.");
    setBusy(true);
    try {
      const row: Record<string, unknown> = {
        full_name: f.full_name.trim(),
        short_code: f.short_code.trim(),
        email: f.email?.trim() || null,
        role: f.role,
        responsible_to_id: f.responsible_to_id ?? null,
        is_active: f.is_active !== false,
      };
      if (person) row.id = person.id;
      if (isSuper) row.access = f.access;
      if (db)
        Object.assign(row, {
          department_id: f.department_id ?? null,
          phone: f.phone?.trim() || null,
          skills: f.skills?.trim() || null,
          evaluator_id: f.evaluator_id ?? null,
          attendance_enabled: f.attendance_enabled !== false,
        });
      else row.user_id = f.user_id ? f.user_id : login ? uid() : null;
      await backend.saveLookup(scope!, "members", row as never);
      let id = person?.id;
      if (db && isSuper) {
        const sb = await pmsClient();
        id ??= (
          await must<{ id: string }[]>(
            sb.from("team_members").select("id").eq("full_name", String(row.full_name)),
          )
        )[0]?.id;
        if (id && !always && (person || JSON.stringify(p) !== JSON.stringify(ALL_ON)))
          await must(sb.from("member_permissions").upsert({ member_id: id, ...p }));
      }
      invalidateData(qc);
      void qc.invalidateQueries({ queryKey: ["pms"] });
      toast.success(`${String(row.full_name)} saved`);
      // a new person usually needs a login next, so their form stays open
      if (!person && id) onCreated(id);
      else onClose();
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  };
  const text = (
    key: "full_name" | "short_code" | "email" | "phone" | "skills",
    label: string,
    required = false,
    className = "",
  ) => (
    <Field label={label} required={required} htmlFor={`m-${key}`} className={className}>
      <Input
        id={`m-${key}`}
        type={key === "email" ? "email" : "text"}
        value={f[key] ?? ""}
        onChange={(e) => set({ [key]: e.target.value })}
        className="max-md:min-h-11"
      />
    </Field>
  );

  if (login && person && db)
    return <LoginDialog m={person as unknown as Row} onClose={() => setLogin(false)} />;
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <form onSubmit={save} className="space-y-5">
          <DialogHeader>
            <DialogTitle>{person ? `Edit ${person.full_name}` : "Add team member"}</DialogTitle>
            <DialogDescription>
              Everything about this person is set here. Changes are written to the audit log.
            </DialogDescription>
          </DialogHeader>
          {locked && (
            <p role="status" className="rounded-lg bg-soft-blue p-3 text-[13px]">
              Only a Super User can change a Super User.
            </p>
          )}
          <fieldset disabled={locked} className="min-w-0 space-y-5">
            <Part title="Profile">
              <div className="grid gap-3.5 sm:grid-cols-2">
                {text("full_name", "Full name", true)}
                {text("short_code", "Short code (e.g. EHT)", true)}
                <Field label="Role" required>
                  <Combobox
                    ariaLabel="Role"
                    value={f.role ?? "user"}
                    onChange={(role) => role && set({ role: role as Member["role"] })}
                    options={MEMBER_ROLES}
                  />
                </Field>
                {db && (
                  <Field label="Department">
                    <Combobox
                      ariaLabel="Department"
                      allowClear
                      placeholder="None"
                      value={f.department_id ?? ""}
                      onChange={(v) => set({ department_id: v || null })}
                      options={(deps.data ?? []).map((d) => ({
                        value: d.id,
                        label: String(d.name),
                      }))}
                    />
                  </Field>
                )}
                <Field label="Responsible to">
                  <Combobox
                    ariaLabel="Responsible to"
                    allowClear
                    placeholder="Nobody"
                    searchPlaceholder="Search team members…"
                    value={f.responsible_to_id ?? ""}
                    onChange={(v) => set({ responsible_to_id: v || null })}
                    options={who(f.responsible_to_id)}
                  />
                </Field>
                {db && (
                  <>
                    <Field label="Evaluator">
                      <Combobox
                        ariaLabel="Evaluator"
                        allowClear
                        placeholder="Nobody"
                        searchPlaceholder="Search team members…"
                        value={f.evaluator_id ?? ""}
                        onChange={(v) => set({ evaluator_id: v || null })}
                        options={who(f.evaluator_id)}
                      />
                    </Field>
                    {text("phone", "Phone")}
                    {text("skills", "Skills")}
                  </>
                )}
              </div>
              <div className="grid gap-x-8 sm:grid-cols-2">
                <Toggle
                  label="Active"
                  on={f.is_active !== false}
                  set={(is_active) => set({ is_active })}
                />
                {db && (
                  <Toggle
                    label="Include in attendance"
                    on={f.attendance_enabled !== false}
                    set={(attendance_enabled) => set({ attendance_enabled })}
                  />
                )}
              </div>
            </Part>

            <Part title="Access and login">
              <div className="grid items-start gap-3.5 sm:grid-cols-2">
                <Field label="Access level">
                  <Combobox
                    ariaLabel="Access level"
                    value={f.access ?? "member"}
                    disabled={!isSuper}
                    onChange={(v) => v && set({ access: v as Member["access"] })}
                    options={ACCESS_ROLES.map((r) => ({ value: r.value, label: r.label }))}
                  />
                  <p className="meta mt-1">
                    {isSuper
                      ? ACCESS_ROLES.find((r) => r.value === (f.access ?? "member"))?.hint
                      : "Only a Super User can change this."}
                  </p>
                </Field>
                {text("email", "Email")}
              </div>
              {!db && !person?.user_id && <Toggle label="Can sign in" on={login} set={setLogin} />}
              {db && isSuper && person && person.id !== scope?.memberId && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
                  <span className="meta">
                    {person.user_id
                      ? `Signs in with ${person.email ?? "their email"}`
                      : "No login yet"}
                  </span>
                  <Button type="button" variant="outline" size="sm" onClick={() => setLogin(true)}>
                    <Key />
                    {person.user_id ? "Reset password" : "Create login"}
                  </Button>
                </div>
              )}
              {db && isSuper && !person && (
                <p className="meta">Save first; then you can create their login here.</p>
              )}
            </Part>

            {db && isSuper && (
              <Part
                title="Companies, projects and pages"
                hint={
                  always
                    ? undefined
                    : "Everything is on. Switch off what this person should not see. Their own work always shows."
                }
              >
                {always ? (
                  <p className="meta">
                    {accessLabel(f.access)}s always see every company, project and page.
                  </p>
                ) : !perms ? (
                  <Skeleton className="h-40 w-full" />
                ) : (
                  <div className="grid gap-6 sm:grid-cols-2">
                    <div role="group" aria-label="Companies and projects" className="min-w-0">
                      {lk.allCompanies.map((c) => {
                        const on = !p.hidden_company_ids.includes(c.id);
                        return (
                          <div key={c.id} className="border-b py-1 last:border-0">
                            <Toggle
                              strong
                              label={c.name}
                              on={on}
                              set={(v) =>
                                setPerms({
                                  ...p,
                                  hidden_company_ids: flip(p.hidden_company_ids, c.id, !v),
                                })
                              }
                            />
                            <div className="pl-4">
                              {lk.allProjects
                                .filter((j) => j.company_id === c.id)
                                .map((j) => (
                                  <Toggle
                                    key={j.id}
                                    label={j.name}
                                    disabled={!on}
                                    on={on && !p.hidden_project_ids.includes(j.id)}
                                    set={(v) =>
                                      setPerms({
                                        ...p,
                                        hidden_project_ids: flip(p.hidden_project_ids, j.id, !v),
                                      })
                                    }
                                  />
                                ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="min-w-0 space-y-4">
                      <div role="group" aria-label="Pages">
                        <p className="meta font-medium">Pages</p>
                        {MODULES.map(([k, label]) => (
                          <Toggle
                            key={k}
                            label={label}
                            on={!p.hidden_modules.includes(k satisfies ModuleKey)}
                            set={(v) =>
                              setPerms({ ...p, hidden_modules: flip(p.hidden_modules, k, !v) })
                            }
                          />
                        ))}
                      </div>
                      {f.access !== "guest" && (
                        <div role="group" aria-label="Extra rights">
                          <p className="meta font-medium">Extra rights (off unless switched on)</p>
                          {DELETE_RIGHTS.map(([k, label]) => (
                            <Toggle
                              key={k}
                              label={label}
                              on={p.can_delete.includes(k)}
                              set={(v) => setPerms({ ...p, can_delete: flip(p.can_delete, k, v) })}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </Part>
            )}
          </fieldset>
          <DialogFooter className="sticky -bottom-6 z-10 -mx-6 -mb-6 gap-y-2 sm:items-center border-t bg-background px-6 py-3">
            {err && (
              <p role="alert" className="mr-auto text-[13px] text-st-red">
                {err}
              </p>
            )}
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
              {locked ? "Close" : "Cancel"}
            </Button>
            {!locked && (
              <Button type="submit" disabled={busy || (!!person && isSuper && db && !perms)}>
                {busy ? "Saving…" : "Save"}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
