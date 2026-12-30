import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown, Plus, Trash2 } from "@/lib/icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { invalidateData } from "@/lib/hooks";
import { loadPrefs, rememberUse, useLookups, useSession } from "@/lib/session";
import { uid } from "@/lib/store";
import { todayPK } from "@/lib/dates";
import { useQueryClient } from "@tanstack/react-query";
import { defaultCompanyId } from "@/lib/types";
import { Combobox, DateField, Field, VoiceTag } from "./bits";
import { FloatingWindow } from "./FloatingWindow";
import type { NewTaskDefaults } from "./actions";

const schema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Task title is required")
      .max(200, "Keep the title under 200 characters"),
    details: z.string().trim().min(1, "Details / action is required"),
    category_id: z.string().min(1, "Choose a category"),
    company_id: z.string().min(1, "Choose a company"),
    project_id: z.string().optional(),
    assigned_to_id: z.string().min(1, "Choose who it is assigned to"),
    priority_id: z.string().min(1, "Choose a priority"),
    status_id: z.string().min(1, "Choose a status"),
    due_date: z.string().min(1, "Pick a due date"),
    latest_update: z.string().optional(),
    next_step: z.string().optional(),
    mjt_job_id: z.string().optional(),
    subtasks: z.array(
      z.object({
        title: z.string().trim().min(1, "Give the subtask an activity"),
        assigned_to_id: z.string().min(1, "Choose who it is assigned to"),
      }),
    ),
  })
  .refine((v) => !v.due_date || v.due_date >= todayPK(), {
    path: ["due_date"],
    message: "Due date can't be before today (the raised date)",
  });
type Values = z.infer<typeof schema>;

