import { useNavigate, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Lock,
  MessageSquarePlus,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  Send,
  Trash2,
  XCircle,
  ArrowRightLeft,
} from "@/lib/icons";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { fmtDate, fmtDateTime } from "@/lib/dates";
import { invalidateData, useTask, useTimeline } from "@/lib/hooks";
import { useTaskRights } from "@/lib/mine";
import { useLookups, useSession } from "@/lib/session";
import { canCreateTasks, type TaskView } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useActions } from "./actions";
import { VoiceTag, Combobox, DateField, Field, FlagBadge, PriorityBadge, StatusPill } from "./bits";
import { PriorityMenu, StatusMenu } from "./TaskTable";
import { SubtasksPanel } from "./Subtasks";
import { TaskFiles } from "@/components/pms/TaskFiles";
import {
  TaskNotices,
  TaskPlanning,
  TaskSpecialForms,
  useTaskSpecials,
} from "@/components/pms/TaskPlanning";
import { Timeline } from "./Timeline";

function InlineText({
  value,
  onSave,
  multiline,
  label,
  placeholder,
  className,
  readOnly,
}: {
  value: string;
  onSave: (v: string) => void;
  readOnly?: boolean;
  multiline?: boolean;
  label: string;
  placeholder?: string;
  className?: string;
}) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(value);
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  useEffect(() => setV(value), [value]);
  useEffect(() => {
    if (edit) ref.current?.focus();
  }, [edit]);
  const done = (save: boolean) => {
    setEdit(false);
    if (save && v.trim() !== value.trim()) onSave(v.trim());
    else setV(value);
  };
  if (readOnly)
    return (
      <p className={cn("whitespace-pre-wrap py-1", !value && "text-muted-foreground", className)}>
        {value || "—"}
      </p>
    );
  if (!edit)
    return (
      <button
        type="button"
        onClick={() => setEdit(true)}
        aria-label={`Edit ${label}`}
        className={cn(
          "group/edit -mx-1.5 flex w-[calc(100%+12px)] items-start gap-2 rounded-md px-1.5 py-1 text-left hover:bg-light-grey max-md:min-h-11",
          className,
        )}
      >
        <span
          className={cn("min-w-0 flex-1 whitespace-pre-wrap", !value && "text-muted-foreground")}
        >
          {value || placeholder || "Add…"}
        </span>
        <Pencil className="mt-1 size-3.5 shrink-0 text-muted-foreground opacity-50 group-hover/edit:opacity-100" />
      </button>
    );
  const common = {
    ref,
    value: v,
    "aria-label": label,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setV(e.target.value),
    onBlur: () => done(true),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        done(false);
      }
      if (e.key === "Enter" && (!multiline || e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        done(true);
      }
    },
  };
  return multiline ? (
    <Textarea {...(common as object)} rows={3} />
  ) : (
    <Input {...(common as object)} />
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="meta">{label}</dt>
      <dd className="mt-0.5 truncate text-[13px] font-medium text-navy">{children}</dd>
    </div>
  );
}

