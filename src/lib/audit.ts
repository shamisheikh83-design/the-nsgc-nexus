import type { AuditEntry } from "./types";

/** the app writes "create", the database itself "insert": to a reader both are "Added" */
const SAME: Record<string, string> = { create: "insert" };
const LABEL: Record<string, string> = {
  insert: "Added",
  update: "Changed",
  delete: "Deleted",
  reorder: "Reordered",
};
const keyOf = (a: string) => SAME[a] ?? a;
const tidy = (s: string) => {
  const t = s.replace(/_/g, " ").trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
};
export const auditActionLabel = (a: string) => LABEL[keyOf(a)] ?? tidy(a);
export const auditEntity = tidy;

/** The actions that occur, for the filter; the chosen one stays in the list even when nothing matches it now. */
export const auditActions = (rows: Pick<AuditEntry, "action">[], chosen = "") =>
  [...new Set([...rows.map((r) => keyOf(r.action)), ...(chosen ? [chosen] : [])])].sort((a, b) =>
    auditActionLabel(a).localeCompare(auditActionLabel(b)),
  );

export const filterAudit = <T extends Pick<AuditEntry, "action" | "actor_id">>(
  rows: T[],
  f: { who?: string; action?: string },
) =>
  rows.filter(
    (r) =>
      (!f.who || (f.who === "system" ? !r.actor_id : r.actor_id === f.who)) &&
      (!f.action || keyOf(r.action) === f.action),
  );

/** The app's day is a Pakistan day: from its first moment to just before the next day's. */
export const auditRange = (f: { from?: string | null; to?: string | null }) => ({
  since: f.from ? new Date(`${f.from}T00:00:00+05:00`).toISOString() : null,
  before: f.to ? new Date(Date.parse(`${f.to}T00:00:00+05:00`) + 864e5).toISOString() : null,
});

export function auditChange(a: Pick<AuditEntry, "old_value" | "new_value">) {
  const nv = a.new_value as Record<string, unknown> | null;
  const ov = a.old_value as Record<string, unknown> | null;
  const name = String(nv?.name ?? nv?.full_name ?? ov?.name ?? ov?.full_name ?? "");
  const show = (v: unknown) =>
    v === null || v === undefined || v === ""
      ? "—"
      : typeof v === "object"
        ? JSON.stringify(v)
        : String(v);
  const diff =
    nv && ov && typeof nv === "object"
      ? Object.keys(nv)
          .filter((k) => JSON.stringify(nv[k]) !== JSON.stringify(ov[k]))
          .map((k) => `${k}: ${show(ov[k])} → ${show(nv[k])}`)
          .join("; ")
      : "";
  return [name, diff].filter(Boolean).join(" · ");
}