export function NewTaskPanel({
  open,
  onOpenChange,
  defaults,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  defaults: NewTaskDefaults;
}) {
  const lk = useLookups();
  const { scope, member, backend } = useSession();
  const qc = useQueryClient();
  const [more, setMore] = useState(true);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const idemKey = useRef(uid());
  /** the tag and the link back belong to the first task only, not to "add another" */
  const [first, setFirst] = useState(true);

  const initial = useMemo<Values>(() => {
    const project = lk.projects.find((p) => p.id === defaults.projectId);
    const prefs = loadPrefs(member?.id);
    const cat =
      defaults.categoryId ??
      (lk.categories.some((c) => c.id === prefs.lastCategory) ? prefs.lastCategory : "") ??
      "";
    return {
      title: defaults.title ?? "",
      details: defaults.details ?? "",
      category_id: cat ?? "",
      company_id: project?.company_id ?? defaults.companyId ?? defaultCompanyId(lk.companies),
      project_id: project?.id ?? "",
      subtasks: [],
      assigned_to_id: defaults.assignedToId ?? member?.id ?? "",
      priority_id: lk.priorities.find((p) => p.rank === 2)?.id ?? lk.priorities[0]?.id ?? "",
      status_id: lk.statuses.find((s) => s.system_key === "not_started")?.id ?? "",
      due_date: defaults.dueDate && defaults.dueDate >= todayPK() ? defaults.dueDate : "",
      latest_update: "",
      next_step: "",
      mjt_job_id: "",
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    open,
    defaults.categoryId,
    defaults.title,
    defaults.details,
    defaults.dueDate,
    defaults.assignedToId,
    defaults.projectId,
    defaults.companyId,
    member?.id,
  ]);

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: initial,
    mode: "onSubmit",
  });
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
    getValues,
    setFocus,
    setValue,
    watch,
  } = form;
  const subs = useFieldArray({ control, name: "subtasks" });
  const projectId = watch("project_id");
  const selectedProject = lk.projects.find((p) => p.id === projectId);
  useEffect(() => {
    if (open) {
      reset(initial);
      idemKey.current = uid();
      setFirst(true);
      lock.current = false;
      setTimeout(() => setFocus("title"), 80);
    }
  }, [open, initial, reset, setFocus]);

  const recent = loadPrefs(member?.id).recentAssignees;
  const people = useMemo(() => {
    const rank = (id: string) => {
      const i = recent.indexOf(id);
      return i < 0 ? 99 : i;
    };
    return [...lk.members]
      .sort((a, b) => rank(a.id) - rank(b.id) || a.full_name.localeCompare(b.full_name))
      .map((m) => ({ value: m.id, label: m.full_name, hint: m.short_code }));
  }, [lk.members, recent]);
  const openStatuses = lk.statuses.filter((s) => !s.is_closed);

  const save = (another: boolean) =>
    handleSubmit(async (v) => {
      if (!scope || lock.current) return;
      lock.current = true;
      setSaving(true);
      try {
        const t = await backend.createTask(
          scope,
          {
            title: v.title,
            details: v.details,
            category_id: v.category_id,
            company_id: v.company_id,
            project_id: v.project_id || null,
            subtasks: v.subtasks,
            assigned_to_id: v.assigned_to_id,
            priority_id: v.priority_id,
            status_id: v.status_id,
            due_date: v.due_date,
            latest_update: v.latest_update,
            next_step: v.next_step,
            mjt_job_id: v.mjt_job_id,
            source: first ? defaults.source : undefined,
          },
          { idempotencyKey: idemKey.current },
        );
        rememberUse(member?.id, { category: v.category_id, assignee: v.assigned_to_id });
        invalidateData(qc);
        toast.success(`${t.task_code} created`);
        if (first) defaults.onCreated?.(t.task_code);
        setFirst(false);
        if (another) {
          const keep = getValues();
          reset({
            ...initial,
            title: "",
            details: "",
            category_id: keep.category_id,
            company_id: keep.company_id,
            project_id: keep.project_id,
            assigned_to_id: keep.assigned_to_id,
            priority_id: keep.priority_id,
            status_id: keep.status_id,
          });
          idemKey.current = uid();
          setTimeout(() => setFocus("title"), 50);
        } else onOpenChange(false);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Could not save the task.");
      } finally {
        lock.current = false;
        setSaving(false);
      }
    })();

  return (
    <FloatingWindow
      open={open}
      onClose={() => onOpenChange(false)}
      title="New Task"
      description="Create a task. Drag the title bar to move this window anywhere in the app."
      storageKey="nx.window.newtask"
      width={480}
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          void save(false);
        }
      }}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-card px-5 py-3">
          <span className="text-xs text-muted-foreground max-sm:hidden">
            Ctrl/⌘ + Enter to save
          </span>
          <div className="flex gap-2 max-sm:w-full max-sm:flex-col-reverse">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="max-md:min-h-11"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => void save(true)}
              className="max-md:min-h-11"
            >
              Save &amp; add another
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={() => void save(false)}
              className="max-md:min-h-11"
            >
              {saving ? "Saving…" : "Save task"}
            </Button>
          </div>
        </div>
      }
    >
      <form
        id="new-task-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save(false);
        }}
        className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
      >
        {first && defaults.source === "voice" && <VoiceTag />}
        <Field label="Task Title" required error={errors.title?.message} htmlFor="nt-title">
          <Input
            id="nt-title"
            autoComplete="off"
            className="max-md:min-h-11"
            {...register("title")}
          />
        </Field>
        <Field
          label="Details / Action"
          required
          error={errors.details?.message}
          htmlFor="nt-details"
        >
          <Textarea id="nt-details" rows={3} {...register("details")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category" required error={errors.category_id?.message}>
            <Controller
              control={control}
              name="category_id"
              render={({ field }) => (
                <Combobox
                  ariaLabel="Category"
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Select category"
                  options={lk.categories.map((c) => ({ value: c.id, label: c.name }))}
                />
              )}
            />
          </Field>
          <Field label="Company" required error={errors.company_id?.message}>
            <Controller
              control={control}
              name="company_id"
              render={({ field }) => (
                <Combobox
                  ariaLabel="Company"
                  value={field.value}
                  onChange={field.onChange}
                  disabled={!!selectedProject}
                  options={lk.companies.map((c) => ({ value: c.id, label: c.name }))}
                />
              )}
            />
            {selectedProject && <p className="meta mt-1">Set by the project</p>}
          </Field>
          <Field label="Project" error={errors.project_id?.message}>
            <Controller
              control={control}
              name="project_id"
              render={({ field }) => (
                <Combobox
                  ariaLabel="Project"
                  allowClear
                  placeholder="No project"
                  searchPlaceholder="Search projects…"
                  value={field.value}
                  onChange={(v) => {
                    field.onChange(v);
                    // choosing a project selects the company it belongs to
                    const pj = lk.projects.find((p) => p.id === v);
                    if (pj) setValue("company_id", pj.company_id, { shouldValidate: true });
                  }}
                  options={lk.projects.map((p) => ({
                    value: p.id,
                    label: p.name,
                    hint: lk.companies.find((c) => c.id === p.company_id)?.name,
                  }))}
                />
              )}
            />
          </Field>
          <Field label="Assigned To" required error={errors.assigned_to_id?.message}>
            <Controller
              control={control}
              name="assigned_to_id"
              render={({ field }) => (
                <Combobox
                  ariaLabel="Assigned To"
                  value={field.value}
                  onChange={field.onChange}
                  options={people}
                />
              )}
            />
          </Field>
          <Field label="Priority" required error={errors.priority_id?.message}>
            <Controller
              control={control}
              name="priority_id"
              render={({ field }) => (
                <Combobox
                  ariaLabel="Priority"
                  value={field.value}
                  onChange={field.onChange}
                  options={lk.priorities.map((p) => ({
                    value: p.id,
                    label: p.name,
                    color: p.color,
                  }))}
                />
              )}
            />
          </Field>
          <Field label="Status" required error={errors.status_id?.message}>
            <Controller
              control={control}
              name="status_id"
              render={({ field }) => (
                <Combobox
                  ariaLabel="Status"
                  value={field.value}
                  onChange={field.onChange}
                  options={openStatuses.map((s) => ({
                    value: s.id,
                    label: s.name,
                    color: s.color,
                  }))}
                />
              )}
            />
          </Field>
          <Field label="Due Date" required error={errors.due_date?.message}>
            <Controller
              control={control}
              name="due_date"
              render={({ field }) => (
                <DateField
                  ariaLabel="Due Date"
                  chips
                  clearable={false}
                  min={todayPK()}
                  value={field.value}
                  onChange={(v) => field.onChange(v ?? "")}
                />
              )}
            />
          </Field>
        </div>
        <section aria-label="Subtasks" className="space-y-2.5 rounded-lg border p-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[13px] font-semibold">
              Subtasks{subs.fields.length ? ` (${subs.fields.length})` : ""}
            </h3>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                subs.append({ title: "", assigned_to_id: getValues("assigned_to_id") })
              }
              className="max-md:min-h-11"
            >
              <Plus />
              Add subtask
            </Button>
          </div>
          {subs.fields.length === 0 && (
            <p className="meta">Break the task into parts and give each one its own assignee.</p>
          )}
          {subs.fields.map((f, i) => (
            <div key={f.id} className="grid gap-2 sm:grid-cols-[1fr_11rem_auto] sm:items-start">
              <div>
                <Input
                  aria-label={`Subtask ${i + 1} activity`}
                  placeholder="Activity"
                  className="max-md:min-h-11"
                  {...register(`subtasks.${i}.title` as const)}
                />
                {errors.subtasks?.[i]?.title && (
                  <p role="alert" className="mt-1 text-[12px] text-st-red">
                    {errors.subtasks[i]!.title!.message}
                  </p>
                )}
              </div>
              <Controller
                control={control}
                name={`subtasks.${i}.assigned_to_id` as const}
                render={({ field }) => (
                  <Combobox
                    ariaLabel={`Subtask ${i + 1} assigned to`}
                    value={field.value}
                    onChange={field.onChange}
                    options={people}
                  />
                )}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove subtask ${i + 1}`}
                onClick={() => subs.remove(i)}
                className="size-9 max-md:size-11"
              >
                <Trash2 />
              </Button>
            </div>
          ))}
        </section>
        <div className="rounded-lg border">
          <button
            type="button"
            onClick={() => setMore((m) => !m)}
            aria-expanded={more}
            className="flex min-h-11 w-full items-center justify-between px-3 py-2.5 text-[13px] font-medium text-slate"
          >
            More details{" "}
            <ChevronDown className={`size-4 transition-transform ${more ? "rotate-180" : ""}`} />
          </button>
          {more && (
            <div className="space-y-4 border-t p-3">
              <Field label="Latest Update" htmlFor="nt-latest">
                <Textarea id="nt-latest" rows={2} {...register("latest_update")} />
              </Field>
              <Field label="Next Step" htmlFor="nt-next">
                <Input id="nt-next" {...register("next_step")} />
              </Field>
              <Field label="MJT Job ID" htmlFor="nt-mjt">
                <Input id="nt-mjt" {...register("mjt_job_id")} />
              </Field>
            </div>
          )}
        </div>
      </form>
    </FloatingWindow>
  );
}
