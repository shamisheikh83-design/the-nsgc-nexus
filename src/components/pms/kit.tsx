import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Combobox, DateField, EmptyState, Field, Pill } from "@/components/app/bits";
import { PageBody, PageHeader } from "@/components/app/Page";
import { Trash2 } from "@/lib/icons";
import { titleCase, useHiddenModules, WEEKDAYS, type ModuleKey } from "@/lib/pms";
import { useLookups, useSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { GroupTabs } from "./GroupTabs";
import { PictureField } from "./Picture";

const TONES: Record<string, string> = {
  green: "#26966f",
  blue: "#4388d6",
  amber: "#d99a35",
  red: "#d9534f",
  grey: "#8792a2",
};
const STATUS_TONE: Record<string, keyof typeof TONES> = {
  active: "blue",
  in_progress: "blue",
  submitted: "blue",
  forwarded: "blue",
  rerouted: "blue",
  completed: "green",
  approved: "green",
  acknowledged: "green",
  present: "green",
  on_hold: "amber",
  reverted: "amber",
  half_day: "amber",
  leave: "amber",
  annual_leave: "amber",
  high: "amber",
  action_required: "red",
  critical: "red",
  sick: "red",
  wfh: "blue",
  medium: "blue",
};
export const Tag = ({ value }: { value: string }) => (
  <Pill color={TONES[STATUS_TONE[value] ?? "grey"]!}>
    {value === "wfh" ? "WFH" : titleCase(value)}
  </Pill>
);

/** Page frame for a PMS module: says so when there is no database, or when the module is hidden for this person. */
export function ModulePage({
  title,
  module,
  actions,
  children,
}: {
  title: string;
  module?: ModuleKey;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { mode } = useSession();
  const hidden = useHiddenModules();
  const blocked =
    mode !== "supabase"
      ? "This module needs the database. It isn't available in local mode."
      : module && hidden.has(module)
        ? "This module isn't switched on for you. Ask your Super User."
        : null;
  return (
    <>
      <PageHeader title={title} actions={blocked ? undefined : actions} />
      <PageBody>
        <GroupTabs />
        {blocked ? (
          <div className="card-surface">
            <EmptyState text={blocked} />
          </div>
        ) : (
          children
        )}
      </PageBody>
    </>
  );
}

/** Loading, error and empty states for a list. */
export function Listing({
  q,
  empty,
  children,
}: {
  q: { isLoading: boolean; error: unknown; data?: unknown };
  empty: string;
  children: ReactNode;
}) {
  if (q.isLoading) return <Skeleton className="h-40 w-full" />;
  if (q.error)
    return (
      <div className="card-surface">
        <EmptyState text={q.error instanceof Error ? q.error.message : "Could not load."} />
      </div>
    );
  if (!Array.isArray(q.data) || !q.data.length)
    return (
      <div className="card-surface">
        <EmptyState text={empty} />
      </div>
    );
  return <>{children}</>;
}

export function Bar({ value, color = "#4388d6" }: { value: number; color?: string }) {
  return (
    <div
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-2 w-full overflow-hidden rounded-full bg-light-grey"
    >
      <div
        className="h-full rounded-full"
        style={{ width: `${Math.min(100, Math.max(0, value))}%`, backgroundColor: color }}
      />
    </div>
  );
}

export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="card-surface overflow-x-auto">
      <table className={cn("w-full text-left text-[13.5px]", head.length > 3 && "min-w-[640px]")}>
        <thead>
          <tr className="border-b text-[12px] text-slate">
            {head.map((h, i) => (
              <th key={i} scope="col" className="px-3.5 py-2.5 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y [&_td]:px-3.5 [&_td]:py-2.5">{children}</tbody>
      </table>
    </div>
  );
}

export function ConfirmDelete({ what, onConfirm }: { what: string; onConfirm: () => void }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Delete ${what}`}
          className="size-8 max-md:size-11"
        >
          <Trash2 />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {what}?</AlertDialogTitle>
          <AlertDialogDescription>This can&apos;t be undone.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export const usePeople = () => {
  const lk = useLookups();
  return {
    options: lk.members
      .slice()
      .sort((a, b) => a.full_name.localeCompare(b.full_name))
      .map((m) => ({ value: m.id, label: m.full_name, hint: m.short_code })),
    name: (id: unknown) => lk.allMembers.find((m) => m.id === id)?.full_name ?? "—",
  };
};

/* ---- Form driven by a field list ------------------------------------------- */
export interface FormField {
  key: string;
  label: string;
  type?:
    | "text"
    | "textarea"
    | "number"
    | "date"
    | "select"
    | "member"
    | "members"
    | "project"
    | "company"
    | "bool"
    | "days"
    | "color"
    | "picture";
  options?: readonly (string | { value: string; label: string })[];
  required?: boolean;
  min?: number;
  max?: number;
  step?: number;
  wide?: boolean;
  /** show this field only for these values */
  when?: (v: Values) => boolean;
}
type Values = Record<string, unknown>;

export function MemberChecks({
  value,
  onChange,
}: {
  value: string[];
  onChange: (v: string[]) => void;
}) {
  const { options } = usePeople();
  return (
    <div className="grid max-h-44 grid-cols-1 gap-1 overflow-y-auto rounded-lg border p-2 sm:grid-cols-2">
      {options.map((o) => (
        <label
          key={o.value}
          className="flex min-h-8 items-center gap-2 text-[13px] max-md:min-h-11"
        >
          <Checkbox
            checked={value.includes(o.value)}
            onCheckedChange={(c) =>
              onChange(c ? [...value, o.value] : value.filter((x) => x !== o.value))
            }
          />
          {o.label}
        </label>
      ))}
    </div>
  );
}

function Control({
  f,
  value,
  set,
  all,
}: {
  f: FormField;
  value: unknown;
  set: (v: unknown) => void;
  all: Values;
}) {
  const lk = useLookups();
  const people = usePeople();
  const id = `f-${f.key}`;
  const s = value === null || value === undefined ? "" : String(value);
  const pick = (options: { value: string; label: string; hint?: string }[]) => (
    <Combobox
      id={id}
      ariaLabel={f.label}
      allowClear={!f.required}
      value={s}
      onChange={(v) => set(v || null)}
      options={options}
    />
  );
  switch (f.type) {
    case "textarea":
      return <Textarea id={id} rows={3} value={s} onChange={(e) => set(e.target.value)} />;
    case "date":
      return (
        <DateField
          id={id}
          ariaLabel={f.label}
          value={s || null}
          onChange={set}
          clearable={!f.required}
        />
      );
    case "select":
      return pick(
        (f.options ?? []).map((o) =>
          typeof o === "string" ? { value: o, label: titleCase(o) } : o,
        ),
      );
    case "member":
      return pick(people.options);
    case "project":
      return pick(lk.projects.map((p) => ({ value: p.id, label: p.name })));
    case "company":
      return pick(lk.companies.map((c) => ({ value: c.id, label: c.name })));
    case "members":
      return <MemberChecks value={(value as string[] | undefined) ?? []} onChange={set} />;
    case "days": {
      const on = (value as number[] | undefined) ?? [];
      return (
        <div role="group" aria-label={f.label} className="flex flex-wrap gap-1.5">
          {WEEKDAYS.map((d, i) => {
            const day = i + 1;
            const has = on.includes(day);
            return (
              <Button
                key={d}
                type="button"
                size="sm"
                variant={has ? "default" : "outline"}
                aria-pressed={has}
                className="max-md:min-h-11"
                onClick={() => set(has ? on.filter((x) => x !== day) : [...on, day])}
              >
                {d}
              </Button>
            );
          })}
        </div>
      );
    }
    case "picture":
      return (
        <PictureField id={id} label={f.label} value={value} color={all.color} onChange={set} />
      );
    case "bool":
      return <Switch id={id} checked={!!value} onCheckedChange={set} aria-label={f.label} />;
    default:
      return (
        <Input
          id={id}
          type={f.type === "number" ? "number" : f.type === "color" ? "color" : "text"}
          min={f.min}
          max={f.max}
          step={f.step ?? (f.type === "number" ? "any" : undefined)}
          value={s}
          onChange={(e) => set(e.target.value)}
          className="max-md:min-h-11"
        />
      );
  }
}

export function FormDialog({
  open,
  onClose,
  title,
  fields,
  initial,
  onSave,
  busy,
  saveLabel = "Save",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  fields: FormField[];
  initial: Values;
  /** return true to close */
  onSave: (v: Values) => Promise<boolean>;
  busy?: boolean;
  saveLabel?: string;
}) {
  const [v, setV] = useState<Values>(initial);
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (open) {
      setV(initial);
      setTried(false);
    }
    // the form starts over only when it opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const blank = (f: FormField) =>
    f.required &&
    (!f.when || f.when(v)) &&
    ((Array.isArray(v[f.key]) && !(v[f.key] as unknown[]).length) ||
      v[f.key] === null ||
      v[f.key] === undefined ||
      String(v[f.key]).trim() === "");
  const outside = (f: FormField) => {
    if (f.type !== "number" || v[f.key] === null || v[f.key] === undefined || v[f.key] === "")
      return false;
    const n = Number(v[f.key]);
    return (
      Number.isNaN(n) || (f.min !== undefined && n < f.min) || (f.max !== undefined && n > f.max)
    );
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (fields.some((f) => blank(f) || outside(f))) return;
    const out: Values = {};
    for (const f of fields) {
      const x = v[f.key];
      if (f.when && !f.when(v)) out[f.key] = null;
      else if (f.type === "members" || f.type === "days") out[f.key] = x ?? [];
      else if (f.type === "bool") out[f.key] = !!x;
      else if (x === undefined || x === null || String(x).trim() === "") out[f.key] = null;
      else out[f.key] = f.type === "number" ? Number(x) : typeof x === "string" ? x.trim() : x;
    }
    if (await onSave(out)) onClose();
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">{title}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-2">
            {fields
              .filter((f) => !f.when || f.when(v))
              .map((f) => (
                <Field
                  key={f.key}
                  label={f.label}
                  required={f.required}
                  htmlFor={`f-${f.key}`}
                  className={cn(
                    "min-w-0",
                    (f.wide ||
                      f.type === "textarea" ||
                      f.type === "picture" ||
                      f.type === "members" ||
                      f.type === "days") &&
                      "sm:col-span-2",
                  )}
                  error={
                    !tried
                      ? undefined
                      : blank(f)
                        ? `${f.label} is required`
                        : outside(f)
                          ? `Enter a number${f.min !== undefined ? ` from ${f.min}` : ""}${f.max !== undefined ? ` to ${f.max}` : ""}`
                          : undefined
                  }
                >
                  <Control
                    f={f}
                    all={v}
                    value={v[f.key]}
                    set={(x) => setV((o) => ({ ...o, [f.key]: x }))}
                  />
                </Field>
              ))}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : saveLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
