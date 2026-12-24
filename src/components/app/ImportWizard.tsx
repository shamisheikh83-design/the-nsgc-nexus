import { useQueryClient } from "@tanstack/react-query";
import { Download, FileSpreadsheet, Upload } from "@/lib/icons";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { fmtDate } from "@/lib/dates";
import { invalidateData } from "@/lib/hooks";
import {
  HISTORY_FIELDS,
  NEW,
  TASK_FIELDS,
  autoMapValue,
  autoMatch,
  buildPlan,
  distinctValues,
  guessSheets,
  listToXlsx,
  readWorkbook,
  type HistoryFieldKey,
  type LookupKind,
  type PlanInput,
  type TaskFieldKey,
  type Workbook,
} from "@/lib/importer";
import { useLookups, useSession } from "@/lib/session";
import type { DB } from "@/lib/store";
import type { ImportSummary } from "@/lib/types";
import { Combobox } from "./bits";
import { CollapsibleSection } from "./Section";

const KINDS: { kind: LookupKind; field: TaskFieldKey; label: string }[] = [
  { kind: "category", field: "category", label: "Category" },
  { kind: "company", field: "company", label: "Company" },
  { kind: "assignee", field: "assignee", label: "Assigned To" },
  { kind: "priority", field: "priority", label: "Priority" },
  { kind: "status", field: "status", label: "Status" },
];

function ImportInstructions() {
  const cols = TASK_FIELDS.map((f) => f.label).join(", ");
  return (
    <CollapsibleSection
      id="import-instructions"
      title="Import instructions"
      hint="Read this first: how to prepare the workbook and what happens to it"
    >
      <ol className="list-decimal space-y-2 pl-5 text-[13.5px] text-slate">
        <li>
          <b className="text-navy">Prepare the file.</b> Use an Excel workbook (.xlsx or .xlsm; .xls
          and .csv also work). Put the column names in the first row, one task per row. Macros are
          ignored.
        </li>
        <li>
          <b className="text-navy">Columns Nexus understands:</b> {cols}. Only Task is required.
          Other names such as Title, Owner or Deadline are matched automatically, and you can fix
          the match in the next step.
        </li>
        <li>
          <b className="text-navy">Update history.</b> A second sheet with Task ID, Update Date and
          Update columns is imported as the task's progress history.
        </li>
        <li>
          <b className="text-navy">Map the values.</b> Categories, companies, people, priorities and
          statuses in the file are matched to the ones in Setup. You can map each to an existing one
          or create it.
        </li>
        <li>
          <b className="text-navy">Preview before anything is saved.</b> The preview lists errors
          and warnings per row. Nothing is written until you confirm on the preview step.
        </li>
        <li>
          <b className="text-navy">Safe to repeat.</b> Existing Task IDs are never overwritten and
          re-uploading the same file adds nothing. Large files are sent in batches, so if a batch
          fails, upload the same file again to finish.
        </li>
        <li>
          <b className="text-navy">Who can import:</b> Admins and Super Users only. Each import is
          recorded in the Audit Log.
        </li>
      </ol>
    </CollapsibleSection>
  );
}

