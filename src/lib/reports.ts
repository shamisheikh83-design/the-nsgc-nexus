import type { Row } from "./pms";

/** Sent, and waiting for the person who has it. */
export const WAITING = ["submitted", "forwarded", "rerouted", "updated"];
/** Not sent yet, or back with the writer: the writer may still save and send it. */
const WITH_WRITER = ["draft", "saved", "reverted"];
const DONE = ["approved", "closed"];

export const isWaiting = (r: Row) => WAITING.includes(String(r.status));
export const isDone = (r: Row) => DONE.includes(String(r.status));

/** Who has the report now: nobody once it is closed. */
export const holderOf = (r: Row): string | null =>
  isWaiting(r)
    ? ((r.reviewer_id as string | null) ?? null)
    : WITH_WRITER.includes(String(r.status))
      ? String(r.author_id)
      : null;

export interface ReportRights {
  /** has the report and acts on it: Read, Forwarded, Updated, Approve, Reroute, Send back */
  act: boolean;
  /** opens the form: the writer until it is closed, and the person who has it */
  edit: boolean;
  /** an admin may pass it on when the person who has it is away */
  passOn: boolean;
  informed: boolean;
  remark: boolean;
  reopen: boolean;
}
/** The same rules as the database's save_report and report_action. */
export function reportRights(
  r: Row,
  me: { id?: string; role?: string; access?: string },
): ReportRights {
  const author = r.author_id === me.id;
  const guest = me.role === "guest";
  const act = !guest && !author && isWaiting(r) && r.reviewer_id === me.id;
  return {
    act,
    edit: !guest && !isDone(r) && (author || act),
    passOn: !act && !author && isWaiting(r) && me.role === "admin",
    informed: ((r.informed_ids as string[] | null) ?? []).includes(me.id ?? ""),
    remark: !guest && !isDone(r) && r.status !== "draft",
    reopen: isDone(r) && ((author && !guest) || me.access === "super_user"),
  };
}

/** The ways to save: a new or unsent report can be sent, one that is on its way can only be updated. */
export function saveButtons(r: Row | null): { key: "draft" | "save" | "update"; label: string }[] {
  if (!r)
    return [
      { key: "draft", label: "Save Draft" },
      { key: "save", label: "Save" },
    ];
  return isWaiting(r)
    ? [{ key: "update", label: "Update" }]
    : [
        { key: "update", label: "Update" },
        { key: "save", label: "Save" },
      ];
}

/** When an informed person marked the report as seen since it last changed. */
export const seenAt = (history: Row[], member: string, changed: unknown) =>
  history
    .filter(
      (h) =>
        h.action === "seen" &&
        h.actor_id === member &&
        Date.parse(String(h.at)) >= Date.parse(String(changed)),
    )
    .map((h) => String(h.at))
    .pop() ?? null;

export const ACTION_LABEL: Record<string, string> = {
  saved: "Saved",
  submitted: "Sent",
  forwarded: "Forwarded",
  rerouted: "Rerouted",
  updated: "Updated",
  reverted: "Sent back",
  approved: "Approved",
  read: "Read and closed",
  seen: "Seen",
  remark: "Remarks",
  reopened: "Reopened",
};
