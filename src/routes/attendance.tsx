import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, Combobox, DateField, Segmented } from "@/components/app/bits";
import { Listing, ModulePage, Table, Tag, usePeople } from "@/components/pms/kit";
import { endOfMonth, fmtDate, monthLabel, startOfMonth, todayPK } from "@/lib/dates";
import { exportReportsXlsx } from "@/lib/export";
import { CheckCircle2, Download } from "@/lib/icons";
import { titleCase, usePms, useSave } from "@/lib/pms";
import { useLookups, useSession } from "@/lib/session";
import { canCreateTasks, isAdminTier } from "@/lib/types";

export const Route = createFileRoute("/attendance")({
  head: () => ({ meta: [{ title: "Attendance — The NSGC Nexus" }] }),
  component: Attendance,
});
const STATUSES = ["present", "wfh", "half_day", "leave", "annual_leave", "sick", "off"] as const;
const label = (s: string) => (s === "wfh" ? "WFH" : titleCase(s));

function Attendance() {
  const { scope } = useSession();
  const lk = useLookups();
  const people = usePeople();
  const { run, busy } = useSave();
  const [view, setView] = useState<"day" | "month">("day");
  const [day, setDay] = useState(todayPK());
  const [group, setGroup] = useState("");
  const admin = isAdminTier(scope);
  const [from, to] = view === "day" ? [day, day] : [startOfMonth(day), endOfMonth(day)];
  const q = usePms<{ id: string; member_id: string; day: string; status: string }[]>(
    ["attendance", from, to],
    (sb) => sb.from("attendance").select("*").gte("day", from).lte("day", to).limit(5000),
  );
  const groups = usePms<{ id: string; name: string; member_ids: string[] }[]>(["groups"], (sb) =>
    sb.from("member_groups").select("*").order("name"),
  );
  const members = lk.members.filter(
    (m) =>
      (m as unknown as { attendance_enabled?: boolean }).attendance_enabled !== false &&
      (canCreateTasks(scope) || m.id === scope?.memberId) &&
      (!group || groups.data?.find((g) => g.id === group)?.member_ids.includes(m.id)),
  );
  const on = (id: string) => q.data?.find((a) => a.member_id === id && a.day === day)?.status;
  const mark = (ids: string[], status: string) =>
    run(
      (sb) =>
        sb.from("attendance").upsert(
          ids.map((member_id) => ({ member_id, day, status, marked_by: scope!.memberId })),
          { onConflict: "member_id,day" },
        ),
      "Attendance saved",
    );
  const count = (id: string, s: string) =>
    (q.data ?? []).filter((a) => a.member_id === id && a.status === s).length;
  const unmarked = members.filter((m) => !on(m.id)).map((m) => m.id);
  return (
    <ModulePage
      title="Attendance"
      module="attendance"
      actions={
        view === "month" ? (
          <Button
            variant="outline"
            onClick={() =>
              exportReportsXlsx(
                [
                  {
                    id: "att",
                    title: "Attendance",
                    head: ["Person", ...STATUSES.map(label)],
                    body: members.map((m) => [m.full_name, ...STATUSES.map((s) => count(m.id, s))]),
                  },
                ],
                [monthLabel(day)],
                `attendance-${day.slice(0, 7)}.xlsx`,
              )
            }
          >
            <Download />
            Excel
          </Button>
        ) : admin && unmarked.length > 0 ? (
          <Button variant="outline" disabled={busy} onClick={() => void mark(unmarked, "present")}>
            <CheckCircle2 />
            Mark the rest present
          </Button>
        ) : undefined
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: "day", label: "Day" },
            { value: "month", label: "Month" },
          ]}
        />
        <DateField
          ariaLabel="Date"
          className="w-44"
          value={day}
          onChange={(v) => v && setDay(v)}
          clearable={false}
        />
        {!!groups.data?.length && (
          <Combobox
            ariaLabel="Group"
            className="w-48"
            allowClear
            placeholder="Everyone"
            value={group}
            onChange={setGroup}
            options={groups.data.map((g) => ({ value: g.id, label: g.name }))}
          />
        )}
      </div>
      <Listing q={{ ...q, data: q.data && members }} empty="No one to show.">
        {view === "day" ? (
          <Table head={["Person", fmtDate(day)]}>
            {members.map((m) => (
              <tr key={m.id}>
                <td>
                  <span className="flex items-center gap-2.5">
                    <Avatar name={m.full_name} />
                    {people.name(m.id)}
                  </span>
                </td>
                <td className="w-56">
                  {admin ? (
                    <Combobox
                      ariaLabel={`Attendance for ${m.full_name}`}
                      placeholder="Not marked"
                      value={on(m.id) ?? ""}
                      onChange={(s) => void mark([m.id], s)}
                      options={STATUSES.map((s) => ({ value: s, label: label(s) }))}
                    />
                  ) : on(m.id) ? (
                    <Tag value={on(m.id)!} />
                  ) : (
                    <span className="text-muted-foreground">Not marked</span>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <Table head={[monthLabel(day), ...STATUSES.map(label)]}>
            {members.map((m) => (
              <tr key={m.id}>
                <td>{m.full_name}</td>
                {STATUSES.map((s) => (
                  <td key={s} className="tnum">
                    {count(m.id, s) || "–"}
                  </td>
                ))}
              </tr>
            ))}
          </Table>
        )}
      </Listing>
    </ModulePage>
  );
}
