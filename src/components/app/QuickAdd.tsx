import { useQueryClient } from "@tanstack/react-query";
import { Plus } from "@/lib/icons";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { invalidateData } from "@/lib/hooks";
import { loadPrefs, rememberUse, useLookups, useSession } from "@/lib/session";
import { uid } from "@/lib/store";
import { defaultCompanyId } from "@/lib/types";
import { Combobox } from "./bits";

/** Single-row inline add: Title → Category → Assigned To → Priority → Enter. */
export function QuickAddRow({
  categoryId,
  onSaved,
  idPrefix = "",
}: {
  categoryId?: string;
  onSaved?: () => void;
  idPrefix?: string;
}) {
  const lk = useLookups();
  const { scope, member, backend } = useSession();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [cat, setCat] = useState("");
  const [who, setWho] = useState("");
  const [pri, setPri] = useState("");
  const lock = useRef(false);
  const key = useRef(uid());
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const prefs = loadPrefs(member?.id);
    setCat(
      categoryId ??
        (lk.categories.some((c) => c.id === prefs.lastCategory)
          ? prefs.lastCategory!
          : (lk.categories[0]?.id ?? "")),
    );
    setWho(member?.id ?? "");
    setPri(lk.priorities.find((p) => p.rank === 2)?.id ?? lk.priorities[0]?.id ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryId, member?.id, lk.v]);

  const submit = async () => {
    if (!scope || lock.current) return;
    if (!title.trim()) {
      toast.error("Type a title first.");
      ref.current?.focus();
      return;
    }
    lock.current = true;
    try {
      const t = await backend.createTask(
        scope,
        {
          title,
          details: title,
          category_id: categoryId ?? cat,
          company_id: defaultCompanyId(lk.companies),
          assigned_to_id: who,
          priority_id: pri,
          status_id: lk.allStatuses.find((x) => x.system_key === "not_started")!.id,
          due_date: null,
        },
        { idempotencyKey: key.current },
      );
      rememberUse(member?.id, { category: categoryId ?? cat, assignee: who });
      invalidateData(qc);
      toast.success(`${t.task_code} created`);
      setTitle("");
      key.current = uid();
      onSaved?.();
      ref.current?.focus();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not add the task.");
    } finally {
      lock.current = false;
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      className="card-surface flex flex-wrap items-center gap-2 p-2.5 md:flex-nowrap"
      aria-label="Quick add task"
    >
      <Input
        ref={ref}
        id={idPrefix + "quick-add-title"}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        autoComplete="off"
        placeholder="Quick add — type a task and press Enter"
        aria-label="Quick add title"
        className="h-9 min-w-0 flex-[2_1_220px] border-0 bg-transparent shadow-none focus-visible:ring-0 max-md:min-h-11"
        onKeyDown={(e) => {
          if (e.key === "Escape") (e.target as HTMLInputElement).blur();
        }}
      />
      {!categoryId && (
        <div className="min-w-0 flex-[1_1_150px] max-md:basis-[calc(50%-4px)]">
          <Combobox
            ariaLabel="Quick add category"
            value={cat}
            onChange={setCat}
            options={lk.categories.map((c) => ({ value: c.id, label: c.name }))}
          />
        </div>
      )}
      <div className="min-w-0 flex-[1_1_140px] max-md:basis-[calc(50%-4px)]">
        <Combobox
          ariaLabel="Quick add assignee"
          value={who}
          onChange={setWho}
          options={lk.members.map((m) => ({ value: m.id, label: m.full_name, hint: m.short_code }))}
        />
      </div>
      <div className="min-w-0 flex-[0_1_120px] max-md:basis-[calc(50%-4px)]">
        <Combobox
          ariaLabel="Quick add priority"
          value={pri}
          onChange={setPri}
          options={lk.priorities.map((p) => ({ value: p.id, label: p.name, color: p.color }))}
        />
      </div>
      <Button type="submit" className="max-md:min-h-11 max-md:flex-1">
        <Plus />
        Add
      </Button>
    </form>
  );
}
