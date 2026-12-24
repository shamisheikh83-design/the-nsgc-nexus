import { z } from "zod";
import { addDays, todayPK } from "./dates";
import type { DashFilters } from "./queries";
import type { BandKey, Flag, SortKey, TaskFilters } from "./types";

const str = z
  .any()
  .transform((v) => (v === null || v === undefined || v === "" ? undefined : String(v)))
  .optional();
const bool = z
  .any()
  .transform((v) => (v === true || v === 1 || v === "1" || v === "true" ? true : undefined))
  .optional();
const num = z
  .any()
  .transform((v) => {
    const n = Number(v);
    return v === undefined || v === "" || !Number.isFinite(n) ? undefined : n;
  })
  .optional();

export const listSearchSchema = z.object({
  q: str,
  state: str,
  status: str,
  cat: str,
  co: str,
  proj: str,
  who: str,
  pri: str,
  flag: str,
  rt: str,
  band: str,
  stale: bool,
  long: bool,
  dueFrom: str,
  dueTo: str,
  rFrom: str,
  rTo: str,
  cFrom: str,
  cTo: str,
  cdays: num,
  sort: str,
  dir: str,
  page: num,
});
export type ListSearch = z.output<typeof listSearchSchema>;
export function parseListSearch(s: Record<string, unknown>): ListSearch {
  const r = listSearchSchema.safeParse(s);
  return r.success ? r.data : {};
}

export function searchToFilters(s: ListSearch): TaskFilters {
  return {
    q: s.q,
    state: (s.state as TaskFilters["state"]) ?? "open",
    statusIds: s.status ? s.status.split(",") : undefined,
    categoryId: s.cat,
    companyId: s.co,
    projectId: s.proj,
    assigneeId: s.who,
    priorityId: s.pri,
    flag: s.flag as Flag | undefined,
    responsibleToId: s.rt,
    band: s.band as BandKey | undefined,
    stale: s.stale,
    longPending: s.long,
    dueFrom: s.dueFrom,
    dueTo: s.dueTo,
    raisedFrom: s.rFrom,
    raisedTo: s.rTo,
    closedFrom: s.cFrom,
    closedTo: s.cTo,
    closedWithinDays: s.cdays,
  };
}
export function filtersToSearch(f: TaskFilters): ListSearch {
  const o: ListSearch = {};
  if (f.q) o.q = f.q;
  if (f.state) o.state = f.state;
  if (f.statusIds?.length) o.status = f.statusIds.join(",");
  if (f.categoryId) o.cat = f.categoryId;
  if (f.companyId) o.co = f.companyId;
  if (f.projectId) o.proj = f.projectId;
  if (f.assigneeId) o.who = f.assigneeId;
  if (f.priorityId) o.pri = f.priorityId;
  if (f.flag) o.flag = f.flag;
  if (f.responsibleToId) o.rt = f.responsibleToId;
  if (f.band) o.band = f.band;
  if (f.stale) o.stale = true;
  if (f.longPending) o.long = true;
  if (f.dueFrom) o.dueFrom = f.dueFrom;
  if (f.dueTo) o.dueTo = f.dueTo;
  if (f.raisedFrom) o.rFrom = f.raisedFrom;
  if (f.raisedTo) o.rTo = f.raisedTo;
  if (f.closedFrom) o.cFrom = f.closedFrom;
  if (f.closedTo) o.cTo = f.closedTo;
  if (f.closedWithinDays !== undefined) o.cdays = f.closedWithinDays;
  return o;
}
/** Merge dashboard filters + a KPI's own filter into a task-list search (so row counts match the number clicked). */
export function dashLink(df: DashFilters, extra: TaskFilters): ListSearch {
  const f: TaskFilters = {
    companyId: df.companyId,
    assigneeId: df.assigneeId,
    categoryId: df.categoryId,
    priorityId: df.priorityId,
    statusIds: df.statusIds?.length ? df.statusIds : undefined,
    ...extra,
  };
  const field = df.dateField ?? "raised";
  if (df.from || df.to) {
    if (field === "raised") {
      f.raisedFrom = df.from;
      f.raisedTo = df.to;
    }
    if (field === "due") {
      f.dueFrom = df.from;
      f.dueTo = df.to;
    }
    if (field === "closed") {
      f.closedFrom = df.from;
      f.closedTo = df.to;
    }
  }
  return filtersToSearch(f);
}

export const dashSearchSchema = z.object({
  co: str,
  who: str,
  cat: str,
  pri: str,
  status: str,
  df: str,
  from: str,
  to: str,
  /** open the dashboard in move-and-resize mode (linked from Settings > Appearance) */
  edit: bool,
});
export type DashSearch = z.output<typeof dashSearchSchema>;
export function parseDashSearch(s: Record<string, unknown>): DashSearch {
  const r = dashSearchSchema.safeParse(s);
  return r.success ? r.data : {};
}
export const dashFromSearch = (s: DashSearch): DashFilters => ({
  companyId: s.co,
  assigneeId: s.who,
  categoryId: s.cat,
  priorityId: s.pri,
  statusIds: s.status ? s.status.split(",") : undefined,
  dateField: (s.df as DashFilters["dateField"]) ?? "raised",
  from: s.from,
  to: s.to,
});

export const SORT_KEYS: SortKey[] = [
  "default",
  "code",
  "title",
  "category",
  "company",
  "assignee",
  "priority",
  "status",
  "due",
  "days",
  "latest",
  "raised",
];
export const DUE_CHIPS = () => {
  const t = todayPK();
  const [y, m] = t.split("-").map(Number);
  const eom = new Date(Date.UTC(y!, m!, 0)).toISOString().slice(0, 10);
  return [
    { label: "Today", value: t },
    { label: "Tomorrow", value: addDays(t, 1) },
    { label: "+3 days", value: addDays(t, 3) },
    { label: "Next week", value: addDays(t, 7) },
    { label: "End of month", value: eom },
  ];
};
