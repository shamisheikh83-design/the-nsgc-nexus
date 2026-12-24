import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { Combobox, Segmented } from "@/components/app/bits";
import {
  ConfirmDelete,
  FormDialog,
  Listing,
  ModulePage,
  Table,
  Tag,
  usePeople,
  type FormField,
} from "@/components/pms/kit";
import { fmtDate, fmtDateTime, todayPK } from "@/lib/dates";
import { Pencil, Plus } from "@/lib/icons";
import { deleteRow, titleCase, upsertRow, usePms, useSave, type Row } from "@/lib/pms";
import { useLookups, useSession } from "@/lib/session";

export const Route = createFileRoute("/report-desk")({
  head: () => ({ meta: [{ title: "Written reports — The NSGC Nexus" }] }),
  component: ReportDesk,
});
const FIELDS: FormField[] = [
  { key: "title", label: "Title", required: true, wide: true },
  {
    key: "report_type",
    label: "Type",
    type: "select",
    options: ["weekly", "monthly", "quarterly", "project", "financial", "risk"],
    required: true,
  },
  { key: "period", label: "Period" },
  { key: "project_id", label: "Project", type: "project" },
  { key: "report_date", label: "Report date", type: "date", required: true },
  { key: "reviewer_id", label: "Reviewer", type: "member", wide: true },
  { key: "summary", label: "Summary", type: "textarea" },
  { key: "key_findings", label: "Key findings", type: "textarea" },
  { key: "recommendations", label: "Recommendations", type: "textarea" },
];
const WAITING = ["submitted", "forwarded", "rerouted"];

function ReportDesk() {
  const { scope } = useSession();
  const people = usePeople();
  const { run, busy } = useSave();
  const me = scope?.memberId;
  const [tab, setTab] = useState<"all" | "mine" | "review">("all");
  const [edit, setEdit] = useState<Row | "new" | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const q = usePms(["work-reports"], (sb) =>
    sb
      .from("work_reports")
      .select("*")
      .order("report_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(500),
  );
  const forMe = (r: Row) => r.reviewer_id === me && WAITING.includes(String(r.status));
  const rows = (q.data ?? []).filter(
    (r) => tab === "all" || (tab === "mine" ? r.author_id === me : forMe(r)),
  );
  const open = q.data?.find((r) => r.id === openId);
  return (
    <ModulePage
      title="Written reports"
      module="reports"
      actions={
        scope?.role !== "guest" && (
          <Button variant="outline" onClick={() => setEdit("new")}>
            <Plus />
            New report
          </Button>
        )
      }
    >
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "all", label: "All" },
          { value: "mine", label: "Written by me" },
          { value: "review", label: `To review (${(q.data ?? []).filter(forMe).length})` },
        ]}
      />
      <Listing q={{ ...q, data: q.data && rows }} empty="No reports here.">
        <Table head={["Report", "Type", "Author", "With", "Date", "Status"]}>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>
                <button
                  type="button"
                  className="text-left font-medium text-st-blue hover:underline max-md:min-h-11"
                  onClick={() => setOpenId(r.id)}
                >
                  {String(r.title)}
                </button>
              </td>
              <td>{titleCase(String(r.report_type))}</td>
              <td>{people.name(r.author_id)}</td>
              <td>{people.name(r.reviewer_id)}</td>
              <td className="whitespace-nowrap">{fmtDate(r.report_date as string)}</td>
              <td>
                <Tag value={String(r.status)} />
              </td>
            </tr>
          ))}
        </Table>
      </Listing>
      <FormDialog
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit === "new" ? "New report" : "Edit report"}
        fields={FIELDS}
        busy={busy}
        saveLabel="Save draft"
        initial={edit && edit !== "new" ? edit : { report_type: "weekly", report_date: todayPK() }}
        onSave={(v) =>
          run(
            upsertRow("work_reports", v, edit && edit !== "new" ? edit.id : undefined),
            "Report saved",
          )
        }
      />
      <Sheet open={!!open} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {open && (
            <Detail
              key={open.id}
              r={open}
              onEdit={() => {
                setOpenId(null);
                setEdit(open);
              }}
              onGone={() => setOpenId(null)}
            />
          )}
        </SheetContent>
      </Sheet>
    </ModulePage>
  );
}

