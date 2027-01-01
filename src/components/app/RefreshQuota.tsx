import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Bar, FormDialog } from "@/components/pms/kit";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { todayPK } from "@/lib/dates";
import { invalidateData } from "@/lib/hooks";
import { Check, Pencil, RotateCcw } from "@/lib/icons";
import { usePms } from "@/lib/pms";
import {
  ALL_QUOTAS,
  GITHUB_QUOTAS,
  githubUse,
  limitOf,
  quotaLevel,
  quotaPercent,
  showAmount,
  SUPABASE_QUOTAS,
  usedFrom,
  type QuotaDef,
  type SupabaseUse,
} from "@/lib/quota";
import { REFRESH_TIMES, refreshLabel } from "@/lib/refresh";
import { useLookups, useSession } from "@/lib/session";
import { cn } from "@/lib/utils";

const COLOR = { ok: "#26966f", high: "#d99a35", full: "#d9534f" };
const WORD = { ok: "", high: "Above 70%", full: "Almost used up" };

/** Super Users only: how often every open screen refreshes, and how much of the free plans is used. */
export function RefreshQuota() {
  return (
    <div className="space-y-6">
      <RefreshTime />
      <QuotaMonitor />
    </div>
  );
}

function RefreshTime() {
  const { scope, backend } = useSession();
  const qc = useQueryClient();
  const lk = useLookups();
  const now = lk.settings.refresh_seconds ?? 30;
  const [busy, setBusy] = useState(false);
  const choose = async (seconds: number) => {
    if (seconds === now || busy) return;
    setBusy(true);
    try {
      await backend.saveSettings(scope!, { refresh_seconds: seconds });
      await invalidateData(qc);
      toast.success(
        seconds ? `Screens now refresh every ${refreshLabel(seconds)}` : "Automatic refresh is off",
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save.");
    }
    setBusy(false);
  };
  return (
    <section aria-label="Refresh time" className="space-y-3">
      <div>
        <h3 className="text-[14px] font-semibold">Refresh time for everyone</h3>
        <p className="meta">
          How often an open screen looks for changes made by others. It waits while someone is
          typing or has a form open, and stops when the app is not on screen.
        </p>
      </div>
      <div
        role="radiogroup"
        aria-label="Refresh time"
        className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5"
      >
        {REFRESH_TIMES.map((t) => {
          const on = t.seconds === now;
          return (
            <button
              key={t.seconds}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={busy}
              onClick={() => void choose(t.seconds)}
              className={cn(
                "flex min-h-11 flex-col items-start rounded-lg border p-3 text-left hover:bg-light-grey/60",
                on && "border-navy bg-soft-blue",
              )}
            >
              <span className="flex w-full items-center justify-between gap-2 text-[14px] font-medium">
                {t.label}
                {on && <Check className="size-4 shrink-0" />}
              </span>
              <span className="meta">{t.hint}</span>
            </button>
          );
        })}
      </div>
      <p className="meta">
        {now
          ? "Other open screens take over a new time at their next check."
          : "While it is off, other screens take over a new time when the app is opened or comes back to the front."}
      </p>
    </section>
  );
}

function QuotaMonitor() {
  const { scope, backend } = useSession();
  const qc = useQueryClient();
  const lk = useLookups();
  const [edit, setEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const sup = usePms<SupabaseUse>(["quota"], (sb) => sb.rpc("quota_info"));
  const git = useQuery({
    queryKey: ["github-use"],
    queryFn: () => githubUse(todayPK()),
    staleTime: 600_000,
  });
  const own = lk.settings.quota_limits ?? {};
  const used = usedFrom(sup.data, git.data);
  const loading = sup.isLoading || git.isLoading;
  return (
    <section aria-label="Quota monitor" className="space-y-4 border-t pt-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto min-w-0 flex-1 basis-64">
          <h3 className="text-[14px] font-semibold">Quota monitor</h3>
          <p className="meta">
            Use of the free plans. Monthly numbers start again on the 1st. Super Users get a
            notification at 70% and at 90%.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="max-md:min-h-11"
          onClick={() => {
            void sup.refetch();
            void git.refetch();
          }}
        >
          <RotateCcw />
          Check again
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="max-md:min-h-11"
          onClick={() => setEdit(true)}
        >
          <Pencil />
          Change limits
        </Button>
      </div>
      {loading ? (
        <Skeleton className="h-56 w-full rounded-[10px]" />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Group title="Supabase" defs={SUPABASE_QUOTAS} used={used} own={own} />
          <div className="space-y-2">
            <Group title="GitHub" defs={GITHUB_QUOTAS} used={used} own={own} />
            <p className="meta px-1">
              {git.data?.published != null &&
                `${git.data.published} ${git.data.published === 1 ? "version" : "versions"} published this month. `}
              Publishing costs no credits, because the code is public.
            </p>
          </div>
        </div>
      )}
      <FormDialog
        open={edit}
        onClose={() => setEdit(false)}
        title="Quota limits"
        description="Change these when your plan changes. An empty field uses the limit of the free plan."
        busy={busy}
        fields={ALL_QUOTAS.map((d) => ({
          key: d.key,
          label: d.unit === "bytes" ? `${d.label} (MB)` : d.label,
          type: "number" as const,
          min: 1,
          step: 1,
          help: `Free plan: ${showAmount(d.limit, d.unit)}`,
        }))}
        initial={Object.fromEntries(
          ALL_QUOTAS.filter((d) => own[d.key]).map((d) => [
            d.key,
            d.unit === "bytes" ? Math.round(own[d.key]! / 1024 ** 2) : own[d.key],
          ]),
        )}
        onSave={async (v) => {
          setBusy(true);
          try {
            await backend.saveSettings(scope!, {
              quota_limits: Object.fromEntries(
                ALL_QUOTAS.filter((d) => v[d.key]).map((d) => [
                  d.key,
                  Math.round(Number(v[d.key]) * (d.unit === "bytes" ? 1024 ** 2 : 1)),
                ]),
              ),
            });
            await invalidateData(qc);
            toast.success("Limits saved");
            return true;
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Could not save.");
            return false;
          } finally {
            setBusy(false);
          }
        }}
      />
    </section>
  );
}

function Group({
  title,
  defs,
  used,
  own,
}: {
  title: string;
  defs: QuotaDef[];
  used: Record<string, number | null>;
  own: Record<string, number>;
}) {
  return (
    <div className="rounded-lg border">
      <p className="border-b px-3.5 py-2 text-[13px] font-semibold">{title}</p>
      <ul className="divide-y">
        {defs.map((d) => {
          const limit = limitOf(d, own);
          const n = used[d.key];
          const known = n !== null && n !== undefined;
          const level = known ? quotaLevel(n, limit) : "ok";
          return (
            <li key={d.key} data-quota={d.key} className="space-y-1.5 px-3.5 py-2.5 text-[13px]">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-medium">{d.label}</span>
                {d.monthly && <span className="meta">this month</span>}
                <span className="ml-auto flex items-baseline gap-2 whitespace-nowrap">
                  <span className="tnum">
                    {known ? showAmount(n, d.unit) : "—"}{" "}
                    <span className="text-slate">of {showAmount(limit, d.unit)}</span>
                  </span>
                  {known && (
                    <span
                      className="tnum w-16 text-right font-medium"
                      style={{ color: level === "ok" ? undefined : COLOR[level] }}
                    >
                      {quotaPercent(n, limit)}
                    </span>
                  )}
                </span>
              </div>
              {known && <Bar value={Math.round((n / limit) * 100)} color={COLOR[level]} />}
              {(d.note || d.page || WORD[level]) && (
                <p className="meta">
                  {WORD[level] && (
                    <b className="font-medium" style={{ color: COLOR[level] }}>
                      {WORD[level]}.{" "}
                    </b>
                  )}
                  {d.note}
                  {d.page && (
                    <>
                      Nexus can&apos;t read this number.{" "}
                      <a
                        href={d.page}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-st-blue hover:underline"
                      >
                        See it in Supabase
                      </a>
                    </>
                  )}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
