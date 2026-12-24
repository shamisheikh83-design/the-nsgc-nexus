import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  ConfirmDelete,
  FormDialog,
  Listing,
  ModulePage,
  Tag,
  usePeople,
  type FormField,
} from "@/components/pms/kit";
import { fmtDate, todayPK } from "@/lib/dates";
import { Pencil, Plus } from "@/lib/icons";
import { deleteRow, upsertRow, usePms, useSave, type Row } from "@/lib/pms";
import { useLookups, useSession } from "@/lib/session";
import { canCreateTasks, isAdminTier } from "@/lib/types";

export const Route = createFileRoute("/reviews")({
  head: () => ({ meta: [{ title: "Management reviews — The NSGC Nexus" }] }),
  component: Reviews,
});
const FIELDS: FormField[] = [
  { key: "title", label: "Title", required: true, wide: true },
  { key: "review_date", label: "Review date", type: "date", required: true },
  { key: "next_review_date", label: "Next review", type: "date" },
  { key: "project_id", label: "Project", type: "project" },
  { key: "reviewer_id", label: "Reviewer", type: "member" },
  {
    key: "status",
    label: "Status",
    type: "select",
    options: ["scheduled", "in_progress", "completed", "action_required"],
    required: true,
  },
  { key: "score", label: "Score (0-100)", type: "number", min: 0, max: 100, step: 1 },
  { key: "objectives", label: "Objectives", type: "textarea" },
  { key: "findings", label: "Findings", type: "textarea" },
  { key: "action_items", label: "Action items", type: "textarea" },
];

function Reviews() {
  const { scope } = useSession();
  const lk = useLookups();
  const people = usePeople();
  const { run, busy } = useSave();
  const [edit, setEdit] = useState<Row | "new" | null>(null);
  const allowed = canCreateTasks(scope);
  const q = usePms(["reviews"], (sb) =>
    sb.from("management_reviews").select("*").order("review_date", { ascending: false }).limit(500),
  );
  return (
    <ModulePage
      title="Management reviews"
      module="reviews"
      actions={
        allowed && (
          <Button variant="outline" onClick={() => setEdit("new")}>
            <Plus />
            New review
          </Button>
        )
      }
    >
      <Listing
        q={q}
        empty={allowed ? "No reviews yet." : "Management reviews are for managers and above."}
      >
        <ul className="grid gap-3 md:grid-cols-2">
          {(q.data ?? []).map((r) => (
            <li key={r.id} className="card-surface space-y-2.5 p-4">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <h2 className="section-title">{String(r.title)}</h2>
                  <p className="meta">
                    {[
                      fmtDate(r.review_date as string),
                      lk.allProjects.find((p) => p.id === r.project_id)?.name,
                      people.name(r.reviewer_id),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit ${r.title}`}
                  onClick={() => setEdit(r)}
                >
                  <Pencil />
                </Button>
                {isAdminTier(scope) && (
                  <ConfirmDelete
                    what={String(r.title)}
                    onConfirm={() =>
                      void run(deleteRow("management_reviews", r.id), "Review deleted")
                    }
                  />
                )}
              </div>
              <div className="flex items-center gap-2">
                <Tag value={String(r.status)} />
                {r.score !== null && (
                  <span className="tnum text-[13px] font-medium">{Number(r.score)}/100</span>
                )}
              </div>
              {(
                [
                  ["objectives", "Objectives"],
                  ["findings", "Findings"],
                  ["action_items", "Action items"],
                ] as const
              ).map(([k, l]) =>
                r[k] ? (
                  <div key={k}>
                    <p className="meta font-medium">{l}</p>
                    <p className="whitespace-pre-wrap text-[13.5px]">{String(r[k])}</p>
                  </div>
                ) : null,
              )}
              {!!r.next_review_date && (
                <p className="meta">Next review {fmtDate(r.next_review_date as string)}</p>
              )}
            </li>
          ))}
        </ul>
      </Listing>
      <FormDialog
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit === "new" ? "New review" : "Edit review"}
        fields={FIELDS}
        busy={busy}
        initial={
          edit && edit !== "new"
            ? edit
            : { status: "scheduled", review_date: todayPK(), reviewer_id: scope?.memberId }
        }
        onSave={(v) =>
          run(
            upsertRow("management_reviews", v, edit && edit !== "new" ? edit.id : undefined),
            "Review saved",
          )
        }
      />
    </ModulePage>
  );
}