function EditDialog({
  task,
  open,
  onOpenChange,
}: {
  task: TaskView;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const lk = useLookups();
  const { scope, backend } = useSession();
  const qc = useQueryClient();
  const [f, setF] = useState({
    title: task.title,
    details: task.details,
    category_id: task.category_id,
    company_id: task.company_id,
    project_id: task.project_id ?? "",
    assigned_to_id: task.assigned_to_id,
    priority_id: task.priority_id,
    due_date: task.due_date ?? "",
    next_step: task.next_step ?? "",
    mjt_job_id: task.mjt_job_id ?? "",
  });
  const [allow, setAllow] = useState(false);
  useEffect(() => {
    if (open)
      setF({
        title: task.title,
        details: task.details,
        category_id: task.category_id,
        company_id: task.company_id,
        project_id: task.project_id ?? "",
        assigned_to_id: task.assigned_to_id,
        priority_id: task.priority_id,
        due_date: task.due_date ?? "",
        next_step: task.next_step ?? "",
        mjt_job_id: task.mjt_job_id ?? "",
      });
    setAllow(false);
  }, [open, task]);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const dueBad = !!f.due_date && f.due_date < task.raised_date;
  const submit = async () => {
    try {
      await backend.updateTask(
        scope!,
        task.id,
        { ...f, project_id: f.project_id || null, due_date: f.due_date || null },
        { allowDueBeforeRaised: allow },
      );
      invalidateData(qc);
      toast.success(`${task.task_code} saved`);
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save.");
    }
  };
  const canReassign = canCreateTasks(scope);
  const shifted = lk.allStatuses.find((s) => s.id === task.status_id)?.system_key === "shifted_mjt";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Edit {task.task_code}</DialogTitle>
          <DialogDescription>Changes are logged in the timeline.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="space-y-3.5"
        >
          <Field label="Task Title" required htmlFor="ed-title">
            <Input id="ed-title" value={f.title} onChange={(e) => set("title")(e.target.value)} />
          </Field>
          <Field label="Details / Action" required htmlFor="ed-details">
            <Textarea
              id="ed-details"
              rows={3}
              value={f.details}
              onChange={(e) => set("details")(e.target.value)}
            />
          </Field>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Category" required>
              <Combobox
                ariaLabel="Category"
                value={f.category_id}
                onChange={set("category_id")}
                options={lk.allCategories
                  .filter((c) => c.is_active || c.id === task.category_id)
                  .map((c) => ({ value: c.id, label: c.name }))}
              />
            </Field>
            <Field label="Company" required>
              <Combobox
                ariaLabel="Company"
                value={f.company_id}
                onChange={set("company_id")}
                disabled={!!f.project_id}
                options={lk.allCompanies
                  .filter((c) => c.is_active || c.id === task.company_id)
                  .map((c) => ({ value: c.id, label: c.name }))}
              />
            </Field>
            <Field label="Project">
              <Combobox
                ariaLabel="Project"
                allowClear
                placeholder="No project"
                value={f.project_id}
                onChange={(v) => {
                  setF((p) => {
                    const pj = lk.allProjects.find((x) => x.id === v);
                    return { ...p, project_id: v, company_id: pj ? pj.company_id : p.company_id };
                  });
                }}
                options={lk.allProjects
                  .filter((p) => p.is_active || p.id === task.project_id)
                  .map((p) => ({
                    value: p.id,
                    label: p.name,
                    hint: lk.allCompanies.find((c) => c.id === p.company_id)?.name,
                  }))}
              />
            </Field>
            {canReassign && (
              <Field label="Assigned To" required>
                <Combobox
                  ariaLabel="Assigned To"
                  value={f.assigned_to_id}
                  onChange={set("assigned_to_id")}
                  options={lk.allMembers
                    .filter((m) => m.is_active || m.id === task.assigned_to_id)
                    .map((m) => ({ value: m.id, label: m.full_name, hint: m.short_code }))}
                />
              </Field>
            )}
            <Field label="Priority" required>
              <Combobox
                ariaLabel="Priority"
                value={f.priority_id}
                onChange={set("priority_id")}
                options={lk.allPriorities.map((p) => ({
                  value: p.id,
                  label: p.name,
                  color: p.color,
                }))}
              />
            </Field>
            <Field
              label="Due Date"
              error={dueBad && !allow ? "Due date is before the raised date" : undefined}
            >
              <DateField
                ariaLabel="Due date"
                chips
                value={f.due_date}
                onChange={(v) => set("due_date")(v ?? "")}
              />
            </Field>
            {shifted && (
              <Field label="MJT Job ID" htmlFor="ed-mjt">
                <Input
                  id="ed-mjt"
                  value={f.mjt_job_id}
                  onChange={(e) => set("mjt_job_id")(e.target.value)}
                />
              </Field>
            )}
          </div>
          <Field label="Next Step" htmlFor="ed-next">
            <Input
              id="ed-next"
              value={f.next_step}
              onChange={(e) => set("next_step")(e.target.value)}
            />
          </Field>
          {dueBad && scope?.role === "admin" && (
            <label className="flex items-center gap-2 text-[13px]">
              <input type="checkbox" checked={allow} onChange={(e) => setAllow(e.target.checked)} />{" "}
              Allow due date before raised date (admin override)
            </label>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={dueBad && !allow}>
              Save changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Body({ task }: { task: TaskView }) {
  const act = useActions();
  const { scope, backend } = useSession();
  const qc = useQueryClient();
  const nav = useNavigate();
  const lk = useLookups();
  const tl = useTimeline(task.id);
  const [edit, setEdit] = useState(false);
  const [del, setDel] = useState(false);
  const [note, setNote] = useState("");
  const patch = async (p: Parameters<typeof backend.updateTask>[2], okMsg = "Saved") => {
    try {
      await backend.updateTask(scope!, task.id, p);
      invalidateData(qc);
      toast.success(okMsg);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save.");
      invalidateData(qc);
    }
  };
  const isAdmin = scope?.role === "admin";
  const can = useTaskRights(task);
  const readOnly = !can.edit;
  const closed = task.state === "Closed";
  const shifted = lk.allStatuses.find((s) => s.id === task.status_id)?.system_key === "shifted_mjt";
  const offer = useTaskSpecials(task);
  const [special, setSpecial] = useState<"repeat" | "freeze" | null>(null);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-3 border-b px-5 pb-4 pt-1">
        <div className="mr-9 flex items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-slate">
            {task.task_code}
            {task.source === "imported" && (
              <span className="ml-2 rounded bg-light-grey px-1.5 py-0.5 text-[10px] font-medium uppercase text-slate">
                Imported
              </span>
            )}
            {task.source === "voice" && (
              <span className="ml-2">
                <VoiceTag />
              </span>
            )}
          </span>
          {!readOnly && (
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEdit(true)}
                aria-label="Edit task"
                className="max-md:min-h-11"
              >
                <Pencil />
                Edit
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="More actions"
                    className="size-8 max-md:size-11"
                  >
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => setEdit(true)}>
                    <Pencil />
                    Edit Task
                  </DropdownMenuItem>
                  {!closed && (
                    <DropdownMenuItem
                      onSelect={() =>
                        void act.setStatus(
                          task,
                          lk.allStatuses.find((x) => x.system_key === "shifted_mjt")!.id,
                        )
                      }
                    >
                      <ArrowRightLeft />
                      Transfer to MJT
                    </DropdownMenuItem>
                  )}
                  {!closed && (
                    <DropdownMenuItem
                      onSelect={() =>
                        void act.setStatus(
                          task,
                          lk.allStatuses.find((x) => x.system_key === "cancelled")!.id,
                        )
                      }
                    >
                      <XCircle />
                      Cancel Task
                    </DropdownMenuItem>
                  )}
                  {closed && (
                    <DropdownMenuItem onSelect={() => act.reopen(task)}>
                      <RotateCcw />
                      Reopen
                    </DropdownMenuItem>
                  )}
                  {offer.repeat && (
                    <DropdownMenuItem onSelect={() => setSpecial("repeat")}>
                      <RotateCcw />
                      Repeating
                    </DropdownMenuItem>
                  )}
                  {offer.freeze && (
                    <DropdownMenuItem onSelect={() => setSpecial("freeze")}>
                      <Lock />
                      Quarantine
                    </DropdownMenuItem>
                  )}
                  {isAdmin && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-st-red focus:text-st-red"
                        onSelect={() => setDel(true)}
                      >
                        <Trash2 />
                        Delete
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>
        <InlineText
          readOnly={readOnly}
          label="title"
          value={task.title}
          onSave={(v) =>
            v ? patch({ title: v }, "Title saved") : toast.error("Title can't be empty.")
          }
          className="text-[17px] font-semibold leading-snug"
        />
        <div className="flex flex-wrap items-center gap-2">
          {readOnly ? (
            <>
              <StatusPill name={task.status_name} color={task.status_color} />
              <PriorityBadge name={task.priority_name} color={task.priority_color} />
            </>
          ) : (
            <>
              <StatusMenu task={task} />
              <PriorityMenu task={task} />
            </>
          )}
          <FlagBadge flag={task.flag} />
        </div>
        <div className={cn("flex flex-wrap gap-2", readOnly && "hidden")}>
          <Button size="sm" onClick={() => act.openProgress(task)} className="max-md:min-h-11">
            <MessageSquarePlus />
            Update Progress
          </Button>
          {!closed && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => void act.complete(task)}
              className="max-md:min-h-11"
            >
              <CheckCircle2 />
              Mark Completed
            </Button>
          )}
          {closed && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => act.reopen(task)}
              className="max-md:min-h-11"
            >
              <RotateCcw />
              Reopen
            </Button>
          )}
        </div>
      </div>
      <Tabs defaultValue="overview" className="flex min-h-0 flex-1 flex-col">
        <TabsList className="mx-5 mt-3 w-fit bg-light-grey">
          <TabsTrigger value="overview" className="max-md:min-h-11">
            Overview
          </TabsTrigger>
          <TabsTrigger value="timeline" className="max-md:min-h-11">
            Timeline
          </TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="m-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <TaskNotices task={task} />
          <div className="rounded-lg bg-soft-blue p-3.5">
            <p className="meta font-medium uppercase tracking-wide">Latest update</p>
            {task.latest_update ? (
              <>
                <p className="mt-1 whitespace-pre-wrap text-[14px] text-navy">
                  {task.latest_update}
                </p>
                <p className="meta mt-1.5">
                  {fmtDateTime(task.latest_update_at)}
                  {task.latest_update_author ? ` · ${task.latest_update_author}` : ""}
                </p>
              </>
            ) : (
              <p className="mt-1 text-[13px] text-slate">No updates yet.</p>
            )}
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5">
            <Fact label="Category">{task.category_name}</Fact>
            <Fact label="Company">{task.company_name}</Fact>
            <Fact label="Project">{task.project_name ?? "—"}</Fact>
            <Fact label="Assigned to">
              {!canCreateTasks(scope) || readOnly ? (
                task.assignee_name
              ) : (
                <Combobox
                  ariaLabel="Reassign"
                  value={task.assigned_to_id}
                  onChange={(id) => id && act.assign(task, id)}
                  className="-ml-3 h-7 border-0 px-3 shadow-none"
                  options={lk.members.map((m) => ({
                    value: m.id,
                    label: m.full_name,
                    hint: m.short_code,
                  }))}
                />
              )}
            </Fact>
            <Fact label="Raised">{fmtDate(task.raised_date)}</Fact>
            <Fact label="Due date">
              {readOnly ? (
                fmtDate(task.due_date)
              ) : (
                <DateField
                  value={task.due_date}
                  chips
                  onChange={(v) => act.setDue(task, v)}
                  placeholder="Set due date"
                >
                  <button
                    type="button"
                    aria-label="Change due date"
                    className="-ml-1.5 rounded-md px-1.5 py-0.5 hover:bg-light-grey max-md:inline-flex max-md:min-h-11 max-md:items-center"
                  >
                    {task.due_date ? (
                      fmtDate(task.due_date)
                    ) : (
                      <span className="text-muted-foreground">Set date</span>
                    )}
                  </button>
                </DateField>
              )}
            </Fact>
            <Fact label="Closed on">{fmtDate(task.closed_on)}</Fact>
            <Fact label="Days open">{task.days_open}</Fact>
            <Fact label="Ageing band">
              {task.ageing_band ? task.ageing_band.replace("-", "–") + " days" : "—"}
            </Fact>
            {shifted && <Fact label="MJT Job ID">{task.mjt_job_id ?? "—"}</Fact>}
          </dl>
          <div>
            <p className="meta mb-1 font-medium uppercase tracking-wide">Details / Action</p>
            <InlineText
              readOnly={readOnly}
              label="details"
              multiline
              value={task.details}
              onSave={(v) =>
                v ? patch({ details: v }, "Details saved") : toast.error("Details can't be empty.")
              }
              className="text-[14px]"
            />
          </div>
          <SubtasksPanel task={task} />
          <TaskPlanning task={task} />
          <TaskFiles task={task} />
          <div>
            <p className="meta mb-1 font-medium uppercase tracking-wide">Next step</p>
            <InlineText
              readOnly={readOnly}
              label="next step"
              multiline
              value={task.next_step ?? ""}
              placeholder="Add a next step"
              onSave={(v) => patch({ next_step: v }, "Next step saved")}
              className="text-[14px]"
            />
          </div>
        </TabsContent>
        <TabsContent value="timeline" className="m-0 flex-1 overflow-y-auto px-5 py-4">
          {tl.isLoading ? <Skeleton className="h-32" /> : <Timeline items={tl.data ?? []} />}
        </TabsContent>
      </Tabs>
      <form
        hidden={!can.help}
        className="flex items-center gap-2 border-t bg-card px-5 py-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (note.trim() && (await act.addProgress(task, note))) setNote("");
        }}
      >
        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Add a progress update and press Enter"
          aria-label="Add progress update"
          className="max-md:min-h-11"
        />
        <Button
          type="submit"
          size="icon"
          aria-label="Save update"
          disabled={!note.trim()}
          className="max-md:size-11"
        >
          <Send />
        </Button>
      </form>
      <EditDialog task={task} open={edit} onOpenChange={setEdit} />
      <TaskSpecialForms task={task} form={special} onClose={() => setSpecial(null)} />
      <AlertDialog open={del} onOpenChange={setDel}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {task.task_code}?</AlertDialogTitle>
            <AlertDialogDescription>
              The task is hidden from every list and report. Its history is kept and an admin can
              still see that it was deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep task</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                try {
                  await backend.softDeleteTask(scope!, task.id);
                  invalidateData(qc);
                  toast.success(`${task.task_code} deleted`);
                  void nav({ to: "/tasks" });
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Could not delete.");
                }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function TaskDetailSheet({ code }: { code: string }) {
  const router = useRouter();
  const nav = useNavigate();
  const q = useTask(code);
  const close = () => {
    if (window.history.length > 1) router.history.back();
    else void nav({ to: "/tasks" });
  };
  return (
    <Sheet
      open
      onOpenChange={(o) => {
        if (!o) close();
      }}
    >
      <SheetContent
        data-live
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-[560px]"
      >
        <SheetHeader className="sr-only">
          <SheetTitle>{q.data ? `${q.data.task_code} ${q.data.title}` : "Task"}</SheetTitle>
          <SheetDescription>Task details</SheetDescription>
        </SheetHeader>
        <div className="pt-4" />
        {q.isLoading ? (
          <div className="space-y-3 p-5">
            <Skeleton className="h-6 w-1/3" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : !q.data ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            {code} wasn't found, or you don't have access to it.
          </div>
        ) : (
          <Body task={q.data} />
        )}
      </SheetContent>
    </Sheet>
  );
}
export { StatusPill, PriorityBadge };
