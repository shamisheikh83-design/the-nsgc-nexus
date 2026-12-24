import { FormDialog, type FormField } from "./kit";
import { todayPK } from "@/lib/dates";
import { upsertRow, useSave } from "@/lib/pms";
import { useLookups } from "@/lib/session";

type Values = Record<string, unknown>;

/** Add or change a repeating task. `initial.id` present = change. */
export function RepeatForm({
  open,
  onClose,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  initial: Values;
}) {
  const lk = useLookups();
  const { run, busy } = useSave();
  const id = initial.id as string | undefined;
  const fields: FormField[] = [
    { key: "title", label: "Task title", required: true, wide: true },
    { key: "details", label: "Details / Action", type: "textarea", required: true },
    {
      key: "freq",
      label: "Repeats",
      type: "select",
      required: true,
      options: ["daily", "weekly", "monthly"],
    },
    {
      key: "every",
      label: "Every how many days, weeks or months",
      type: "number",
      min: 1,
      max: 12,
      step: 1,
      required: true,
    },
    { key: "days", label: "On", type: "days", required: true, when: (v) => v.freq === "weekly" },
    { key: "start_date", label: "First due date", type: "date", required: true },
    { key: "until_date", label: "Stop after", type: "date" },
    {
      key: "lead_days",
      label: "Create the task this many days early",
      type: "number",
      min: 0,
      max: 14,
      step: 1,
      required: true,
    },
    { key: "assigned_to_id", label: "Assigned to", type: "member", required: true },
    {
      key: "category_id",
      label: "Category",
      type: "select",
      required: true,
      options: lk.categories.map((c) => ({ value: c.id, label: c.name })),
    },
    {
      key: "priority_id",
      label: "Priority",
      type: "select",
      required: true,
      options: lk.priorities.map((p) => ({ value: p.id, label: p.name })),
    },
    { key: "project_id", label: "Project", type: "project" },
    {
      key: "company_id",
      label: "Company",
      type: "company",
      required: true,
      when: (v) => !v.project_id,
    },
  ];
  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title={id ? "Change repeating task" : "New repeating task"}
      busy={busy}
      fields={fields}
      initial={{
        freq: "weekly",
        every: 1,
        days: [],
        lead_days: 0,
        start_date: todayPK(),
        company_id: lk.companies.find((c) => c.is_default)?.id,
        ...initial,
      }}
      onSave={(v) => {
        const row = {
          ...v,
          days: v.freq === "weekly" ? v.days : [],
          company_id: v.company_id ?? lk.allProjects.find((p) => p.id === v.project_id)?.company_id,
        };
        return run(
          (sb) =>
            Promise.resolve(upsertRow("task_series", row, id)(sb)).then((r) =>
              r.error ? r : sb.rpc("run_task_series"),
            ),
          "Repeating task saved",
        );
      }}
    />
  );
}
