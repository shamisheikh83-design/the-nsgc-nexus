import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
} from "@/components/pms/kit";
import { endOfMonth, fmtDate, startOfMonth, todayPK } from "@/lib/dates";
import { Pencil, Plus } from "@/lib/icons";
import { deleteRow, one, upsertRow, usePms, useSave, type Row } from "@/lib/pms";
import { useLookups, useSession } from "@/lib/session";
import { canCreateTasks, isAdminTier } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/evaluations")({
  head: () => ({ meta: [{ title: "Evaluations — The NSGC Nexus" }] }),
  component: Evaluations,
});
const CYCLES = ["Weekly", "Fortnightly", "Monthly", "Quarterly", "Half-Yearly", "Yearly", "Custom"];

function Evaluations() {
  const { scope } = useSession();
  const lk = useLookups();
  const people = usePeople();
  const { run, busy } = useSave();
  const [tab, setTab] = useState<"list" | "templates">("list");
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const admin = isAdminTier(scope);
  const me = scope?.memberId;
  const q = usePms(["evaluations"], (sb) =>
    sb.from("evaluations").select("*").order("period_end", { ascending: false }).limit(500),
  );
  const tpl = usePms(["templates"], (sb) =>
    sb.from("evaluation_templates").select("*").order("sort_order").order("name"),
  );
  const mine = lk.members.filter((m) => {
    const x = m as unknown as { evaluator_id?: string | null };
    return (
      m.id !== me &&
      (admin || (canCreateTasks(scope) && (x.evaluator_id === me || m.responsible_to_id === me)))
    );
  });
  const open = q.data?.find((e) => e.id === openId) ?? null;
  const today = todayPK();
  return (
    <ModulePage
      title="Evaluations"
      module="evaluations"
      actions={
        tab === "list" &&
        mine.length > 0 && (
          <Button variant="outline" onClick={() => setCreating(true)}>
            <Plus />
            New evaluation
          </Button>
        )
      }
    >
      {admin && (
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "list", label: "Evaluations" },
            { value: "templates", label: "Templates" },
          ]}
        />
      )}
      {tab === "templates" ? (
        <Templates rows={tpl.data ?? []} />
      ) : (
        <Listing q={q} empty="No evaluations to show yet.">
          <Table head={["Person", "Evaluator", "Template", "Period", "Score", "Grade", "Status"]}>
            {(q.data ?? []).map((e) => (
              <tr key={e.id}>
                <td>
                  <button
                    type="button"
                    className="font-medium text-st-blue hover:underline max-md:min-h-11"
                    onClick={() => setOpenId(e.id)}
                  >
                    {people.name(e.employee_id)}
                  </button>
                </td>
                <td>{people.name(e.evaluator_id)}</td>
                <td>{String(e.template_name)}</td>
                <td className="whitespace-nowrap">
                  {fmtDate(e.period_start as string)} – {fmtDate(e.period_end as string)}
                </td>
                <td className="tnum">{Number(e.final_score)}</td>
                <td>{String(e.grade ?? "—")}</td>
                <td>
                  <Tag value={String(e.status)} />
                </td>
              </tr>
            ))}
          </Table>
        </Listing>
      )}
      <FormDialog
        open={creating}
        onClose={() => setCreating(false)}
        title="New evaluation"
        busy={busy}
        saveLabel="Start"
        fields={[
          {
            key: "employee",
            label: "Person",
            type: "select",
            required: true,
            options: mine.map((m) => ({ value: m.id, label: m.full_name })),
          },
          {
            key: "template",
            label: "Template",
            type: "select",
            required: true,
            options: (tpl.data ?? [])
              .filter((t) => t.is_active)
              .map((t) => ({ value: t.id, label: String(t.name) })),
          },
          { key: "cycle", label: "Interval", type: "select", required: true, options: CYCLES },
          {
            key: "auto",
            label: "Weight of the task score (%)",
            type: "number",
            min: 0,
            max: 100,
            step: 1,
            required: true,
          },
          { key: "from", label: "Period start", type: "date", required: true },
          { key: "to", label: "Period end", type: "date", required: true },
        ]}
        initial={{ cycle: "Monthly", auto: 40, from: startOfMonth(today), to: endOfMonth(today) }}
        onSave={(v) =>
          run(
            (sb) =>
              sb.rpc("start_evaluation", {
                p_employee: v.employee,
                p_template: v.template,
                p_cycle: v.cycle,
                p_from: v.from,
                p_to: v.to,
                p_auto_weight: v.auto,
              }),
            "Evaluation started",
          )
        }
      />
      <Sheet open={!!open} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {open && <Detail key={open.id} e={open} onGone={() => setOpenId(null)} />}
        </SheetContent>
      </Sheet>
    </ModulePage>
  );
}

