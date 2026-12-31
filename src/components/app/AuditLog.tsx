import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Combobox, DateField, EmptyState, FilterGrid } from "@/components/app/bits";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { auditActionLabel, auditActions, auditChange, auditEntity, filterAudit } from "@/lib/audit";
import { fmtDateTime } from "@/lib/dates";
import { useLookups, useSession } from "@/lib/session";

/** Every settings change and import. Dates are asked from the database; user and action filter what came back. */
export function AuditLog() {
  const { scope, backend } = useSession();
  const lk = useLookups();
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [who, setWho] = useState("");
  const [action, setAction] = useState("");
  const q = useQuery({
    queryKey: ["data", "audit", from, to],
    queryFn: () => backend.audit(scope!, { from, to }),
  });
  const all = useMemo(() => q.data ?? [], [q.data]);
  const rows = useMemo(() => filterAudit(all, { who, action }), [all, who, action]);
  const filtered = !!(from || to || who || action);
  const clear = () => {
    setFrom(null);
    setTo(null);
    setWho("");
    setAction("");
  };
  return (
    <div className="space-y-3">
      <FilterGrid cols={4} inline>
        <DateField ariaLabel="From date" placeholder="From" value={from} onChange={setFrom} />
        <DateField ariaLabel="To date" placeholder="To" value={to} onChange={setTo} />
        <Combobox
          ariaLabel="User"
          allowClear
          placeholder="All users"
          value={who}
          onChange={setWho}
          options={[
            ...lk.allMembers.map((m) => ({ value: m.id, label: m.full_name })),
            { value: "system", label: "System" },
          ]}
        />
        <Combobox
          ariaLabel="Action"
          allowClear
          placeholder="All actions"
          value={action}
          onChange={setAction}
          options={auditActions(all, action).map((a) => ({
            value: a,
            label: auditActionLabel(a),
          }))}
        />
      </FilterGrid>
      <div className="flex min-h-8 flex-wrap items-center gap-3">
        <p className="meta" role="status">
          {q.isLoading
            ? "Loading…"
            : `${rows.length} ${rows.length === 1 ? "entry" : "entries"}${
                all.length >= 1000 ? " in the latest 1,000. Choose dates to see older ones." : ""
              }`}
        </p>
        {filtered && (
          <Button variant="ghost" size="sm" className="max-md:min-h-11" onClick={clear}>
            Clear filters
          </Button>
        )}
      </div>
      {q.isLoading ? (
        <Skeleton className="h-40 w-full rounded-[10px]" />
      ) : q.error ? (
        <EmptyState text="Could not load the audit log. Check your connection and try again." />
      ) : !rows.length ? (
        <EmptyState
          text={filtered ? "Nothing matches these filters." : "No settings changes yet."}
        />
      ) : (
        <div className="max-h-[60vh] overflow-auto rounded-lg border">
          <table className="w-full min-w-[640px] border-collapse text-[13px]">
            <thead className="sticky top-0 bg-card">
              <tr className="border-b text-left text-[12px] text-slate">
                {["When", "Who", "Entity", "Action", "Change"].map((h) => (
                  <th key={h} className="px-3 py-2 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id} className="border-b align-top last:border-0">
                  <td className="whitespace-nowrap px-3 py-2">{fmtDateTime(a.occurred_at)}</td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {a.actor_id ? a.actor_name : "System"}
                  </td>
                  <td className="px-3 py-2">{auditEntity(a.entity)}</td>
                  <td className="whitespace-nowrap px-3 py-2">{auditActionLabel(a.action)}</td>
                  <td className="px-3 py-2 text-slate [overflow-wrap:anywhere]">
                    {auditChange(a)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
