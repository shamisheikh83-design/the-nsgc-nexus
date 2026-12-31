import { AuditLog } from "./AuditLog";
import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useLookups, useSession } from "@/lib/session";
import { accessLabel, roleLabel, type AccessRole } from "@/lib/types";
import {
  APP_NAME,
  APP_VERSION,
  BUILD_NUMBER,
  BUILD_SHA,
  BUILD_TIME,
  RELEASES,
} from "@/lib/version";
import { Download, RotateCcw, ShieldCheck } from "@/lib/icons";
import { Avatar } from "./bits";
import { CollapsibleSection } from "./Section";

/* ---- Access Control ------------------------------------------------------------------------ */
const CAN: [AccessRole, string][] = [
  [
    "super_user",
    "Everything. The only one who gives access levels and logins, and switches companies, projects and pages off for a person.",
  ],
  ["admin", "Settings, import, delete, team members and the audit log. Changes every task."],
  ["manager", "Creates, assigns and changes every task, and evaluates people."],
  [
    "member",
    "Sees every task. Changes the tasks and subtasks assigned to them, and adds notes, files and time to them.",
  ],
  ["guest", "Read-only. Sees every task and cannot change, create or comment."],
];

export function AccessPanel() {
  const lk = useLookups();
  const people = [...lk.allMembers].sort((a, b) => a.full_name.localeCompare(b.full_name));
  return (
    <div className="space-y-4">
      <section className="card-surface space-y-3 p-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-slate" />
          <div>
            <h3 className="section-title">Access levels</h3>
            <p className="meta">
              Decide what each person can do in Nexus. The role (CEO, Director, Manager, ...) is
              only their job title and gives no rights.
            </p>
          </div>
        </div>
        <dl className="grid gap-2 sm:grid-cols-2">
          {CAN.map(([k, text]) => (
            <div key={k} className="rounded-lg bg-light-grey/70 p-3">
              <dt className="text-[13px] font-semibold">{accessLabel(k)}</dt>
              <dd className="meta mt-0.5">{text}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="card-surface overflow-hidden">
        <ul className="divide-y" aria-label="Team members and their access levels">
          {people.map((m) => (
            <li key={m.id} className="flex items-center gap-3 px-4 py-2.5">
              <Avatar name={m.full_name} size={32} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium">
                  {m.full_name}
                  {!m.is_active && <span className="meta ml-2">(inactive)</span>}
                </span>
                <span className="meta block truncate">
                  {roleLabel(m.role)}
                  {m.user_id ? "" : " · no login"}
                </span>
              </span>
              <span className="text-[13px] font-medium">{accessLabel(m.access)}</span>
              <Button variant="outline" size="sm" asChild className="max-md:min-h-11">
                <Link to="/settings" search={{ member: m.id }} aria-label={`Open ${m.full_name}`}>
                  Open
                </Link>
              </Button>
            </li>
          ))}
        </ul>
        <p className="meta border-t px-4 py-3">
          Access levels are changed in the person&apos;s form (Setup, Team Members), by a Super
          User.
        </p>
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
  const { mode, scope } = useSession();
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
      {scope?.role === "admin" && (
        <CollapsibleSection
          id="ver-audit"
          title="Audit Log"
          hint="Who changed what in the settings, and every import"
          defaultOpen={false}
        >
          <AuditLog />
        </CollapsibleSection>
      )}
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
