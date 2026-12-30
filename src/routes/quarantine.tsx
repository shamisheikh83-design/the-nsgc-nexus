import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Listing, ModulePage, Table, usePeople } from "@/components/pms/kit";
import { fmtDateTime } from "@/lib/dates";
import { ArrowLeft, RotateCcw } from "@/lib/icons";
import { usePms, useSave } from "@/lib/pms";
import { useSession } from "@/lib/session";
import { isAdminTier } from "@/lib/types";

export const Route = createFileRoute("/quarantine")({
  head: () => ({ meta: [{ title: "Quarantine — The NSGC Nexus" }] }),
  component: Quarantine,
});
interface QRow {
  task_id: string;
  reason: string;
  quarantined_by: string;
  quarantined_at: string;
  tasks: { task_code: string; title: string } | null;
}

function Quarantine() {
  const { scope } = useSession();
  const people = usePeople();
  const { run, busy } = useSave();
  const q = usePms<QRow[]>(["quarantine"], (sb) =>
    sb
      .from("task_quarantine")
      .select("*, tasks(task_code,title)")
      .order("quarantined_at", { ascending: false }),
  );
  return (
    <ModulePage
      title="Quarantine"
      actions={
        <Button variant="outline" asChild>
          <Link to="/projects">
            <ArrowLeft />
            Projects
          </Link>
        </Button>
      }
    >
      <p className="meta">
        A quarantined task is frozen: nobody can change it until an admin restores it. Quarantine a
        task from its Planning section.
      </p>
      <Listing q={q} empty="Nothing is in quarantine.">
        <Table head={["Task", "Reason", "By", "Since", ""]}>
          {(q.data ?? []).map((r) => (
            <tr key={r.task_id}>
              <td>
                {r.tasks && (
                  <Link
                    to="/tasks/$code"
                    params={{ code: r.tasks.task_code }}
                    className="text-st-blue hover:underline"
                  >
                    {r.tasks.task_code} · {r.tasks.title}
                  </Link>
                )}
              </td>
              <td>{r.reason}</td>
              <td>{people.name(r.quarantined_by)}</td>
              <td className="whitespace-nowrap">{fmtDateTime(r.quarantined_at)}</td>
              <td className="text-right">
                {isAdminTier(scope) && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      void run(
                        (sb) => sb.rpc("restore_task", { p_task: r.task_id }),
                        "Task restored",
                      )
                    }
                  >
                    <RotateCcw />
                    Restore
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </Listing>
    </ModulePage>
  );
}
