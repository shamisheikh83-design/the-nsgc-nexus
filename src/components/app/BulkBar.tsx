import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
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
import { FolderInput, Trash2, X } from "@/lib/icons";
import { invalidateData } from "@/lib/hooks";
import { useLookups, useSession } from "@/lib/session";
import type { BulkResult } from "@/lib/backend";
import type { TaskView } from "@/lib/types";
import { Combobox } from "./bits";

/** Appears above the task list while tasks are ticked: move them to a category, or delete them (admins). */
export function BulkBar({
  ids,
  rows,
  onClear,
}: {
  ids: string[];
  rows: TaskView[];
  onClear: () => void;
}) {
  const { scope, backend } = useSession();
  const lk = useLookups();
  const qc = useQueryClient();
  const [moving, setMoving] = useState(false);
  const [del, setDel] = useState(false);
  const [cat, setCat] = useState("");
  const [busy, setBusy] = useState(false);
  const isAdmin = scope?.role === "admin";
  const n = ids.length;
  const codes = rows.filter((r) => ids.includes(r.id)).map((r) => r.task_code);

  const report = (verb: string, r: BulkResult) => {
    invalidateData(qc);
    if (r.failed.length === 0) toast.success(`${r.done} task${r.done === 1 ? "" : "s"} ${verb}`);
    else
      toast.error(
        `${r.done} ${verb}, ${r.failed.length} could not be changed: ${r.failed[0]!.reason}`,
      );
  };
  const run = async (fn: () => Promise<BulkResult>, verb: string) => {
    setBusy(true);
    try {
      const r = await fn();
      report(verb, r);
      if (r.failed.length === 0) onClear();
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not complete that.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="region"
      aria-label="Selected tasks"
      className="sticky top-[calc(var(--dock-t,0px)+3.5rem)] z-10 flex flex-wrap items-center gap-2 rounded-lg border bg-soft-blue px-3 py-2 shadow-sm max-md:static"
    >
      <span className="mr-auto text-[13.5px] font-medium">{n} selected</span>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          setCat("");
          setMoving(true);
        }}
        className="bg-card max-md:min-h-11"
      >
        <FolderInput />
        Move to category
      </Button>
      {isAdmin && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setDel(true)}
          className="bg-card text-st-red hover:text-st-red max-md:min-h-11"
        >
          <Trash2 />
          Delete
        </Button>
      )}
      <Button variant="ghost" size="sm" onClick={onClear} className="max-md:min-h-11">
        <X />
        Clear
      </Button>

      <Dialog open={moving} onOpenChange={setMoving}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Move {n} task{n === 1 ? "" : "s"} to a category
            </DialogTitle>
            <DialogDescription>
              The change is logged on each task&apos;s timeline.
            </DialogDescription>
          </DialogHeader>
          <Combobox
            ariaLabel="Category"
            value={cat}
            onChange={setCat}
            placeholder="Choose a category"
            options={lk.categories.map((c) => ({ value: c.id, label: c.name }))}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setMoving(false)}>
              Cancel
            </Button>
            <Button
              disabled={!cat || busy}
              onClick={async () => {
                if (await run(() => backend.bulkMoveCategory(scope!, ids, cat), "moved"))
                  setMoving(false);
              }}
            >
              {busy ? "Moving…" : "Move"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={del} onOpenChange={setDel}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete {n} task{n === 1 ? "" : "s"}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              They are hidden from every list and report. History is kept, and an admin can still
              see that they were deleted.
              {codes.length > 0 && (
                <span className="mt-2 block font-medium text-navy">
                  {codes.slice(0, 8).join(", ")}
                  {codes.length > 8 ? ` and ${codes.length - 8} more` : ""}
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep tasks</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void run(() => backend.bulkDelete(scope!, ids), "deleted")}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
