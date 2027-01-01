import { at } from "./base";

/** Everything the monitor shows. Limits are those of the free plans; a Super User can change them. */
export interface QuotaDef {
  key: string;
  label: string;
  limit: number;
  unit: "bytes" | "count";
  monthly?: boolean;
  note?: string;
  /** the app can't read this one: the number is on this page */
  page?: string;
}
const GB = 1024 ** 3;
const MB = 1024 ** 2;
const SUPABASE_USAGE = "https://supabase.com/dashboard/org/_/usage";
export const SUPABASE_QUOTAS: QuotaDef[] = [
  { key: "database", label: "Database size", limit: 500 * MB, unit: "bytes" },
  { key: "files", label: "File storage", limit: GB, unit: "bytes" },
  {
    key: "people",
    label: "People signing in",
    limit: 50_000,
    unit: "count",
    monthly: true,
    note: "People who used the app this month",
  },
  {
    key: "calls",
    label: "Voice to text calls",
    limit: 500_000,
    unit: "count",
    monthly: true,
    note: "Edge Function calls made by Voice. Creating a login adds a few more",
  },
  {
    key: "messages",
    label: "Realtime messages",
    limit: 2_000_000,
    unit: "count",
    monthly: true,
    note: "Nexus does not use Realtime, so none are used",
  },
  {
    key: "transfer",
    label: "Data transfer",
    limit: 5 * GB,
    unit: "bytes",
    monthly: true,
    page: SUPABASE_USAGE,
  },
];
export const GITHUB_QUOTAS: QuotaDef[] = [
  { key: "site", label: "Website size", limit: GB, unit: "bytes" },
  {
    key: "code",
    label: "Code storage",
    limit: GB,
    unit: "bytes",
    note: "A recommended limit. It grows with every published version",
  },
  {
    key: "visits",
    label: "Visitor data",
    limit: 100 * GB,
    unit: "bytes",
    monthly: true,
    note: "GitHub shows no number for this; it writes to the owner when it is too high",
  },
];
export const ALL_QUOTAS = [...SUPABASE_QUOTAS, ...GITHUB_QUOTAS];

export const showAmount = (n: number, unit: QuotaDef["unit"]) => {
  if (unit === "count") return n.toLocaleString("en-US");
  if (n >= GB) return `${+(n / GB).toFixed(n >= 10 * GB ? 0 : 1)} GB`;
  return n >= 10 * MB ? `${Math.round(n / MB)} MB` : `${+(n / MB).toFixed(1)} MB`;
};
export type Level = "ok" | "high" | "full";
export const quotaLevel = (used: number, limit: number): Level =>
  used >= limit * 0.9 ? "full" : used >= limit * 0.7 ? "high" : "ok";
/** 0.4 shows as "under 1%", not as nothing */
export const quotaPercent = (used: number, limit: number) => {
  const p = (used / limit) * 100;
  return used > 0 && p < 1 ? "under 1%" : `${Math.round(p)}%`;
};
export const limitOf = (d: QuotaDef, own: Record<string, number> | undefined) =>
  own?.[d.key] && own[d.key]! > 0 ? own[d.key]! : d.limit;

/** Used amounts that are above 70% or 90% of their limit. */
export const quotaWarnings = (
  used: Record<string, number | null | undefined>,
  own: Record<string, number> | undefined,
) =>
  ALL_QUOTAS.flatMap((d) => {
    const n = used[d.key];
    if (n === null || n === undefined) return [];
    const limit = limitOf(d, own);
    const level = quotaLevel(n, limit);
    return level === "ok"
      ? []
      : [
          {
            key: d.key,
            level: level === "full" ? 90 : 70,
            text: `${d.label}: ${showAmount(n, d.unit)} of ${showAmount(limit, d.unit)} (${quotaPercent(n, limit)})`,
          },
        ];
  });

/** What the database's quota_info() answers. */
export interface SupabaseUse {
  database_bytes: number;
  files_bytes: number;
  people: number;
  voice_calls: number;
}
export const usedFrom = (
  s: SupabaseUse | undefined,
  g: GithubUse | undefined,
): Record<string, number | null> => ({
  database: s?.database_bytes ?? null,
  files: s?.files_bytes ?? null,
  people: s?.people ?? null,
  calls: s?.voice_calls ?? null,
  messages: s ? 0 : null,
  transfer: null,
  site: g?.site ?? null,
  code: g?.code ?? null,
  visits: null,
});

export interface GithubUse {
  site: number | null;
  code: number | null;
  published: number | null;
}
/** Public numbers, read without any key: the size of the site is written down when it is published. */
export async function githubUse(today: string): Promise<GithubUse> {
  const none: GithubUse = { site: null, code: null, published: null };
  try {
    const own = (await (await fetch(at("/site-info.json"))).json()) as {
      bytes: number;
      repo: string;
    };
    const api = `https://api.github.com/repos/${own.repo}`;
    const [repo, runs] = await Promise.all([
      fetch(api).then((r) => (r.ok ? r.json() : null)),
      fetch(
        `${api}/actions/runs?status=success&per_page=1&created=${encodeURIComponent(`>=${today.slice(0, 7)}-01`)}`,
      ).then((r) => (r.ok ? r.json() : null)),
    ]);
    return {
      site: own.bytes,
      code: repo ? (repo as { size: number }).size * 1024 : null,
      published: runs ? (runs as { total_count: number }).total_count : null,
    };
  } catch {
    return none;
  }
}
