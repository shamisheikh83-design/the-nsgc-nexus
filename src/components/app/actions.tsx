import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DATA, invalidateData } from "@/lib/hooks";
import { useLookups, useSession } from "@/lib/session";
import type { Status, TaskView } from "@/lib/types";
import { cn } from "@/lib/utils";
import { pmsClient } from "@/lib/pms";
import { NewTaskPanel } from "./NewTaskPanel";
import { QuickAddRow } from "./QuickAdd";

export interface NewTaskDefaults {
  categoryId?: string;
  lockCategory?: boolean;
  title?: string;
  details?: string;
  dueDate?: string;
  assignedToId?: string;
  /** a project fixes the company too */
  projectId?: string;
  companyId?: string;
  /** "voice" when it comes from a voice message; the task then shows a tag */
  source?: "voice";
  /** called with the Task ID of the first task saved */
  onCreated?: (code: string) => void;
}
interface Actions {
  setStatus(t: TaskView, statusId: string): Promise<boolean>;
  setPriority(t: TaskView, id: string): Promise<void>;
  setDue(t: TaskView, date: string | null): Promise<void>;
  assign(t: TaskView, memberId: string): Promise<void>;
  complete(t: TaskView): Promise<boolean>;
  reopen(t: TaskView): Promise<void>;
  openProgress(t: TaskView): void;
  addProgress(t: TaskView, note: string): Promise<boolean>;
  newTask(d?: NewTaskDefaults): void;
  focusQuickAdd(): void;
}
const Ctx = createContext<Actions | null>(null);
export const useActions = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("ActionsProvider missing");
  return c;
};
/** Codes of the unfinished tasks that this one depends on. Never stands in the way when it can't be read. */
async function openBlockers(id: string): Promise<string[]> {
  try {
    const r = await (await pmsClient()).rpc("task_blockers", { tid: id });
    return ((r.data ?? []) as { task_code: string; is_open: boolean }[])
      .filter((b) => b.is_open)
      .map((b) => b.task_code);
  } catch {
    return [];
  }
}
const msg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

