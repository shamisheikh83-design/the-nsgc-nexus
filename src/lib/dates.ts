// Business timezone: every "today" in the app and in SQL is the date in Asia/Karachi.
export const TZ = "Asia/Karachi";
const DAY = 86400000;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

let clock: () => Date = () => new Date();
/** Test hook: freeze or shift "now". */
export function setClock(fn: (() => Date) | null) {
  clock = fn ?? (() => new Date());
}
export const nowDate = () => clock();
export const nowISO = () => clock().toISOString();

const dateFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** yyyy-MM-dd for the given instant, in Asia/Karachi. */
export function dateInPK(d: Date | string): string {
  return dateFmt.format(typeof d === "string" ? new Date(d) : d);
}
export const todayPK = () => dateInPK(clock());

function utc(d: string) {
  const [y, m, dd] = d.slice(0, 10).split("-").map(Number);
  return Date.UTC(y, m - 1, dd);
}
/** a - b in whole days (both yyyy-MM-dd). */
export const diffDays = (a: string, b: string) => Math.round((utc(a) - utc(b)) / DAY);
export const addDays = (d: string, n: number) =>
  new Date(utc(d) + n * DAY).toISOString().slice(0, 10);
export const startOfMonth = (d: string) => d.slice(0, 8) + "01";
export function endOfMonth(d: string) {
  const [y, m] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}
export function addMonths(d: string, n: number) {
  const [y, m, dd] = d.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(dd, last)))
    .toISOString()
    .slice(0, 10);
}
/** 0 = Monday … 6 = Sunday */
export const weekdayMon = (d: string) => (new Date(utc(d)).getUTCDay() + 6) % 7;
export const startOfWeek = (d: string) => addDays(d, -weekdayMon(d));

/** DD-MMM-YYYY */
export function fmtDate(d?: string | null): string {
  if (!d) return "—";
  const [y, m, dd] = d.slice(0, 10).split("-");
  return `${dd}-${MON[Number(m) - 1]}-${y}`;
}
const timeFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});
/** DD-MMM-YYYY, hh:mm a  (Asia/Karachi) */
export function fmtDateTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return `${fmtDate(dateInPK(d))}, ${timeFmt.format(d)}`;
}
export const monthLabel = (d: string) => `${MON[Number(d.slice(5, 7)) - 1]}-${d.slice(0, 4)}`;
export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** Parse an Excel/CSV date cell. Ambiguous dates are read day-first. Returns yyyy-MM-dd or null. */
export function parseFlexibleDate(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (v instanceof Date) {
    if (isNaN(v.getTime())) return null;
    // SheetJS cellDates yields local-midnight-ish dates; use UTC parts + 12h guard
    const t = new Date(v.getTime() + 12 * 3600 * 1000);
    return t.toISOString().slice(0, 10);
  }
  if (typeof v === "number") {
    if (v > 20000 && v < 80000)
      return new Date(Date.UTC(1899, 11, 30) + Math.round(v) * DAY).toISOString().slice(0, 10);
    return null;
  }
  const s = String(v).trim();
  if (!s) return null;
  if (/^\d{5}(\.\d+)?$/.test(s)) return parseFlexibleDate(Number(s));
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) return build(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/.exec(s);
  if (m) return build(fullYear(+m[3]), +m[2], +m[1]);
  m = /^(\d{1,2})[\s/.-]([A-Za-z]{3,9})[\s/.,-]+(\d{2,4})/.exec(s);
  if (m) {
    const mi = MON.findIndex((x) => m![2].slice(0, 3).toLowerCase() === x.toLowerCase());
    if (mi >= 0) return build(fullYear(+m[3]), mi + 1, +m[1]);
  }
  return null;
}
const fullYear = (y: number) => (y < 100 ? (y < 70 ? 2000 + y : 1900 + y) : y);
function build(y: number, m: number, d: number): string | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCMonth() !== m - 1) return null;
  return t.toISOString().slice(0, 10);
}
