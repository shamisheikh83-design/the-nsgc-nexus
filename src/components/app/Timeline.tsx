import {
  ArrowRight,
  CheckCircle2,
  FilePlus2,
  MessageSquare,
  Pencil,
  RotateCcw,
  Trash2,
  Upload,
} from "@/lib/icons";
import { Link } from "@tanstack/react-router";
import { fmtDateTime } from "@/lib/dates";
import type { FeedItem } from "@/lib/store";
import type { EventType } from "@/lib/types";
import { cn } from "@/lib/utils";
import { tone } from "./bits";

const ICON: Record<EventType, typeof Pencil> = {
  created: FilePlus2,
  field_changed: Pencil,
  status_changed: ArrowRight,
  closed: CheckCircle2,
  reopened: RotateCcw,
  progress_added: MessageSquare,
  deleted: Trash2,
  imported: Upload,
};
const TONE: Partial<Record<EventType, string>> = {
  closed: "#26966f",
  reopened: "#d99a35",
  deleted: "#d9534f",
  progress_added: "#4388d6",
};

export function ImportedBadge() {
  return (
    <span className="rounded bg-light-grey px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate">
      Imported
    </span>
  );
}

export function TimelineItem({ e, showTask }: { e: FeedItem; showTask?: boolean }) {
  const I = ICON[e.event_type];
  const color = TONE[e.event_type] ?? "#344b68";
  return (
    <li className="relative flex gap-3 pb-4 last:pb-0">
      <span
        className="z-10 mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full"
        style={{ backgroundColor: color + "1f", color: tone(color) }}
      >
        <I className="size-3.5" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px]">
          {showTask && (
            <Link
              to="/tasks/$code"
              params={{ code: e.task_code }}
              className="font-medium text-navy hover:underline max-md:-my-3 max-md:inline-flex max-md:min-h-11 max-md:min-w-11 max-md:items-center"
            >
              {e.task_code}
            </Link>
          )}
          <span className={cn("font-medium text-navy")}>
            {e.kind === "update"
              ? "Progress update"
              : e.field_name &&
                  e.old_value !== null &&
                  e.event_type !== "closed" &&
                  e.event_type !== "reopened"
                ? e.field_name
                : labelFor(e.event_type)}
          </span>
          {e.source === "imported" && <ImportedBadge />}
        </div>
        {e.kind === "update" ? (
          <p className="mt-0.5 whitespace-pre-wrap text-[13px] text-slate">{e.note}</p>
        ) : e.old_value !== null && e.new_value !== null && e.event_type !== "reopened" ? (
          <p className="mt-0.5 text-[13px] text-slate">
            <span className="text-muted-foreground line-through decoration-muted-foreground/40">
              {e.old_value}
            </span>{" "}
            <ArrowRight className="mx-0.5 inline size-3" />{" "}
            <span className="font-medium text-navy">{e.new_value}</span>
          </p>
        ) : (
          <p className="mt-0.5 text-[13px] text-slate">{e.description}</p>
        )}
        {showTask && <p className="meta mt-0.5 truncate">{e.task_title}</p>}
        <p className="meta mt-0.5">
          {fmtDateTime(e.at)} · {e.actor_name}
        </p>
      </div>
    </li>
  );
}
const labelFor = (t: EventType) =>
  ({
    created: "Created",
    field_changed: "Edited",
    status_changed: "Status changed",
    closed: "Closed",
    reopened: "Reopened",
    progress_added: "Progress update",
    deleted: "Deleted",
    imported: "Imported",
  })[t];

export function Timeline({ items, showTask }: { items: FeedItem[]; showTask?: boolean }) {
  if (!items.length)
    return <p className="py-6 text-center text-sm text-muted-foreground">No activity yet.</p>;
  return (
    <ul className="relative before:absolute before:bottom-2 before:left-3 before:top-2 before:w-px before:bg-border">
      {items.map((e) => (
        <TimelineItem key={e.id} e={e} showTask={showTask} />
      ))}
    </ul>
  );
}
