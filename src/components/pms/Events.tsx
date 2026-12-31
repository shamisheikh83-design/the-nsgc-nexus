import { useState } from "react";
import { Button } from "@/components/ui/button";
import { fmtDate } from "@/lib/dates";
import { Pencil, Plus } from "@/lib/icons";
import {
  deleteRow,
  titleCase,
  upsertRow,
  useHiddenModules,
  usePms,
  useSave,
  type Row,
} from "@/lib/pms";
import { useLookups, useSession } from "@/lib/session";
import { ConfirmDelete, FormDialog, usePeople, type FormField } from "./kit";

const COLOR: Record<string, string> = {
  meeting: "#4388d6",
  deadline: "#d9534f",
  milestone: "#26966f",
  review: "#344b68",
  training: "#d99a35",
  other: "#8792a2",
};
const FIELDS: FormField[] = [
  { key: "title", label: "Title", required: true, wide: true },
  { key: "event_date", label: "Date", type: "date", required: true },
  { key: "end_date", label: "Last day (if longer)", type: "date" },
  { key: "event_type", label: "Type", type: "select", options: Object.keys(COLOR), required: true },
  {
    key: "visibility",
    label: "Who can see it",
    type: "select",
    required: true,
    options: [
      { value: "global", label: "Everyone, guests too" },
      { value: "team", label: "The team" },
      { value: "selected", label: "Only the people invited" },
    ],
  },
  { key: "project_id", label: "Project", type: "project" },
  { key: "location", label: "Location" },
  { key: "description", label: "Description", type: "textarea" },
  { key: "attendee_ids", label: "Invite", type: "members" },
];

/** Meetings, milestones and other events in the visible calendar range, above the task grid. */
export function EventsPanel({ from, to, day }: { from: string; to: string; day: string }) {
  const { scope, mode } = useSession();
  const lk = useLookups();
  const people = usePeople();
  const hidden = useHiddenModules();
  const { run, busy } = useSave();
  const [edit, setEdit] = useState<Row | "new" | null>(null);
  const q = usePms(["events", from, to], (sb) =>
    sb
      .from("calendar_events")
      .select("*")
      .lte("event_date", to)
      .or(`end_date.gte.${from},and(end_date.is.null,event_date.gte.${from})`)
      .order("event_date"),
  );
  if (mode !== "supabase" || hidden.has("events")) return null;
  // an admin may read everyone's events; here only the ones that concern this person
  const me = scope?.memberId;
  const rows = (q.data ?? []).filter(
    (e) =>
      e.created_by === me ||
      e.visibility !== "selected" ||
      ((e.attendee_ids as string[] | null) ?? []).includes(String(me)),
  );
  return (
    <section aria-label="Events" className="card-surface p-3.5">
      <div className="flex items-center gap-2">
        <h3 className="flex-1 text-[13px] font-semibold text-navy">Events ({rows.length})</h3>
        {scope?.role !== "guest" && (
          <Button size="sm" variant="outline" onClick={() => setEdit("new")}>
            <Plus />
            Event
          </Button>
        )}
      </div>
      {rows.length > 0 && (
        <ul className="mt-2.5 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((e) => (
            <li
              key={e.id}
              className="flex items-start gap-1 rounded-lg border p-2.5"
              style={{ borderLeft: `3px solid ${COLOR[String(e.event_type)]}` }}
            >
              <div className="min-w-0 flex-1 text-[13px]">
                <p className="font-medium">{String(e.title)}</p>
                <p className="meta">
                  {[
                    fmtDate(e.event_date as string) +
                      (e.end_date ? ` – ${fmtDate(e.end_date as string)}` : ""),
                    titleCase(String(e.event_type)),
                    e.location,
                    lk.allProjects.find((p) => p.id === e.project_id)?.name,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {(e.attendee_ids as string[]).length > 0 && (
                  <p className="meta">{(e.attendee_ids as string[]).map(people.name).join(", ")}</p>
                )}
                {!!e.description && (
                  <p className="whitespace-pre-wrap text-slate">{String(e.description)}</p>
                )}
              </div>
              {scope?.role !== "guest" &&
                (e.created_by === scope?.memberId || scope?.role === "admin") && (
                  <>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 max-md:size-11"
                      aria-label={`Edit ${e.title}`}
                      onClick={() => setEdit(e)}
                    >
                      <Pencil />
                    </Button>
                    <ConfirmDelete
                      what={String(e.title)}
                      onConfirm={() =>
                        void run(deleteRow("calendar_events", e.id), "Event deleted")
                      }
                    />
                  </>
                )}
            </li>
          ))}
        </ul>
      )}
      <FormDialog
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit === "new" ? "New event" : "Edit event"}
        fields={FIELDS}
        busy={busy}
        initial={
          edit && edit !== "new"
            ? edit
            : { event_date: day, event_type: "meeting", visibility: "team" }
        }
        onSave={(v) =>
          run(
            upsertRow("calendar_events", v, edit && edit !== "new" ? edit.id : undefined),
            "Event saved",
          )
        }
      />
    </section>
  );
}
