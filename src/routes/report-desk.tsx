import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { Segmented } from "@/components/app/bits";
import {
  ConfirmDelete,
  FormDialog,
  Listing,
  ModulePage,
  Table,
  Tag,
  usePeople,
  type FormField,
  type PersonOption,
} from "@/components/pms/kit";
import { fmtDate, fmtDateTime, todayPK } from "@/lib/dates";
import {
  ArrowRightLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  Pencil,
  Plus,
  RotateCcw,
  Send,
} from "@/lib/icons";
import { deleteRow, titleCase, usePms, useSave, type Row } from "@/lib/pms";
import {
  ACTION_LABEL,
  holderOf,
  isWaiting,
  reportRights,
  saveButtons,
  seenAt,
} from "@/lib/reports";
import { useLookups, useSession } from "@/lib/session";

export const Route = createFileRoute("/report-desk")({
  validateSearch: (s: Record<string, unknown>): { report?: string } => ({
    report: typeof s.report === "string" && s.report ? s.report : undefined,
  }),
  head: () => ({ meta: [{ title: "Generate Reports — The NSGC Nexus" }] }),
  component: ReportDesk,
});

type Step = "read" | "forward" | "reroute" | "revert" | "approve";
const STEPS: Record<
  Step,
  { title: string; button: string; done: string; to?: boolean; need?: boolean; text: string }
> = {
  read: {
    title: "Read: close the loop",
    button: "Read and close",
    done: "Report closed",
    text: "The writer is told that you have read it, and the report is closed.",
  },
  forward: {
    title: "Forward the report",
    button: "Forward",
    done: "Report forwarded",
    to: true,
    text: "The person you choose has the report from now on and acts on it.",
  },
  reroute: {
    title: "Reroute the report",
    button: "Reroute",
    done: "Report rerouted",
    to: true,
    text: "Use this when it came to the wrong person, or that person is away.",
  },
  revert: {
    title: "Send back to the writer",
    button: "Send back",
    done: "Sent back to the writer",
    need: true,
    text: "The writer changes it and sends it again.",
  },
  approve: {
    title: "Approve the report",
    button: "Approve",
    done: "Report approved",
    text: "The writer is told, and the report is closed as approved.",
  },
};

/** People a report can go to: no guests, and a note for those who can't sign in yet. */
function useReaders(without: (string | null | undefined)[]): PersonOption[] {
  const lk = useLookups();
  return lk.members
    .filter((m) => m.access !== "guest" && !without.includes(m.id))
    .sort((a, b) => a.full_name.localeCompare(b.full_name))
    .map((m) => ({
      value: m.id,
      label: m.full_name,
      hint: m.user_id ? m.short_code : "no login",
    }));
}