export function ActionsProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { scope, backend, mode } = useSession();
  const lk = useLookups();
  const [prompt, setPrompt] = useState<{
    task: TaskView;
    status: Status;
    kind: "mjt" | "reason" | "blocked";
    /** blocked: the tasks that must finish first */
    waits?: string;
    resolve: (v: string | null) => void;
  } | null>(null);
  const [promptValue, setPromptValue] = useState("");
  const [progress, setProgress] = useState<TaskView | null>(null);
  const [progressText, setProgressText] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [newDefaults, setNewDefaults] = useState<NewTaskDefaults>({});
  const [quickOpen, setQuickOpen] = useState(false);
  const nullable = useRef(false);
  void nullable;

  /** Optimistically patch cached lists, run the write, then refetch only on failure/settle. */
  const patchCache = useCallback(
    (id: string, patch: Partial<TaskView>) => {
      qc.setQueriesData<{ rows: TaskView[] } | undefined>({ queryKey: [DATA, "tasks"] }, (old) =>
        old && old.rows
          ? { ...old, rows: old.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)) }
          : old,
      );
    },
    [qc],
  );
  const run = useCallback(
    async (fn: () => Promise<unknown>, id?: string, patch?: Partial<TaskView>) => {
      if (id && patch) patchCache(id, patch);
      try {
        await fn();
        invalidateData(qc);
        return true;
      } catch (e) {
        toast.error(msg(e));
        invalidateData(qc);
        return false;
      }
    },
    [qc, patchCache],
  );

  const ask = useCallback(
    (task: TaskView, status: Status, kind: "mjt" | "reason" | "blocked", waits?: string) =>
      new Promise<string | null>((resolve) => {
        setPromptValue(kind === "blocked" ? "yes" : "");
        setPrompt({ task, status, kind, waits, resolve });
      }),
    [],
  );

  const api = useMemo<Actions>(() => {
    const sc = () => scope!;
    const setStatus: Actions["setStatus"] = async (t, statusId) => {
      if (!scope || statusId === t.status_id) return false;
      const status = lk.allStatuses.find((x) => x.id === statusId)!;
      let mjt: string | undefined;
      let reason: string | undefined;
      if (status.system_key === "shifted_mjt" && !t.mjt_job_id) {
        const v = await ask(t, status, "mjt");
        if (!v) return false;
        mjt = v;
      }
      if (status.system_key === "cancelled") {
        const v = await ask(t, status, "reason");
        if (!v) return false;
        reason = v;
      }
      // a task that waits for others can still be started, but not by accident
      if (status.system_key === "in_progress" && mode === "supabase") {
        const waits = await openBlockers(t.id);
        if (waits.length && !(await ask(t, status, "blocked", waits.join(", ")))) return false;
      }
      const prev = t.status_id;
      const ok = await run(
        () =>
          backend.updateTask(
            sc(),
            t.id,
            { status_id: statusId, ...(mjt ? { mjt_job_id: mjt } : {}) },
            { reason },
          ),
        t.id,
        {
          status_id: statusId,
          status_name: status.name,
          status_color: status.color,
          state: status.is_closed ? "Closed" : "Open",
          status_closed: status.is_closed,
        },
      );
      if (ok) {
        toast.success(`${t.task_code} → ${status.name}`, {
          duration: 5000,
          action: {
            label: "Undo",
            onClick: () => void run(() => backend.updateTask(sc(), t.id, { status_id: prev })),
          },
        });
      }
      return ok;
    };
    return {
      setStatus,
      setPriority: async (t, id) => {
        const p = lk.allPriorities.find((x) => x.id === id)!;
        if (
          await run(() => backend.updateTask(sc(), t.id, { priority_id: id }), t.id, {
            priority_id: id,
            priority_name: p.name,
            priority_color: p.color,
            priority_rank: p.rank,
          })
        )
          toast.success(`${t.task_code} priority: ${p.name}`);
      },
      setDue: async (t, date) => {
        if (
          await run(() => backend.updateTask(sc(), t.id, { due_date: date }), t.id, {
            due_date: date,
          })
        )
          toast.success(
            date ? `${t.task_code} due date updated` : `${t.task_code} due date cleared`,
          );
      },
      assign: async (t, memberId) => {
        if (await run(() => backend.updateTask(sc(), t.id, { assigned_to_id: memberId })))
          toast.success(`${t.task_code} reassigned`);
      },
      complete: (t) => setStatus(t, lk.allStatuses.find((x) => x.system_key === "completed")!.id),
      reopen: async (t) => {
        if (await run(() => backend.reopenTask(sc(), t.id)))
          toast.success(`${t.task_code} reopened`);
      },
      openProgress: (t) => {
        setProgressText("");
        setProgress(t);
      },
      addProgress: async (t, note) => {
        const ok = await run(() => backend.addProgress(sc(), t.id, note));
        if (ok) toast.success(`Update added to ${t.task_code}`);
        return ok;
      },
      newTask: (d) => {
        setNewDefaults(d ?? {});
        setNewOpen(true);
      },
      focusQuickAdd: () => {
        const el = document.getElementById("quick-add-title");
        if (el) {
          el.focus();
          el.scrollIntoView({ block: "nearest" });
        } else setQuickOpen(true);
      },
    };
  }, [scope, backend, mode, lk.allStatuses, lk.allPriorities, run, ask]);

  const closePrompt = (v: string | null) => {
    prompt?.resolve(v);
    setPrompt(null);
  };
  return (
    <Ctx.Provider value={api}>
      {children}
      <NewTaskPanel open={newOpen} onOpenChange={setNewOpen} defaults={newDefaults} />

      <Dialog
        open={!!prompt}
        onOpenChange={(o) => {
          if (!o) closePrompt(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (promptValue.trim()) closePrompt(promptValue.trim());
            }}
          >
            <DialogHeader>
              <DialogTitle>
                {prompt?.kind === "mjt"
                  ? "Transfer to MJT"
                  : prompt?.kind === "blocked"
                    ? "This task is still blocked"
                    : "Cancel task"}
              </DialogTitle>
              <DialogDescription>
                {prompt?.task.task_code} · {prompt?.task.title}
              </DialogDescription>
            </DialogHeader>
            {prompt?.kind === "blocked" && (
              <p className="my-4 text-[14px]">
                It waits for <b>{prompt.waits}</b> to finish. Start it anyway?
              </p>
            )}
            <div className={cn("my-4 space-y-1.5", prompt?.kind === "blocked" && "hidden")}>
              <label htmlFor="prompt-input" className="text-[13px] font-medium text-slate">
                {prompt?.kind === "mjt" ? "MJT Job ID" : "Reason for cancelling"}
                <span className="ml-0.5 text-st-red">*</span>
              </label>
              {prompt?.kind === "mjt" ? (
                <Input
                  id="prompt-input"
                  autoFocus
                  value={promptValue}
                  onChange={(e) => setPromptValue(e.target.value)}
                  placeholder="e.g. MJT-1042"
                />
              ) : (
                <Textarea
                  id="prompt-input"
                  autoFocus
                  rows={3}
                  value={promptValue}
                  onChange={(e) => setPromptValue(e.target.value)}
                  placeholder="Short reason — saved as a progress update"
                />
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => closePrompt(null)}>
                Back
              </Button>
              <Button type="submit" disabled={!promptValue.trim()}>
                {prompt?.kind === "mjt"
                  ? "Transfer"
                  : prompt?.kind === "blocked"
                    ? "Start anyway"
                    : "Cancel task"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!progress}
        onOpenChange={(o) => {
          if (!o) setProgress(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                progress &&
                progressText.trim() &&
                (await api.addProgress(progress, progressText))
              )
                setProgress(null);
            }}
          >
            <DialogHeader>
              <DialogTitle>Update progress</DialogTitle>
              <DialogDescription>
                {progress?.task_code} · {progress?.title}
              </DialogDescription>
            </DialogHeader>
            <Textarea
              autoFocus
              rows={4}
              className="my-4"
              aria-label="Progress update"
              value={progressText}
              onChange={(e) => setProgressText(e.target.value)}
              placeholder="What happened?"
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey))
                  (e.currentTarget.form as HTMLFormElement).requestSubmit();
              }}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setProgress(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!progressText.trim()}>
                Save update
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={quickOpen} onOpenChange={setQuickOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Quick Add</DialogTitle>
            <DialogDescription>Title, category, assignee, priority — then Enter.</DialogDescription>
          </DialogHeader>
          <QuickAddRow onSaved={() => setQuickOpen(false)} idPrefix="dlg-" />
        </DialogContent>
      </Dialog>
    </Ctx.Provider>
  );
}