function Detail({ e, onGone }: { e: Row; onGone: () => void }) {
  const { scope } = useSession();
  const people = usePeople();
  const { run, busy } = useSave();
  // Saving while typing uses its own state, so it never disables the button being clicked.
  const { run: autosave } = useSave();
  const editable = e.status === "draft" && e.evaluator_id === scope?.memberId;
  const q = usePms(["ratings", e.id], (sb) =>
    sb.from("evaluation_ratings").select("*").eq("evaluation_id", e.id).order("sort_order"),
  );
  const [comment, setComment] = useState("");
  const [text, setText] = useState({ strengths: "", improvement_areas: "", action_plan: "" });
  useEffect(() => {
    setText({
      strengths: String(e.strengths ?? ""),
      improvement_areas: String(e.improvement_areas ?? ""),
      action_plan: String(e.action_plan ?? ""),
    });
    // load once per evaluation; later refreshes must not overwrite typing
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e.id]);
  const saveText = () =>
    autosave((sb) => one(sb.from("evaluations").update(text).eq("id", e.id).select("id")));
  const rate = (id: string, patch: Record<string, unknown>) =>
    autosave((sb) => one(sb.from("evaluation_ratings").update(patch).eq("id", id).select("id")));
  return (
    <div className="space-y-5">
      <SheetHeader className="text-left">
        <SheetTitle>{people.name(e.employee_id)}</SheetTitle>
        <SheetDescription>
          {String(e.template_name)} · {fmtDate(e.period_start as string)} –{" "}
          {fmtDate(e.period_end as string)}
        </SheetDescription>
      </SheetHeader>
      <div className="grid grid-cols-4 gap-2 text-center">
        {[
          ["Ratings", e.manual_score],
          ["Tasks", e.auto_score ?? "—"],
          ["Final", e.final_score],
          ["Grade", e.grade ?? "—"],
        ].map(([k, v]) => (
          <div key={String(k)} className="rounded-lg border p-2">
            <p className="meta">{String(k)}</p>
            <p className="tnum text-lg font-semibold">{String(v)}</p>
          </div>
        ))}
      </div>
      <p className="meta">
        Final = {100 - Number(e.auto_weight)}% ratings + {Number(e.auto_weight)}% tasks. Task score:
        closed on time 100, closed late 50, overdue 0. With no due tasks in the period, only the
        ratings count.
      </p>
      <ul className="space-y-3">
        {(q.data ?? []).map((r) => (
          <li key={r.id} className="space-y-2 rounded-lg border p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="min-w-0 flex-1">
                <b className="text-[13.5px]">{String(r.criterion)}</b>{" "}
                <span className="meta">{Number(r.weight)}%</span>
              </span>
              <span role="group" aria-label={`Rating for ${r.criterion}`} className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    disabled={!editable}
                    aria-pressed={r.rating === n}
                    aria-label={`${n} of 5`}
                    onClick={() => void rate(r.id, { rating: n })}
                    className={cn(
                      "size-8 rounded-md border text-[13px] max-md:size-11",
                      r.rating === n && "bg-primary text-primary-foreground",
                    )}
                  >
                    {n}
                  </button>
                ))}
              </span>
            </div>
            {!!r.how_measured && <p className="meta">{String(r.how_measured)}</p>}
            {editable ? (
              <Input
                defaultValue={String(r.comment ?? "")}
                placeholder="Comment"
                aria-label={`Comment for ${r.criterion}`}
                onBlur={(x) =>
                  x.target.value !== String(r.comment ?? "") &&
                  void rate(r.id, { comment: x.target.value || null })
                }
              />
            ) : (
              !!r.comment && <p className="text-[13px]">{String(r.comment)}</p>
            )}
          </li>
        ))}
      </ul>
      {(
        [
          ["strengths", "Strengths"],
          ["improvement_areas", "Areas to improve"],
          ["action_plan", "Action plan"],
        ] as const
      ).map(([k, l]) => (
        <div key={k} className="space-y-1.5">
          <label htmlFor={`ev-${k}`} className="text-[13px] font-medium text-slate">
            {l}
          </label>
          {editable ? (
            <Textarea
              id={`ev-${k}`}
              rows={3}
              value={text[k]}
              onChange={(x) => setText((t) => ({ ...t, [k]: x.target.value }))}
              onBlur={() => void saveText()}
            />
          ) : (
            <p id={`ev-${k}`} className="whitespace-pre-wrap text-[13.5px]">
              {String(e[k] ?? "—")}
            </p>
          )}
        </div>
      ))}
      {!!e.employee_comment && (
        <div>
          <p className="meta">Employee comment</p>
          <p className="whitespace-pre-wrap text-[13.5px]">{String(e.employee_comment)}</p>
        </div>
      )}
      {editable && (
        <div className="flex items-center gap-2">
          <Button
            disabled={busy}
            onClick={async () => {
              if (await saveText())
                await run(
                  (sb) => sb.rpc("submit_evaluation", { p_id: e.id }),
                  "Evaluation submitted",
                );
            }}
          >
            Submit to employee
          </Button>
          <ConfirmDelete
            what="this draft"
            onConfirm={async () => {
              if (await run(deleteRow("evaluations", e.id), "Draft deleted")) onGone();
            }}
          />
        </div>
      )}
      {e.status === "submitted" && e.employee_id === scope?.memberId && (
        <div className="space-y-2">
          <Textarea
            rows={2}
            value={comment}
            onChange={(x) => setComment(x.target.value)}
            placeholder="Your comment (optional)"
            aria-label="Your comment"
          />
          <Button
            disabled={busy}
            onClick={() =>
              void run(
                (sb) => sb.rpc("acknowledge_evaluation", { p_id: e.id, p_comment: comment }),
                "Acknowledged",
              )
            }
          >
            Acknowledge
          </Button>
        </div>
      )}
    </div>
  );
}

