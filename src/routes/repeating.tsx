import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ConfirmDelete, Listing, ModulePage, Table, usePeople } from "@/components/pms/kit";
import { RepeatForm } from "@/components/pms/Repeat";
import { fmtDate } from "@/lib/dates";
import { ArrowLeft, Pencil, Plus } from "@/lib/icons";
import { deleteRow, repeatText, upsertRow, usePms, useSave, type Row } from "@/lib/pms";
import { useSession } from "@/lib/session";
import { canCreateTasks } from "@/lib/types";

export const Route = createFileRoute("/repeating")({
  head: () => ({ meta: [{ title: "Repeating tasks — The NSGC Nexus" }] }),
  component: Repeating,
});

function Repeating() {
  const { scope } = useSession();
  const people = usePeople();
  const { run, busy } = useSave();
  const [edit, setEdit] = useState<Row | "new" | null>(null);
  const boss = canCreateTasks(scope);
  const q = usePms(["series"], (sb) =>
    sb.from("task_series").select("*").order("is_active", { ascending: false }).order("next_due"),
  );
  return (
    <ModulePage
      title="Repeating tasks"
      actions={
        <>
          <Button variant="outline" asChild>
            <Link to="/tasks">
              <ArrowLeft />
              All Tasks
            </Link>
          </Button>
          {boss && (
            <Button variant="outline" onClick={() => setEdit("new")}>
              <Plus />
              Repeating task
            </Button>
          )}
        </>
      }
    >
      <p className="meta">
        A new task appears by itself for each due date. Changing or deleting a repeating task
        doesn&apos;t touch the tasks it has already made.
      </p>
      <Listing q={q} empty="No repeating tasks yet.">
        <Table head={["Task", "Repeats", "Assigned to", "Next due", ...(boss ? ["On", ""] : [])]}>
          {(q.data ?? []).map((s) => (
            <tr key={s.id}>
              <td>
                <span className="font-medium">{String(s.title)}</span>
                {!!s.last_error && (
                  <p role="alert" className="text-[12.5px] text-st-red">
                    Not created: {String(s.last_error)}
                  </p>
                )}
              </td>
              <td>{repeatText(s)}</td>
              <td>{people.name(s.assigned_to_id)}</td>
              <td className="whitespace-nowrap">
                {!s.is_active ? "Paused" : s.next_due ? fmtDate(s.next_due as string) : "Finished"}
              </td>
              {boss && (
                <>
                  <td>
                    <Switch
                      checked={!!s.is_active}
                      disabled={busy}
                      aria-label={`${s.title} is on`}
                      onCheckedChange={(on) =>
                        void run(
                          upsertRow("task_series", { is_active: on }, s.id),
                          on ? "Switched on" : "Paused",
                        )
                      }
                    />
                  </td>
                  <td className="whitespace-nowrap text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 max-md:size-11"
                      aria-label={`Edit ${s.title}`}
                      onClick={() => setEdit(s)}
                    >
                      <Pencil />
                    </Button>
                    <ConfirmDelete
                      what={String(s.title)}
                      onConfirm={() =>
                        void run(deleteRow("task_series", s.id), "Repeating task deleted")
                      }
                    />
                  </td>
                </>
              )}
            </tr>
          ))}
        </Table>
      </Listing>
      <RepeatForm
        open={!!edit}
        onClose={() => setEdit(null)}
        initial={edit && edit !== "new" ? edit : {}}
      />
    </ModulePage>
  );
}
