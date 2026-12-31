import { createFileRoute } from "@tanstack/react-router";
import { Download } from "@/lib/icons";
import { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Combobox, DateField, EmptyState, FilterGrid } from "@/components/app/bits";
import { PageBody, PageHeader } from "@/components/app/Page";
import { GroupTabs } from "@/components/pms/GroupTabs";
import { TimelineItem } from "@/components/app/Timeline";
import { dateInPK, fmtDate, fmtDateTime } from "@/lib/dates";
import { useFeed } from "@/lib/hooks";
import { useLookups } from "@/lib/session";

export const Route = createFileRoute("/activity")({
  head: () => ({ meta: [{ title: "Activity History — The NSGC Nexus" }] }),
  component: Activity,
});
const TYPES = [
  ["created", "Created"],
  ["field_changed", "Field changed"],
  ["status_changed", "Status changed"],
  ["closed", "Closed"],
  ["reopened", "Reopened"],
  ["progress_added", "Progress added"],
  ["deleted", "Deleted"],
  ["imported", "Imported"],
] as const;

function Activity() {
  const feed = useFeed();
  const lk = useLookups();
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [task, setTask] = useState("");
  const [who, setWho] = useState("");
  const [type, setType] = useState("");
  const [source, setSource] = useState("");
  const [shown, setShown] = useState(100);
  const rows = useMemo(
    () =>
      (feed.data ?? []).filter((e) => {
        const day = dateInPK(e.at);
        if (from && day < from) return false;
        if (to && day > to) return false;
        if (task && !`${e.task_code} ${e.task_title}`.toLowerCase().includes(task.toLowerCase()))
          return false;
        if (who && e.actor_id !== who) return false;
        if (type && e.event_type !== type) return false;
        if (source && e.source !== source) return false;
        return true;
      }),
    [feed.data, from, to, task, who, type, source],
  );
  const groups = useMemo(() => {
    const m = new Map<string, typeof rows>();
    for (const e of rows.slice(0, shown)) {
      const d = dateInPK(e.at);
      m.set(d, [...(m.get(d) ?? []), e]);
    }
    return [...m.entries()];
  }, [rows, shown]);
  const exportXlsx = () => {
    const ws = XLSX.utils.json_to_sheet(
      rows.map((e) => ({
        "Date & time": fmtDateTime(e.at),
        "Task ID": e.task_code,
        Task: e.task_title,
        Event: e.event_type.replace("_", " "),
        Field: e.field_name ?? "",
        From: e.old_value ?? "",
        To: e.new_value ?? "",
        Detail: e.note ?? e.description,
        By: e.actor_name,
        Source: e.source,
      })),
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Activity");
    XLSX.writeFile(wb, "nexus-activity-history.xlsx");
  };
  return (
    <>
      <PageHeader
        title="Team"
        actions={
          <Button variant="outline" onClick={exportXlsx} disabled={!rows.length}>
            <Download />
            Export Excel
          </Button>
        }
      />
      <PageBody>
        <GroupTabs />
        <FilterGrid cols={6} active={[from, to, task, who, type, source].filter(Boolean).length}>
          <div className="min-w-0">
            <DateField ariaLabel="From date" placeholder="From" value={from} onChange={setFrom} />
          </div>
          <div className="min-w-0">
            <DateField ariaLabel="To date" placeholder="To" value={to} onChange={setTo} />
          </div>
          <Input
            value={task}
            onChange={(e) => setTask(e.target.value)}
            placeholder="Task code or title"
            aria-label="Task"
            className="col-span-2 h-9 w-full md:col-span-1 max-md:min-h-11"
          />
          <div className="min-w-0">
            <Combobox
              ariaLabel="Person"
              allowClear
              placeholder="Anyone"
              value={who}
              onChange={setWho}
              options={lk.allMembers.map((m) => ({ value: m.id, label: m.full_name }))}
            />
          </div>
          <div className="min-w-0">
            <Combobox
              ariaLabel="Event type"
              allowClear
              placeholder="All events"
              value={type}
              onChange={setType}
              options={TYPES.map(([v, l]) => ({ value: v, label: l }))}
            />
          </div>
          <div className="min-w-0">
            <Combobox
              ariaLabel="Source"
              allowClear
              placeholder="App + Imported"
              value={source}
              onChange={setSource}
              options={[
                { value: "app", label: "App" },
                { value: "imported", label: "Imported" },
              ]}
            />
          </div>
        </FilterGrid>
        {feed.isLoading ? (
          <Skeleton className="h-64 w-full rounded-[10px]" />
        ) : !rows.length ? (
          <div className="card-surface">
            <EmptyState text="No activity matches." />
          </div>
        ) : (
          <div className="space-y-5">
            {groups.map(([day, items]) => (
              <section key={day}>
                <h2 className="section-title mb-2.5">{fmtDate(day)}</h2>
                <div className="card-surface p-4">
                  <ul className="relative before:absolute before:bottom-2 before:left-3 before:top-2 before:w-px before:bg-border">
                    {items.map((e) => (
                      <TimelineItem key={e.id} e={e} showTask />
                    ))}
                  </ul>
                </div>
              </section>
            ))}
            {rows.length > shown && (
              <div className="text-center">
                <Button variant="outline" onClick={() => setShown((n) => n + 100)}>
                  Show more ({rows.length - shown} left)
                </Button>
              </div>
            )}
          </div>
        )}
      </PageBody>
    </>
  );
}