function Templates({ rows }: { rows: Row[] }) {
  const { run, busy } = useSave();
  const [t, setT] = useState<Row | "new" | null>(null);
  const [c, setC] = useState<{ template: string; row: Row | null } | null>(null);
  const crit = usePms(["criteria"], (sb) =>
    sb.from("template_criteria").select("*").order("sort_order"),
  );
  return (
    <div className="space-y-3">
      <Button variant="outline" onClick={() => setT("new")}>
        <Plus />
        New template
      </Button>
      {rows.map((r) => {
        const list = (crit.data ?? []).filter((x) => x.template_id === r.id);
        const sum = list.filter((x) => x.is_active).reduce((n, x) => n + Number(x.weight), 0);
        return (
          <section key={r.id} className="card-surface space-y-2.5 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="section-title flex-1">
                {String(r.name)} {!r.is_active && <span className="meta">(inactive)</span>}
              </h2>
              <span className={cn("meta tnum", sum !== 100 && "text-st-amber")}>
                Weights add up to {sum}%
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Edit ${r.name}`}
                onClick={() => setT(r)}
              >
                <Pencil />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setC({ template: r.id, row: null })}
              >
                <Plus />
                Criterion
              </Button>
            </div>
            <ul className="divide-y">
              {list.map((x) => (
                <li key={x.id} className="flex items-center gap-2 py-1.5 text-[13.5px]">
                  <span
                    className={cn(
                      "min-w-0 flex-1",
                      !x.is_active && "text-muted-foreground line-through",
                    )}
                  >
                    {String(x.name)} <span className="meta">{String(x.how_measured ?? "")}</span>
                  </span>
                  <span className="tnum">{Number(x.weight)}%</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    aria-label={`Edit ${x.name}`}
                    onClick={() => setC({ template: r.id, row: x })}
                  >
                    <Pencil />
                  </Button>
                  <ConfirmDelete
                    what={String(x.name)}
                    onConfirm={() => void run(deleteRow("template_criteria", x.id), "Deleted")}
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <FormDialog
        open={!!t}
        onClose={() => setT(null)}
        title="Template"
        busy={busy}
        fields={[
          { key: "name", label: "Name", required: true },
          {
            key: "company_type",
            label: "Company type",
            type: "select",
            options: ["Common", "Corporate", "E-Commerce"],
            required: true,
          },
          { key: "description", label: "Description", type: "textarea" },
          { key: "is_active", label: "Active", type: "bool" },
        ]}
        initial={t && t !== "new" ? t : { company_type: "Common", is_active: true }}
        onSave={(v) =>
          run(
            upsertRow(
              "evaluation_templates",
              t !== "new" && t ? { ...v, version: Number(t.version) + 1 } : v,
              t !== "new" ? t?.id : undefined,
            ),
            "Template saved",
          )
        }
      />
      <FormDialog
        open={!!c}
        onClose={() => setC(null)}
        title="Criterion"
        busy={busy}
        fields={[
          { key: "name", label: "Criterion", required: true },
          {
            key: "weight",
            label: "Weight (%)",
            type: "number",
            min: 0.01,
            max: 100,
            required: true,
          },
          { key: "how_measured", label: "How it is measured", wide: true },
          { key: "is_active", label: "Active", type: "bool" },
        ]}
        initial={c?.row ?? { is_active: true }}
        onSave={(v) =>
          run(
            upsertRow(
              "template_criteria",
              {
                ...v,
                template_id: c!.template,
                ...(c!.row ? {} : { sort_order: (crit.data ?? []).length + 1 }),
              },
              c!.row?.id,
            ),
            "Criterion saved",
          )
        }
      />
    </div>
  );
}
