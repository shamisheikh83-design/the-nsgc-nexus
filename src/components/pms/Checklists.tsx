import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Bar, ConfirmDelete, FormDialog, Listing } from "@/components/pms/kit";
import { todayPK } from "@/lib/dates";
import { Pencil, Plus, RotateCcw, X } from "@/lib/icons";
import {
  checklistNeedsReset,
  deleteRow,
  titleCase,
  upsertRow,
  usePms,
  useSave,
  type ChecklistItem,
  type Row,
} from "@/lib/pms";
import { cn } from "@/lib/utils";

/** A person's own lists. `side` is the narrow column beside the calendar. */
export function ChecklistBoard({ side }: { side?: boolean }) {
  const { run, busy } = useSave();
  const [edit, setEdit] = useState<Row | "new" | null>(null);
  const q = usePms(["checklists"], (sb) => sb.from("checklists").select("*").order("created_at"));
  const reset = useRef(new Set<string>());
  useEffect(() => {
    const today = todayPK();
    for (const c of q.data ?? []) {
      const k = c.id + today;
      if (reset.current.has(k) || !checklistNeedsReset(String(c.kind), String(c.last_reset), today))
        continue;
      reset.current.add(k);
      void run(
        upsertRow(
          "checklists",
          {
            items: (c.items as ChecklistItem[]).map((i) => ({ ...i, done: false })),
            last_reset: today,
          },
          c.id,
        ),
      );
    }
  }, [q.data, run]);
  return (
    <section aria-label="My checklists" className="space-y-3">
      <div className="flex items-center gap-2">
        <h2 className="section-title flex-1">My checklists</h2>
        <Button variant="outline" size={side ? "sm" : "default"} onClick={() => setEdit("new")}>
          <Plus />
          New list
        </Button>
      </div>
      <p className="meta">
        {side
          ? "Only you can see these."
          : "Only you can see these. Daily, weekly and monthly lists clear their ticks when a new period starts."}
      </p>
      <Listing q={q} empty="No checklists yet.">
        <ul className={cn("grid gap-3", !side && "md:grid-cols-2 xl:grid-cols-3")}>
          {(q.data ?? []).map((c) => (
            <List key={c.id} c={c} onEdit={() => setEdit(c)} />
          ))}
        </ul>
      </Listing>
      <FormDialog
        open={!!edit}
        onClose={() => setEdit(null)}
        title="Checklist"
        busy={busy}
        fields={[
          { key: "title", label: "Title", required: true },
          {
            key: "kind",
            label: "Repeats",
            type: "select",
            required: true,
            options: ["personal", "routine", "daily", "weekly", "monthly"],
          },
          { key: "description", label: "Description", type: "textarea" },
        ]}
        initial={edit && edit !== "new" ? edit : { kind: "personal" }}
        onSave={(v) =>
          run(
            upsertRow("checklists", v, edit && edit !== "new" ? edit.id : undefined),
            "Checklist saved",
          )
        }
      />
    </section>
  );
}

function List({ c, onEdit }: { c: Row; onEdit: () => void }) {
  const { run, busy } = useSave();
  const [text, setText] = useState("");
  const items = c.items as ChecklistItem[];
  const save = (next: ChecklistItem[]) => run(upsertRow("checklists", { items: next }, c.id));
  const done = items.filter((i) => i.done).length;
  return (
    <li className="card-surface space-y-2.5 p-4">
      <div className="flex items-start gap-1">
        <div className="min-w-0 flex-1">
          <h2 className="section-title">{String(c.title)}</h2>
          <p className="meta">
            {titleCase(String(c.kind))} · {done} of {items.length} done
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label="Clear ticks"
          title="Clear ticks"
          disabled={busy || !done}
          onClick={() => void save(items.map((i) => ({ ...i, done: false })))}
        >
          <RotateCcw />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label={`Edit ${c.title}`}
          onClick={onEdit}
        >
          <Pencil />
        </Button>
        <ConfirmDelete
          what={String(c.title)}
          onConfirm={() => void run(deleteRow("checklists", c.id), "Checklist deleted")}
        />
      </div>
      {!!c.description && <p className="text-[13px] text-slate">{String(c.description)}</p>}
      <Bar value={items.length ? (done / items.length) * 100 : 0} color="#26966f" />
      <ul>
        {items.map((i, n) => (
          <li key={n} className="flex min-h-9 items-center gap-2.5 text-[13.5px] max-md:min-h-11">
            <Checkbox
              aria-label={i.title}
              disabled={busy}
              checked={i.done}
              onCheckedChange={(v) =>
                void save(items.map((x, m) => (m === n ? { ...x, done: !!v } : x)))
              }
            />
            <span className={cn("min-w-0 flex-1", i.done && "text-muted-foreground line-through")}>
              {i.title}
            </span>
            <button
              type="button"
              disabled={busy}
              aria-label={`Remove ${i.title}`}
              className="p-1 text-muted-foreground max-md:p-3"
              onClick={() => void save(items.filter((_, m) => m !== n))}
            >
              <X className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (text.trim() && !busy && (await save([...items, { title: text.trim(), done: false }])))
            setText("");
        }}
      >
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Add an item and press Enter"
          aria-label={`Add to ${c.title}`}
        />
      </form>
    </li>
  );
}