export function ImportWizard() {
  const { scope, backend } = useSession();
  const lk = useLookups();
  const [ctxDb, setCtxDb] = useState<DB | null>(null);
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [wb, setWb] = useState<Workbook | null>(null);
  const [step, setStep] = useState(1);
  const [taskSheet, setTaskSheet] = useState("");
  const [histSheet, setHistSheet] = useState("");
  const [map, setMap] = useState<Record<TaskFieldKey, string>>({} as never);
  const [hmap, setHmap] = useState<Record<HistoryFieldKey, string>>({} as never);
  const [values, setValues] = useState<PlanInput["values"]>({
    category: {},
    company: {},
    assignee: {},
    priority: {},
    status: {},
  });
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [busy, setBusy] = useState(false);

  const ts = wb?.sheets.find((s) => s.name === taskSheet);
  const hs = wb?.sheets.find((s) => s.name === histSheet);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try {
      const [w, dbCtx] = await Promise.all([readWorkbook(f), backend.importContext()]);
      setCtxDb(dbCtx);
      const g = guessSheets(w);
      setWb(w);
      setTaskSheet(g.task);
      setHistSheet(g.history);
      setSummary(null);
      const t = w.sheets.find((s) => s.name === g.task);
      const h = w.sheets.find((s) => s.name === g.history);
      setMap(autoMatch(t?.headers ?? [], TASK_FIELDS) as never);
      setHmap(autoMatch(h?.headers ?? [], HISTORY_FIELDS) as never);
      setStep(2);
    } catch (e) {
      toast.error(
        e instanceof Error ? `Couldn't read that file: ${e.message}` : "Couldn't read that file.",
      );
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };
  const pickTask = (n: string) => {
    setTaskSheet(n);
    const t = wb?.sheets.find((s) => s.name === n);
    setMap(autoMatch(t?.headers ?? [], TASK_FIELDS) as never);
  };
  const pickHist = (n: string) => {
    setHistSheet(n);
    const h = wb?.sheets.find((s) => s.name === n);
    setHmap(autoMatch(h?.headers ?? [], HISTORY_FIELDS) as never);
  };

  // distinct values per lookup, with automatic matches pre-filled
  const distinct = useMemo(
    () =>
      Object.fromEntries(
        KINDS.map((k) => [k.kind, map[k.field] && ts ? distinctValues(ts.rows, map[k.field]) : []]),
      ) as Record<LookupKind, string[]>,
    [ts, map],
  );
  const goValues = () => {
    const next = { ...values };
    for (const k of KINDS) {
      next[k.kind] = Object.fromEntries(
        distinct[k.kind].map((raw) => [
          raw,
          values[k.kind][raw] ?? autoMapValue(k.kind, raw, ctxDb ?? undefined),
        ]),
      );
    }
    setValues(next);
    setStep(3);
  };
  const plan = useMemo(
    () =>
      step >= 4 && ts && ctxDb
        ? buildPlan(
            {
              taskRows: ts.rows,
              historyRows: hs?.rows ?? [],
              map,
              hmap: hs ? hmap : ({ task_code: "", update_date: "", note: "" } as never),
              values,
              me: scope?.memberId,
            },
            ctxDb,
          )
        : null,
    [step, ts, hs, map, hmap, values, ctxDb],
  );

  const commit = async () => {
    if (!plan || !scope || !wb) return;
    setBusy(true);
    try {
      const s = await backend.importCommit(scope, plan, wb.fileName);
      invalidateData(qc);
      setSummary(s);
      setStep(5);
      toast.success(`Imported ${s.imported} task${s.imported === 1 ? "" : "s"}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Import failed — nothing was changed.");
    } finally {
      setBusy(false);
    }
  };
  const reset = () => {
    setWb(null);
    setStep(1);
    setSummary(null);
    setValues({ category: {}, company: {}, assignee: {}, priority: {}, status: {} });
  };
  const needTitle = !map.title;

  return (
    <div className="space-y-4">
      <ImportInstructions />
      <ol
        className="flex flex-wrap gap-2 text-[12px] font-medium text-slate"
        aria-label="Import steps"
      >
        {["Upload", "Map columns", "Map values", "Preview", "Summary"].map((l, i) => (
          <li
            key={l}
            className={`rounded-md px-2.5 py-1 ${step === i + 1 ? "bg-soft-blue text-navy" : "bg-light-grey"}`}
          >
            {i + 1}. {l}
          </li>
        ))}
      </ol>

      {step === 1 && (
        <div className="card-surface flex flex-col items-center gap-3 p-8 text-center">
          <FileSpreadsheet className="size-8 text-slate" strokeWidth={1.5} />
          <p className="text-[14px]">
            Upload the Excel workbook (.xlsx or .xlsm). Macros are ignored.
          </p>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xlsm,.xls,.csv"
            className="sr-only"
            id="import-file"
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
          <Button onClick={() => fileRef.current?.click()} disabled={busy}>
            <Upload />
            {busy ? "Reading…" : "Choose file"}
          </Button>
          {lk.settings.next_task_number > 1 && (
            <p className="meta">
              Existing Task IDs are never overwritten. Re-uploading the same file adds nothing.
            </p>
          )}
        </div>
      )}

      {step === 2 && wb && (
        <div className="space-y-4">
          <div className="card-surface grid gap-3 p-4 sm:grid-cols-2">
            <div>
              <p className="mb-1 text-[13px] font-medium text-slate">Task sheet</p>
              <Combobox
                ariaLabel="Task sheet"
                value={taskSheet}
                onChange={pickTask}
                options={wb.sheets.map((s) => ({
                  value: s.name,
                  label: s.name,
                  hint: `${s.rows.length} rows`,
                }))}
              />
            </div>
            <div>
              <p className="mb-1 text-[13px] font-medium text-slate">
                Update History sheet (optional)
              </p>
              <Combobox
                ariaLabel="History sheet"
                allowClear
                placeholder="None"
                value={histSheet}
                onChange={pickHist}
                options={wb.sheets
                  .filter((s) => s.name !== taskSheet)
                  .map((s) => ({ value: s.name, label: s.name, hint: `${s.rows.length} rows` }))}
              />
            </div>
          </div>
          <div className="card-surface p-4">
            <h3 className="section-title mb-3">Task columns</h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {TASK_FIELDS.map((f) => (
                <div key={f.key}>
                  <p className="mb-1 text-[13px] text-slate">
                    {f.label}
                    {f.key === "title" && <span className="ml-0.5 text-st-red">*</span>}
                  </p>
                  <Combobox
                    ariaLabel={`Column for ${f.label}`}
                    allowClear
                    placeholder="Not in file"
                    value={map[f.key]}
                    onChange={(v) => setMap((m) => ({ ...m, [f.key]: v }))}
                    options={(ts?.headers ?? []).map((h) => ({ value: h, label: h }))}
                  />
                </div>
              ))}
            </div>
          </div>
          {hs && (
            <div className="card-surface p-4">
              <h3 className="section-title mb-3">Update History columns</h3>
              <div className="grid gap-3 sm:grid-cols-3">
                {HISTORY_FIELDS.map((f) => (
                  <div key={f.key}>
                    <p className="mb-1 text-[13px] text-slate">{f.label}</p>
                    <Combobox
                      ariaLabel={`History column for ${f.label}`}
                      allowClear
                      placeholder="Not in file"
                      value={hmap[f.key]}
                      onChange={(v) => setHmap((m) => ({ ...m, [f.key]: v }))}
                      options={hs.headers.map((h) => ({ value: h, label: h }))}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
          {needTitle && (
            <p role="alert" className="text-[13px] text-st-red">
              Map the Task (title) column to continue.
            </p>
          )}
          <div className="flex justify-between">
            <Button variant="outline" onClick={reset}>
              Start over
            </Button>
            <Button
              disabled={needTitle || (!!hs && (!hmap.task_code || !hmap.note))}
              onClick={goValues}
            >
              Next: map values
            </Button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          {KINDS.map((k) => (
            <div key={k.kind} className="card-surface p-4">
              <h3 className="section-title mb-3">
                {k.label}{" "}
                <span className="meta font-normal">
                  ({distinct[k.kind].length} value{distinct[k.kind].length === 1 ? "" : "s"} in
                  file)
                </span>
              </h3>
              {!map[k.field] ? (
                <p className="text-[13px] text-muted-foreground">
                  Column not mapped — the default is used for every row.
                </p>
              ) : !distinct[k.kind].length ? (
                <p className="text-[13px] text-muted-foreground">No values found.</p>
              ) : (
                <div className="grid gap-2.5 md:grid-cols-2">
                  {distinct[k.kind].map((raw) => {
                    const opts =
                      k.kind === "category"
                        ? lk.allCategories
                        : k.kind === "company"
                          ? lk.allCompanies
                          : k.kind === "assignee"
                            ? lk.allMembers
                            : k.kind === "priority"
                              ? lk.allPriorities
                              : lk.allStatuses;
                    return (
                      <div key={raw} className="flex items-center gap-2">
                        <span className="w-1/2 truncate text-[13px] font-medium" title={raw}>
                          {raw}
                        </span>
                        <div className="flex-1">
                          <Combobox
                            ariaLabel={`Map ${raw}`}
                            placeholder="Use default"
                            allowClear
                            value={values[k.kind][raw]}
                            onChange={(v) =>
                              setValues((s) => ({ ...s, [k.kind]: { ...s[k.kind], [raw]: v } }))
                            }
                            options={[
                              ...opts.map((o) => ({
                                value: o.id,
                                label:
                                  (o as { name?: string; full_name?: string }).name ??
                                  (o as { full_name?: string }).full_name ??
                                  "",
                              })),
                              { value: NEW, label: `Create "${raw}"` },
                            ]}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep(2)}>
              Back
            </Button>
            <Button onClick={() => setStep(4)}>Next: validate &amp; preview</Button>
          </div>
        </div>
      )}

      {step === 4 && plan && (
        <div className="space-y-4">
          <p className="text-[13px] text-slate">
            This is a dry run. Nothing is written until you confirm.
          </p>
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-5">
            {[
              ["Rows read", plan.totalRows],
              ["Import cleanly", plan.ready.length],
              ["Need attention", plan.attention.length],
              ["Duplicates (skipped)", plan.duplicates.length],
              [
                "History rows",
                `${plan.history.length} (+${plan.unmatchedHistory.length} unmatched)`,
              ],
            ].map(([l, v]) => (
              <div key={l as string} className="card-surface px-3.5 py-3">
                <span className="block text-[20px] font-semibold tnum">{v}</span>
                <span className="meta">{l}</span>
              </div>
            ))}
          </div>
          {plan.attention.length > 0 && (
            <div className="card-surface p-4">
              <h3 className="section-title mb-2">
                Rows needing attention{" "}
                <span className="meta font-normal">— imported with the fix noted</span>
              </h3>
              <ul className="max-h-64 space-y-1.5 overflow-y-auto text-[13px]">
                {plan.attention.slice(0, 100).map((p) => (
                  <li key={p.rowNo}>
                    <b>Row {p.rowNo}</b> {p.code || "(no ID)"} · {p.task.title}
                    <span className="block text-slate">{p.issues.join("; ")}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {plan.duplicates.length > 0 && (
            <div className="card-surface p-4">
              <h3 className="section-title mb-2">Duplicates — skipped, never overwritten</h3>
              <ul className="max-h-48 space-y-1 overflow-y-auto text-[13px]">
                {plan.duplicates.slice(0, 100).map((p) => (
                  <li key={p.rowNo}>
                    <b>Row {p.rowNo}</b> {p.code} · {p.title}{" "}
                    <span className="text-slate">— {p.reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {plan.unmatchedHistory.length > 0 && (
            <p className="text-[13px] text-slate">
              {plan.unmatchedHistory.length} history row(s) reference a Task ID that isn't in the
              file or the database and will be listed in the summary.
            </p>
          )}
          {plan.ready.length > 0 && (
            <p className="meta">
              Example: {plan.ready[0]!.code} · {plan.ready[0]!.task.title} · raised{" "}
              {fmtDate(plan.ready[0]!.task.raised_date)}
            </p>
          )}
          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep(3)}>
              Back
            </Button>
            <Button
              onClick={() => void commit()}
              disabled={plan.ready.length + plan.attention.length === 0}
            >
              Import {plan.ready.length + plan.attention.length} task
              {plan.ready.length + plan.attention.length === 1 ? "" : "s"}
            </Button>
          </div>
        </div>
      )}

      {step === 5 && summary && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 lg:grid-cols-6">
            {[
              ["Total rows read", summary.totalRows],
              ["Imported", summary.imported],
              ["Duplicates skipped", summary.duplicatesSkipped],
              ["Needed attention", summary.needsAttention],
              ["History imported", summary.historyImported],
              ["History unmatched", summary.historyUnmatched],
            ].map(([l, v]) => (
              <div key={l as string} className="card-surface px-3.5 py-3">
                <span className="block text-[20px] font-semibold tnum">{v}</span>
                <span className="meta">{l}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {Object.entries(summary.lists).map(([name, rows]) => (
              <Button
                key={name}
                variant="outline"
                size="sm"
                disabled={!rows.length}
                onClick={() => listToXlsx(`import-${name}`, rows)}
              >
                <Download />
                {name} ({rows.length})
              </Button>
            ))}
          </div>
          <Button onClick={reset}>Import another file</Button>
        </div>
      )}
    </div>
  );
}
