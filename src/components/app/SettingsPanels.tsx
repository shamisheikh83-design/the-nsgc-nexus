import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { invalidateData } from "@/lib/hooks";
import { useLookups, useSession } from "@/lib/session";
import { ACCESS_ROLES, accessLabel, roleLabel, type AccessRole, type Member } from "@/lib/types";
import {
  APP_NAME,
  APP_VERSION,
  BUILD_NUMBER,
  BUILD_SHA,
  BUILD_TIME,
  RELEASES,
} from "@/lib/version";
import { Download, RotateCcw, ShieldCheck } from "@/lib/icons";
import { Avatar, Combobox } from "./bits";
import { CollapsibleSection } from "./Section";

/* ---- Access Control ------------------------------------------------------------------------ */
const CAN: { what: string; rows: [AccessRole, string][] }[] = [
  {
    what: "What each App Control role can do",
    rows: [
      [
        "super_user",
        "Everything. The only role that can appoint, change or deactivate Admins and Super Users.",
      ],
      ["admin", "Settings, import, delete, team members and the audit log. Sees every task."],
      [
        "member",
        "Works within the functional role: CEO, COO, Managing Director, Director, Manager, Executive and Assistant Manager see every task and create, assign and update; Intern and User work on their own tasks.",
      ],
      [
        "guest",
        "Read-only. Sees only the tasks assigned to them and cannot change, create or comment.",
      ],
    ],
  },
];

export function AccessPanel() {
  const { scope, backend } = useSession();
  const lk = useLookups();
  const qc = useQueryClient();
  const isSuper = scope?.access === "super_user";
  const people = lk.allMembers.slice().sort((a, b) => a.full_name.localeCompare(b.full_name));
  const set = async (m: Member, access: AccessRole) => {
    try {
      await backend.saveLookup(scope!, "members", { ...m, access } as never);
      invalidateData(qc);
      toast.success(`${m.full_name} is now ${accessLabel(access)}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not change the role.");
    }
  };
  return (
    <div className="space-y-4">
      <section className="card-surface space-y-3 p-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-slate" />
          <div>
            <h3 className="section-title">App Control roles</h3>
            <p className="meta">
              Decides what each person can do in Nexus. This is separate from the functional role
              (CEO, Director, Manager, ...) set under Setup &gt; Team Members, which describes the
              job.
            </p>
          </div>
        </div>
        <dl className="grid gap-2 sm:grid-cols-2">
          {CAN[0]!.rows.map(([k, text]) => (
            <div key={k} className="rounded-lg bg-light-grey/70 p-3">
              <dt className="text-[13px] font-semibold">{accessLabel(k)}</dt>
              <dd className="meta mt-0.5">{text}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="card-surface overflow-hidden">
        <ul className="divide-y" aria-label="Team members and their App Control roles">
          {people.map((m) => {
            const top = m.access === "super_user" || m.access === "admin";
            const locked = !isSuper && top;
            const options = ACCESS_ROLES.filter((r) =>
              isSuper ? true : r.value === "member" || r.value === "guest",
            ).map((r) => ({
              value: r.value,
              label: r.label,
              hint: undefined as string | undefined,
            }));
            if (locked)
              options.push({ value: m.access, label: accessLabel(m.access), hint: undefined });
            return (
              <li
                key={m.id}
                className="flex flex-wrap items-center gap-3 px-4 py-3 max-md:flex-col max-md:items-stretch"
              >
                <span className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar name={m.full_name} size={34} />
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-medium">
                      {m.full_name}
                      {!m.is_active && <span className="meta ml-2">(inactive)</span>}
                    </span>
                    <span className="meta block truncate">
                      {roleLabel(m.role)}
                      {m.email ? ` · ${m.email}` : ""}
                      {m.user_id ? "" : " · no login"}
                    </span>
                  </span>
                </span>
                <div className="w-full sm:w-48">
                  <Combobox
                    ariaLabel={`App Control role for ${m.full_name}`}
                    value={m.access ?? "member"}
                    onChange={(v) => v && v !== m.access && void set(m, v as AccessRole)}
                    options={options}
                    disabled={locked}
                  />
                </div>
              </li>
            );
          })}
        </ul>
        {!isSuper && (
          <p className="meta border-t px-4 py-3">
            Only a Super User can appoint or change Admins and Super Users.
          </p>
        )}
      </section>
    </div>
  );
}

/* ---- Version & Build ----------------------------------------------------------------------- */
function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b py-2 last:border-0 max-sm:flex-col max-sm:gap-0.5">
      <dt className="text-[13px] text-slate">{k}</dt>
      <dd className="break-all text-[13.5px] font-medium sm:text-right">{v}</dd>
    </div>
  );
}
export function VersionPanel() {
  const { mode } = useSession();
  const [installed, setInstalled] = useState(false);
  const [sw, setSw] = useState("checking");
  const [checking, setChecking] = useState(false);
  useEffect(() => {
    setInstalled(
      window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as unknown as { standalone?: boolean }).standalone === true,
    );
    if (!("serviceWorker" in navigator)) return setSw("not supported");
    void navigator.serviceWorker
      .getRegistration()
      .then((r) => setSw(r ? "active" : "not registered"));
  }, []);
  const built = BUILD_TIME ? new Date(BUILD_TIME).toLocaleString() : "development build";
  const check = async () => {
    setChecking(true);
    try {
      const r = await navigator.serviceWorker?.getRegistration();
      if (r) {
        await r.update();
        toast.success(
          r.waiting ? "An update is ready. Reload to use it." : "You have the latest version.",
        );
      } else toast.success("You are running the latest published version.");
    } catch {
      toast.error("Could not check for updates right now.");
    }
    setChecking(false);
  };
  return (
    <div className="space-y-4">
      <section className="card-surface p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="section-title">
              {APP_NAME} {APP_VERSION}
            </h3>
            <p className="meta">Build {BUILD_NUMBER}</p>
          </div>
          <Button variant="outline" onClick={() => void check()} disabled={checking}>
            <RotateCcw />
            {checking ? "Checking…" : "Check for updates"}
          </Button>
        </div>
        <dl>
          <Row k="Version" v={APP_VERSION} />
          <Row k="Build number" v={BUILD_NUMBER} />
          <Row k="Commit" v={BUILD_SHA} />
          <Row k="Built" v={built} />
          <Row
            k="Data"
            v={mode === "supabase" ? "Connected to the database" : "Local mode (this browser only)"}
          />
          <Row
            k="Installed app"
            v={installed ? "Yes, running as an installed app" : "No, running in the browser"}
          />
          <Row k="Offline support" v={sw} />
          <Row k="Browser" v={typeof navigator === "undefined" ? "" : navigator.userAgent} />
        </dl>
      </section>
      <CollapsibleSection id="ver-notes" title="What's new" hint="Release notes">
        <ol className="space-y-4">
          {RELEASES.map((r) => (
            <li key={r.version}>
              <p className="text-[14px] font-semibold">
                {r.version}
                {r.date && <span className="meta ml-2 font-normal">{r.date}</span>}
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[13.5px] text-slate">
                {r.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </CollapsibleSection>
      <p className="meta flex items-center gap-1.5">
        <Download className="size-3.5" />
        Install Nexus from the browser menu or the panel button to use it like an app.
      </p>
    </div>
  );
}
