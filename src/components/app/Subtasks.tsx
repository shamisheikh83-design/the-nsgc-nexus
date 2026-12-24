import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { invalidateData, useSubtasks } from "@/lib/hooks";
import { Plus, Trash2 } from "@/lib/icons";
import { useLookups, useSession } from "@/lib/session";
import { canCreateTasks, type Subtask, type TaskView } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Avatar, Combobox } from "./bits";

/**
 * The subtasks of a task. Anyone who can work on the task (a manager, the task's assignee, or a person who has
 * a subtask on it) can add more and give them to anyone. A subtask is done by its assignee, the task's assignee
 * or an admin; the task itself is closed by the person it is assigned to.
 */
export function SubtasksPanel({ task }: { task: TaskView }) {
  const { scope, backend } = useSession();
  const lk = useLookups();
  const qc = useQueryClient();
  const q = useSubtasks(task.id);
  const list = q.data ?? [];
  const [title, setTitle] = useState("");
  const [who, setWho] = useState("");
  const [busy, setBusy] = useState(false);
  const me = scope?.memberId;
  const admin = scope?.role === "admin";
  const isOwner = task.assigned_to_id === me;
  const hasMine = list.some((s) => s.assigned_to_id === me);
  const canAdd = !!scope && scope.role !== "guest" && (canCreateTasks(scope) || isOwner || hasMine);
  const people = lk.members
    .slice()
    .sort((a, b) => a.full_name.localeCompare(b.full_name))
    .map((m) => ({ value: m.id, label: m.full_name, hint: m.short_code }));
  const nameOf = (id: string) => lk.allMembers.find((m) => m.id === id)?.full_name ?? "—";
  const done = list.filter((s) => s.is_done).length;
  const owner = nameOf(task.assigned_to_id);

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn();
      invalidateData(qc);
      if (ok) toast.success(ok);
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save.");
      return false;
    }
  };
  const add = async () => {
    if (!title.trim() || busy) return;
    setBusy(true);
    const okay = await run(
      () =>
        backend.addSubtask(scope!, task.id, { title, assigned_to_id: who || task.assigned_to_id }),
      "Subtask added",
    );
    if (okay) setTitle("");
    setBusy(false);
  };
  const canToggle = (s: Subtask) =>
    !!scope && scope.role !== "guest" && (admin || isOwner || s.assigned_to_id === me);
  const canEdit = (s: Subtask) =>
    !!scope && scope.role !== "guest" && (admin || isOwner || s.created_by === me);

  return (
    <section aria-label="Subtasks" className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <p className="meta font-medium uppercase tracking-wide">Subtasks</p>
        {list.length > 0 && (
          <span className="meta tnum">
            {done} of {list.length} done
          </span>
        )}
      </div>
      {list.length > 0 && (
        <p className="meta">Only {owner}, who this task is assigned to, can close it.</p>
      )}
      {q.isLoading ? (
        <p className="meta">Loading…</p>
      ) : list.length === 0 ? (
        <p className="text-[13px] text-slate">No subtasks yet.</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {list.map((s) => (
            <li
              key={s.id}
              className="flex flex-wrap items-center gap-2 px-2.5 py-2 max-md:min-h-11"
            >
              <label className="flex items-center justify-center max-md:-ml-2 max-md:size-11">
                <Checkbox
                  checked={s.is_done}
                  disabled={!canToggle(s)}
                  onCheckedChange={(c) =>
                    void run(() => backend.updateSubtask(scope!, s.id, { is_done: c === true }))
                  }
                  aria-label={`${s.title}: done`}
                />
              </label>
              <span
                className={cn(
                  "min-w-0 flex-1 basis-40 text-[13.5px]",
                  s.is_done && "text-muted-foreground line-through",
                )}
              >
                {s.title}
              </span>
              {canEdit(s) ? (
                <div className="w-44">
                  <Combobox
                    ariaLabel={`${s.title}: assigned to`}
                    value={s.assigned_to_id}
                    onChange={(v) =>
                      v &&
                      v !== s.assigned_to_id &&
                      void run(() => backend.updateSubtask(scope!, s.id, { assigned_to_id: v }))
                    }
                    options={people}
                    className="h-8"
                  />
                </div>
              ) : (
                <span className="flex items-center gap-1.5 text-[12.5px] text-slate">
                  <Avatar name={nameOf(s.assigned_to_id)} size={20} />
                  {nameOf(s.assigned_to_id)}
                </span>
              )}
              {canEdit(s) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove subtask ${s.title}`}
                  onClick={() => void run(() => backend.deleteSubtask(scope!, s.id))}
                  className="size-8 max-md:size-11"
                >
                  <Trash2 />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {canAdd && task.state !== "Closed" && (
        <form
          className="grid gap-2 sm:grid-cols-[1fr_11rem_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="New subtask activity"
            aria-label="New subtask activity"
            className="max-md:min-h-11"
          />
          <Combobox
            ariaLabel="New subtask assigned to"
            value={who || task.assigned_to_id}
            onChange={setWho}
            options={people}
          />
          <Button type="submit" disabled={!title.trim() || busy} className="max-md:min-h-11">
            <Plus />
            Add
          </Button>
        </form>
      )}
    </section>
  );
}
