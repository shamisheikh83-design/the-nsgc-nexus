import type { Row } from "./pms";

export type Style = "mix" | "roman" | "english";
export const STYLES: { value: Style; label: string; example: string }[] = [
  {
    value: "mix",
    label: "Mix",
    example: "As spoken, English words stay English: “Kal tak stock report send kar dein”",
  },
  { value: "roman", label: "Roman Urdu", example: "“Kal tak maal ki report bhej dein”" },
  { value: "english", label: "English", example: "“Please send the stock report by tomorrow”" },
];
type Styled = Record<Style, string>;
export interface Draft {
  title: Styled;
  details: Styled;
  due_date: string | null;
  assignee: string | null;
}

/** Title and details for the task form. `whole`: use the full (corrected) text as the details. */
export function taskFromText(text: string, d: Draft | null, style: Style, whole: boolean) {
  const words = text.trim();
  const first = words.split(/(?<=[.!?])\s|\n/)[0]!.trim();
  const short = first.length > 80 ? first.slice(0, 80).replace(/\s+\S*$/, "") + "…" : first;
  return {
    title: d?.title[style] || short,
    details: whole ? words : d?.details[style] || d?.title[style] || words,
  };
}

/** The team member a spoken name means, only when exactly one fits. */
export function whoIs(name: string | null | undefined, people: { value: string; label: string }[]) {
  const parts = (s: string) =>
    s
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean);
  const said = parts(name ?? "").filter(
    (w) => !["sir", "mr", "ms", "mrs", "miss", "madam", "bhai", "sahib", "sahab"].includes(w),
  );
  if (!said.length) return undefined;
  const hit = people.filter((p) => said.every((w) => parts(p.label).includes(w)));
  return hit.length === 1 ? hit[0]!.value : undefined;
}

/** A recording sent to several people is one message each; show the sender one line for all of them. */
export function groupSent(rows: Row[], me: string | null | undefined): Row[][] {
  const out: Row[][] = [];
  const byRecording = new Map<string, Row[]>();
  for (const v of rows) {
    const key = me && v.sender_id === me ? String(v.audio_path) : null;
    const seen = key ? byRecording.get(key) : undefined;
    if (seen) {
      seen.push(v);
      continue;
    }
    const g = [v];
    if (key) byRecording.set(key, g);
    out.push(g);
  }
  return out;
}

/** "Ali", "Ali and Sara", "Ali, Sara and 3 more" */
export function sentTo(names: string[]): string {
  if (names.length < 3) return names.join(" and ");
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`;
}

/** Use of one Gemini model, and Google's limits for it when a Super User has typed them in. */
export interface ModelUse {
  model: string;
  rpm: number | null;
  tpm: number | null;
  rpd: number | null;
  minute: number;
  tokens: number;
  day: number;
  last_at: string | null;
  full_at: string | null;
}
export const modelName = (id: string) =>
  id
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
/** Amber from 80% of a limit, red when it is reached. */
export const nearLimit = (used: number, limit: number | null): "ok" | "near" | "full" =>
  !limit || used < limit * 0.8 ? "ok" : used < limit ? "near" : "full";