function Detail({ r, onEdit, onGone }: { r: Row; onEdit: () => void; onGone: () => void }) {
  const { scope } = useSession();
  const lk = useLookups();
  const people = usePeople();
  const { run, busy } = useSave();
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");
  const me = scope?.memberId;
  const author = r.author_id === me && ["draft", "reverted"].includes(String(r.status));
  const reviewer =
    r.author_id !== me &&
    (r.reviewer_id === me || scope?.role === "admin") &&
    WAITING.includes(String(r.status));
  const h = usePms(["report-history", r.id], (sb) =>
    sb.from("work_report_history").select("*").eq("report_id", r.id).order("at"),
  );
  const act = async (p_action: string, done: string) => {
    if (
      await run(
        (sb) =>
          sb.rpc("report_action", { p_id: r.id, p_action, p_to: to || null, p_note: note || null }),
        done,
      )
    ) {
      setNote("");
      setTo("");
    }
  };
  return (
    <div className="space-y-5">
      <SheetHeader className="text-left">
        <SheetTitle>{String(r.title)}</SheetTitle>
        <SheetDescription>
          {[
            titleCase(String(r.report_type)),
            r.period,
            lk.allProjects.find((p) => p.id === r.project_id)?.name,
            people.name(r.author_id),
          ]
            .filter(Boolean)
            .join(" · ")}
        </SheetDescription>
      </SheetHeader>
      <Tag value={String(r.status)} />
      {(
        [
          ["summary", "Summary"],
          ["key_findings", "Key findings"],
          ["recommendations", "Recommendations"],
        ] as const
      ).map(([k, l]) => (
        <div key={k}>
          <p className="meta mb-1 font-medium">{l}</p>
          <p className="whitespace-pre-wrap text-[14px]">{String(r[k] ?? "—")}</p>
        </div>
      ))}
      {(author || reviewer) && (
        <div className="space-y-2.5 rounded-lg border p-3">
          <Combobox
            ariaLabel="Send to"
            allowClear
            placeholder={
              author ? `Reviewer: ${people.name(r.reviewer_id)}` : "Send to another person"
            }
            value={to}
            onChange={setTo}
            options={people.options.filter((o) => o.value !== r.author_id)}
          />
          <Textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note (needed to send it back)"
            aria-label="Note"
          />
          <div className="flex flex-wrap gap-2">
            {author ? (
              <>
                <Button disabled={busy} onClick={() => void act("submit", "Report submitted")}>
                  Submit
                </Button>
                <Button variant="outline" onClick={onEdit}>
                  <Pencil />
                  Edit
                </Button>
              </>
            ) : (
              <>
                <Button disabled={busy} onClick={() => void act("approve", "Report approved")}>
                  Approve
                </Button>
                <Button
                  variant="outline"
                  disabled={busy || !to}
                  onClick={() => void act("forward", "Report forwarded")}
                >
                  Forward
                </Button>
                <Button
                  variant="outline"
                  disabled={busy || !to}
                  onClick={() => void act("reroute", "Report rerouted")}
                >
                  Reroute
                </Button>
                <Button
                  variant="outline"
                  disabled={busy || !note.trim()}
                  onClick={() => void act("revert", "Sent back to the author")}
                >
                  Send back
                </Button>
              </>
            )}
          </div>
        </div>
      )}
      <div>
        <p className="meta mb-1.5 font-medium">History</p>
        {h.data?.length ? (
          <ul className="space-y-2 text-[13px]">
            {h.data.map((x) => (
              <li key={x.id}>
                <b>{titleCase(String(x.action))}</b> by {people.name(x.actor_id)}
                {x.to_id ? ` → ${people.name(x.to_id)}` : ""}{" "}
                <span className="meta">{fmtDateTime(x.at as string)}</span>
                {!!x.note && <p className="whitespace-pre-wrap text-slate">{String(x.note)}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="meta">Not submitted yet.</p>
        )}
      </div>
      {((author && r.status === "draft") || scope?.access === "super_user") && (
        <ConfirmDelete
          what="this report"
          onConfirm={async () => {
            if (await run(deleteRow("work_reports", r.id), "Report deleted")) onGone();
          }}
        />
      )}
    </div>
  );
}
