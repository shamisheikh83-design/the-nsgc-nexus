import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { fmtDateTime } from "@/lib/dates";
import { Upload } from "@/lib/icons";
import {
  deleteRow,
  fileExt,
  fileSize,
  MAX_FILE,
  must,
  opensInBrowser,
  pmsClient,
  usePms,
  useSave,
} from "@/lib/pms";
import { useTaskRights } from "@/lib/mine";
import { useSession } from "@/lib/session";
import { canCreateTasks, type TaskView } from "@/lib/types";
import { ConfirmDelete, usePeople } from "./kit";

interface TaskFile {
  id: string;
  name: string;
  path: string;
  size: number;
  mime: string;
  uploaded_by: string;
  created_at: string;
}

/** Files on a task: anyone who can open the task can open them. */
export function TaskFiles({ task }: { task: TaskView }) {
  const { scope, mode } = useSession();
  const people = usePeople();
  const { run } = useSave();
  const input = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<string | null>(null);
  const q = usePms<TaskFile[]>(["files", task.id], (sb) =>
    sb.from("task_files").select("*").eq("task_id", task.id).order("created_at"),
  );
  const frozen = usePms<{ reason: string }[]>(["task-frozen", task.id], (sb) =>
    sb.from("task_quarantine").select("reason").eq("task_id", task.id),
  );
  const can = useTaskRights(task);
  if (mode !== "supabase") return null;
  const files = q.data ?? [];
  const canAdd = can.help && !frozen.data?.length && !task.is_deleted;

  const add = async (list: File[]) => {
    let added = 0;
    for (const [i, f] of list.entries()) {
      if (!f.size || f.size > MAX_FILE) {
        toast.error(`${f.name}: ${f.size ? "larger than 20 MB" : "the file is empty"}`);
        continue;
      }
      setStep(`Uploading ${i + 1} of ${list.length}…`);
      const ok = await run(async (sb) => {
        const uid = (await sb.auth.getUser()).data.user?.id;
        const path = `${task.id}/${uid}/${crypto.randomUUID()}${fileExt(f.name)}`;
        const up = await sb.storage
          .from("files")
          .upload(path, f, { contentType: f.type || "application/octet-stream" });
        if (up.error) return { data: null, error: { message: `${f.name}: ${up.error.message}` } };
        const row = await sb.from("task_files").insert({
          task_id: task.id,
          name: f.name.slice(-200),
          path,
          size: f.size,
          mime: f.type.slice(0, 150),
          uploaded_by: scope!.memberId,
        });
        if (row.error) await sb.storage.from("files").remove([path]);
        return row;
      });
      if (ok) added++;
    }
    setStep(null);
    if (added) toast.success(added === 1 ? "File added" : `${added} files added`);
  };

  const open = async (f: TaskFile) => {
    const view = opensInBrowser(f.mime);
    // opened before the wait, or phones block it as a pop-up
    const tab = view ? window.open("", "_blank") : null;
    try {
      const sb = await pmsClient();
      const { signedUrl } = await must<{ signedUrl: string }>(
        sb.storage
          .from("files")
          .createSignedUrl(f.path, 300, view && tab ? undefined : { download: f.name }),
      );
      if (tab) {
        tab.opener = null;
        tab.location.href = signedUrl;
      } else window.location.assign(signedUrl);
    } catch (e) {
      tab?.close();
      toast.error(e instanceof Error ? e.message : "Could not open the file.");
    }
  };

  const remove = (f: TaskFile) =>
    void run(deleteRow("task_files", f.id), "File removed").then(async (ok) => {
      if (ok) await (await pmsClient()).storage.from("files").remove([f.path]);
    });

  return (
    <section aria-label="Files" className="space-y-2">
      <div className="flex items-center gap-1.5">
        <p className="meta mr-auto font-medium uppercase tracking-wide">
          Files{files.length ? ` (${files.length})` : ""}
        </p>
        {canAdd && (
          <Button
            size="sm"
            variant="ghost"
            disabled={!!step}
            onClick={() => input.current?.click()}
          >
            <Upload />
            {step ?? "Add files"}
          </Button>
        )}
        <input
          ref={input}
          type="file"
          multiple
          hidden
          aria-label="Choose files"
          onChange={(e) => {
            const list = [...(e.target.files ?? [])];
            e.target.value = "";
            void add(list);
          }}
        />
      </div>
      {q.error ? (
        <p role="alert" className="text-[13px] text-st-red">
          The files could not be loaded.
        </p>
      ) : files.length ? (
        <ul className="divide-y rounded-lg border text-[13px]">
          {files.map((f) => (
            <li key={f.id} className="flex items-center gap-2 py-1 pl-3 pr-1">
              <button
                type="button"
                onClick={() => void open(f)}
                className="min-w-0 flex-1 py-1 text-left max-md:min-h-11"
              >
                <span className="block truncate font-medium text-st-blue hover:underline">
                  {f.name}
                </span>
                <span className="meta block truncate">
                  {fileSize(f.size)} · {people.name(f.uploaded_by)} · {fmtDateTime(f.created_at)}
                </span>
              </button>
              {canAdd && (canCreateTasks(scope) || f.uploaded_by === scope?.memberId) && (
                <ConfirmDelete what={f.name} onConfirm={() => remove(f)} />
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="meta">No files. Up to 20 MB each.</p>
      )}
    </section>
  );
}