function ReportDesk() {
  const { scope } = useSession();
  const people = usePeople();
  const mobile = useIsMobile();
  const { report: openId } = Route.useSearch();
  const nav = Route.useNavigate();
  const setOpenId = (report?: string) => void nav({ search: { report }, replace: true });
  const me = scope?.memberId;
  const [tab, setTab] = useState<"all" | "with" | "info" | "mine">("all");
  const [edit, setEdit] = useState<Row | "new" | null>(null);
  const [step, setStep] = useState<{ r: Row; step: Step } | null>(null);
  const q = usePms(["work-reports"], (sb) =>
    sb
      .from("work_reports")
      .select("*")
      .order("report_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(500),
  );
  const rights = (r: Row) => reportRights(r, { id: me, role: scope?.role, access: scope?.access });
  const all = q.data ?? [];
  const withMe = (r: Row) => rights(r).act || (r.status === "reverted" && r.author_id === me);
  const rows = all.filter(
    (r) =>
      tab === "all" ||
      (tab === "mine" ? r.author_id === me : tab === "with" ? withMe(r) : rights(r).informed),
  );
  const open = all.find((r) => r.id === openId);
  const openForm = (r: Row) => {
    setOpenId();
    setEdit(r);
  };
  const actions = (r: Row) => {
    const can = rights(r);
    return can.act ? (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            aria-label={`Action for ${r.title}`}
            className="max-md:min-h-11"
          >
            Select
            <ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setStep({ r, step: "read" })}>
            <CheckCircle2 />
            Read (close the loop)
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setStep({ r, step: "forward" })}>
            <Send />
            Forwarded
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => openForm(r)}>
            <Pencil />
            Updated
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ) : can.edit ? (
      <Button
        variant="ghost"
        size="sm"
        className="max-md:min-h-11"
        aria-label={`Edit ${r.title}`}
        onClick={() => openForm(r)}
      >
        <Pencil />
        Edit
      </Button>
    ) : (
      <span className="meta">—</span>
    );
  };
  return (
    <ModulePage
      title="Reports"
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
      <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "all", label: "All" },
            { value: "with", label: `With me (${all.filter(withMe).length})` },
            { value: "info", label: "For my information" },
            { value: "mine", label: "Written by me" },
          ]}
        />
      </div>
      <Listing q={{ ...q, data: q.data && rows }} empty="No reports here.">
        {mobile ? (
          <ul className="space-y-2.5">
            {rows.map((r) => {
              const holder = holderOf(r);
              return (
                <li key={r.id} data-report-row={String(r.title)} className="card-surface p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      className="min-h-11 min-w-0 flex-1 text-left"
                      onClick={() => setOpenId(r.id)}
                    >
                      <span className="block font-medium text-st-blue">{String(r.title)}</span>
                      <span className="meta block">
                        {[titleCase(String(r.report_type)), r.period, people.name(r.author_id)]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </button>
                    <Tag value={String(r.status)} />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3 border-t pt-2 text-[13px]">
                    <span className="min-w-0">
                      {holder ? (
                        <>
                          With {people.name(holder)}
                          {!!r.held_since && (
                            <span className="meta block">
                              since {fmtDateTime(r.held_since as string)}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="meta">{fmtDate(r.report_date as string)}</span>
                      )}
                    </span>
                    {actions(r)}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <Table head={["Report", "Writer", "With", "Date", "Status", "Action"]}>
            {rows.map((r) => {
              const holder = holderOf(r);
              return (
                <tr key={r.id} data-report-row={String(r.title)}>
                  <td>
                    <button
                      type="button"
                      className="text-left font-medium text-st-blue hover:underline max-md:min-h-11"
                      onClick={() => setOpenId(r.id)}
                    >
                      {String(r.title)}
                    </button>
                    <span className="meta block">
                      {[titleCase(String(r.report_type)), r.period].filter(Boolean).join(" · ")}
                    </span>
                  </td>
                  <td>{people.name(r.author_id)}</td>
                  <td>
                    {holder ? people.name(holder) : "—"}
                    {!!r.held_since && (
                      <span className="meta block whitespace-nowrap">
                        since {fmtDateTime(r.held_since as string)}
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap">{fmtDate(r.report_date as string)}</td>
                  <td>
                    <Tag value={String(r.status)} />
                  </td>
                  <td>{actions(r)}</td>
                </tr>
              );
            })}
          </Table>
        )}
      </Listing>
      <ReportForm edit={edit} onClose={() => setEdit(null)} />
      <StepDialog what={step} onClose={() => setStep(null)} />
      <Sheet open={!!open} onOpenChange={(o) => !o && setOpenId()}>
        <SheetContent data-live className="w-full overflow-y-auto sm:max-w-xl">
          {open && (
            <Detail
              key={open.id}
              r={open}
              onEdit={() => openForm(open)}
              onStep={(s) => setStep({ r: open, step: s })}
              onGone={() => setOpenId()}
            />
          )}
        </SheetContent>
      </Sheet>
    </ModulePage>
  );
}

/** Write or change a report. The buttons depend on where the report is. */
function ReportForm({ edit, onClose }: { edit: Row | "new" | null; onClose: () => void }) {
  const { scope } = useSession();
  const people = usePeople();
  const { run, busy } = useSave();
  const r = edit && edit !== "new" ? edit : null;
  const writer = (r?.author_id as string | undefined) ?? scope?.memberId;
  const readers = useReaders([writer]);
  const sent = !!r && isWaiting(r);
  const fields: FormField[] = [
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
    { key: "summary", label: "Summary", type: "textarea" },
    { key: "key_findings", label: "Key findings", type: "textarea" },
    { key: "recommendations", label: "Recommendations", type: "textarea" },
    // a report on its way moves on only by forwarding
    ...(sent
      ? []
      : [
          {
            key: "reviewer_id",
            label: "Reviewer",
            type: "member" as const,
            wide: true,
            people: readers,
            help: "One person, who has to act on the report: read, forward or update it",
          },
        ]),
    {
      key: "informed_ids",
      label: "Informed to",
      type: "members",
      people: readers.filter((p) => !sent || p.value !== r?.reviewer_id),
      help: "People who should know about it. They can read it and add remarks",
    },
    ...(r && r.status !== "draft"
      ? [{ key: "note", label: "Remarks about this change", type: "textarea" as const }]
      : []),
  ];
  return (
    <FormDialog
      open={!!edit}
      onClose={onClose}
      title={r ? (sent ? "Update report" : "Edit report") : "New report"}
      description={
        sent
          ? `With ${people.name(r.reviewer_id)}. Update tells everyone concerned.`
          : "Save sends it to the reviewer and the informed people. Without them it is only saved."
      }
      fields={fields}
      busy={busy}
      buttons={saveButtons(r)}
      initial={r ?? { report_type: "weekly", report_date: todayPK(), informed_ids: [] }}
      onSave={({ note, ...v }, mode) =>
        run(
          (sb) =>
            sb.rpc("save_report", {
              p_id: r?.id ?? null,
              p_data: v,
              p_mode: mode,
              p_note: note ?? null,
              p_seen: r?.updated_at ?? null,
            }),
          mode === "draft"
            ? "Draft saved"
            : mode === "update"
              ? "Report updated"
              : v.reviewer_id
                ? `Report sent to ${people.name(v.reviewer_id)}`
                : "Report saved",
        )
      }
    />
  );
}

/** Read, forward and the other steps: asks for a person when needed, and for remarks. */
function StepDialog({
  what,
  onClose,
}: {
  what: { r: Row; step: Step } | null;
  onClose: () => void;
}) {
  const { run, busy } = useSave();
  const s = what ? STEPS[what.step] : STEPS.read;
  const readers = useReaders([
    what?.r.author_id as string | undefined,
    what?.r.reviewer_id as string | undefined,
  ]);
  return (
    <FormDialog
      open={!!what}
      onClose={onClose}
      title={s.title}
      description={`${what?.r.title ?? ""}. ${s.text}`}
      busy={busy}
      saveLabel={s.button}
      fields={[
        ...(s.to
          ? [
              {
                key: "to",
                label: "To whom",
                type: "member" as const,
                required: true,
                wide: true,
                people: readers,
              },
            ]
          : []),
        {
          key: "note",
          label: s.need ? "What needs to change" : "Remarks",
          type: "textarea",
          required: s.need,
        },
      ]}
      initial={{}}
      onSave={(v) =>
        run(
          (sb) =>
            sb.rpc("report_action", {
              p_id: what!.r.id,
              p_action: what!.step,
              p_to: v.to ?? null,
              p_note: v.note ?? null,
            }),
          s.done,
        )
      }
    />
  );
}

function Detail({
  r,
  onEdit,
  onStep,
  onGone,
}: {
  r: Row;
  onEdit: () => void;
  onStep: (s: Step) => void;
  onGone: () => void;
}) {
  const { scope } = useSession();
  const lk = useLookups();
  const people = usePeople();
  const { run, busy } = useSave();
  const [note, setNote] = useState("");
  const me = scope?.memberId ?? "";
  const can = reportRights(r, { id: me, role: scope?.role, access: scope?.access });
  const holder = holderOf(r);
  const informed = (r.informed_ids as string[] | null) ?? [];
  const h = usePms(["report-history", r.id], (sb) =>
    sb.from("work_report_history").select("*").eq("report_id", r.id).order("at"),
  );
  const history = h.data ?? [];
  const act = (p_action: string, done: string, p_note: string | null = null) =>
    run((sb) => sb.rpc("report_action", { p_id: r.id, p_action, p_to: null, p_note }), done);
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
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <Tag value={String(r.status)} />
        {holder && (
          <span>
            With <b className="font-medium">{people.name(holder)}</b>
            {!!r.held_since && (
              <span className="meta"> since {fmtDateTime(r.held_since as string)}</span>
            )}
          </span>
        )}
      </div>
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
      {informed.length > 0 && (
        <div>
          <p className="meta mb-1 font-medium">Informed</p>
          <ul className="flex flex-wrap gap-1.5 text-[12.5px]">
            {informed.map((m) => {
              const at = seenAt(history, m, r.updated_at);
              return (
                <li
                  key={m}
                  title={at ? `Seen ${fmtDateTime(at)}` : "Not marked as seen"}
                  className="flex items-center gap-1 rounded-md bg-light-grey px-2 py-0.5"
                >
                  {at && <Check className="size-3.5 text-st-green" />}
                  {people.name(m)}
                  {at && <span className="sr-only">has seen it</span>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {(can.act || can.edit || can.passOn || can.reopen) && (
        <div className="flex flex-wrap gap-2 rounded-lg border p-3 max-md:[&>button]:min-h-11">
          {can.act && (
            <>
              <Button onClick={() => onStep("read")}>
                <CheckCircle2 />
                Read (close the loop)
              </Button>
              <Button variant="outline" onClick={() => onStep("forward")}>
                <Send />
                Forward
              </Button>
            </>
          )}
          {can.edit && (
            <Button variant="outline" onClick={onEdit}>
              <Pencil />
              {isWaiting(r) ? "Update" : "Edit"}
            </Button>
          )}
          {can.act && (
            <>
              <Button variant="outline" onClick={() => onStep("approve")}>
                Approve
              </Button>
              <Button variant="outline" onClick={() => onStep("revert")}>
                Send back
              </Button>
            </>
          )}
          {(can.act || can.passOn) && (
            <Button variant="outline" onClick={() => onStep("reroute")}>
              <ArrowRightLeft />
              Reroute
            </Button>
          )}
          {can.reopen && (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => void act("reopen", "Report reopened")}
            >
              <RotateCcw />
              Reopen
            </Button>
          )}
        </div>
      )}
      {can.remark && (
        <div className="space-y-2">
          <Textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add remarks…"
            aria-label="Remarks"
          />
          <div className="flex flex-wrap gap-2 max-md:[&>button]:min-h-11">
            <Button
              size="sm"
              variant="outline"
              disabled={busy || !note.trim()}
              onClick={async () => {
                if (await act("remark", "Remarks added", note)) setNote("");
              }}
            >
              Add remarks
            </Button>
            {can.informed && h.data && !seenAt(history, me, r.updated_at) && (
              <Button size="sm" disabled={busy} onClick={() => void act("seen", "Marked as seen")}>
                <Check />
                Mark as seen
              </Button>
            )}
          </div>
        </div>
      )}
      <div>
        <p className="meta mb-1.5 font-medium">History</p>
        {history.length ? (
          <ul className="space-y-2 text-[13px]">
            {history.map((x) => (
              <li key={x.id}>
                <b>{ACTION_LABEL[String(x.action)] ?? titleCase(String(x.action))}</b> by{" "}
                {people.name(x.actor_id)}
                {x.to_id &&
                ["submitted", "forwarded", "rerouted", "reopened"].includes(String(x.action))
                  ? ` → ${people.name(x.to_id)}`
                  : ""}{" "}
                <span className="meta">{fmtDateTime(x.at as string)}</span>
                {!!x.note && <p className="whitespace-pre-wrap text-slate">{String(x.note)}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="meta">Not sent yet.</p>
        )}
      </div>
      {((r.author_id === me && r.status === "draft") || scope?.access === "super_user") && (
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
