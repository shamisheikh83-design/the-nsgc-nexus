import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fmtDateTime } from "@/lib/dates";
import { usePms, useSave } from "@/lib/pms";
import { modelName, nearLimit, type ModelUse } from "@/lib/voice";

const STUDIO = "https://aistudio.google.com/rate-limit";
/** Use of each Gemini model, the last one used first. The minute counts change by themselves, so ask again every 15 seconds. */
export const useModels = () =>
  usePms<ModelUse[]>(["voice-ai-models"], (sb) => sb.rpc("voice_ai_models"), true, 15_000);

const none = (model: string): ModelUse => ({
  model,
  rpm: null,
  tpm: null,
  rpd: null,
  minute: 0,
  tokens: 0,
  day: 0,
  last_at: null,
  full_at: null,
});
/** What was used, then the models the service will try that have no use or limits yet. */
export const withUnused = (used: ModelUse[], tried: string[]) => [
  ...used,
  ...tried
    .filter((m) => !m.endsWith("-latest") && !used.some((u) => u.model === m))
    .map((m) => none(m)),
];

const n = (x: number) => x.toLocaleString("en");
const COLOUR = { ok: "var(--color-st-blue)", near: "#d99a35", full: "var(--color-st-red)" };

function Meter({
  label,
  short,
  used,
  limit,
}: {
  label: string;
  short: string;
  used: number;
  limit: number | null;
}) {
  const state = nearLimit(used, limit);
  return (
    <div className="min-w-0">
      <dt className="meta">
        {label} <abbr title={label}>({short})</abbr>
      </dt>
      <dd className="tnum text-[14px] font-medium">
        {n(used)}
        {limit ? ` of ${n(limit)}` : <span className="meta"> · limit not set</span>}
        {state !== "ok" && (
          <span className="ml-1.5 text-[12px]" style={{ color: COLOUR[state] }}>
            {state === "full" ? "Limit reached" : "Near the limit"}
          </span>
        )}
        {limit && (
          <span aria-hidden className="mt-1 block h-1 overflow-hidden rounded-full bg-light-grey">
            <span
              className="block h-full rounded-full"
              style={{
                width: `${Math.min(100, (used / limit) * 100)}%`,
                background: COLOUR[state],
              }}
            />
          </span>
        )}
      </dd>
    </div>
  );
}
function Meters({ m }: { m: ModelUse }) {
  return (
    <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-3">
      <Meter label="Requests per minute" short="RPM" used={m.minute} limit={m.rpm} />
      <Meter label="Tokens per minute" short="TPM" used={m.tokens} limit={m.tpm} />
      <Meter label="Requests per day" short="RPD" used={m.day} limit={m.rpd} />
    </dl>
  );
}
const Refusal = ({ m }: { m: ModelUse }) =>
  m.full_at ? (
    <p className="text-[12.5px] text-st-red">
      Google last said this model's limit was reached: {fmtDateTime(m.full_at)}
    </p>
  ) : null;

/** Voice page: the model that wrote the last message, and how close it is to Google's limits. */
export function ModelStrip({ tried, paid }: { tried: string[]; paid: boolean }) {
  const q = useModels();
  if (!q.data) return null;
  const m = q.data.find((x) => x.last_at) ?? withUnused(q.data, tried)[0];
  if (!m) return null;
  return (
    <section aria-label="Gemini limits" className="card-surface space-y-2 px-4 py-3">
      <p className="text-[13.5px]">
        <span className="font-semibold">{modelName(m.model)}</span>{" "}
        <span className="meta">
          {paid ? "Paid" : "Free"} · {m.last_at ? "used for the last transcription" : "used first"}
        </span>
      </p>
      <Meters m={m} />
      <Refusal m={m} />
    </section>
  );
}

function LimitForm({ m, onDone }: { m: ModelUse; onDone: () => void }) {
  const { run, busy } = useSave();
  const [v, setV] = useState([m.rpm, m.tpm, m.rpd].map((x) => (x === null ? "" : String(x))));
  const max = [1_000_000, 2_000_000_000, 100_000_000];
  const num = v.map((x) => (x.trim() ? Number(x) : null));
  const good = num.every((x, i) => x === null || (Number.isInteger(x) && x >= 1 && x <= max[i]!));
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!good) return;
        void run(
          (sb) =>
            sb.rpc("voice_ai_set_limits", {
              p_model: m.model,
              p_rpm: num[0],
              p_tpm: num[1],
              p_rpd: num[2],
            }),
          "Limits saved",
        ).then((ok) => ok && onDone());
      }}
    >
      {["RPM", "TPM", "RPD"].map((k, i) => (
        <label key={k} className="text-[13px] font-medium text-slate">
          {k}
          <Input
            type="number"
            min={1}
            max={max[i]}
            value={v[i]}
            placeholder="Not set"
            aria-label={`${k} limit for ${modelName(m.model)}`}
            onChange={(e) => setV(v.map((x, j) => (j === i ? e.target.value : x)))}
            className="mt-1 w-32 max-md:min-h-11"
          />
        </label>
      ))}
      <Button type="submit" variant="outline" disabled={busy || !good} className="max-md:min-h-11">
        Save limits
      </Button>
      <Button type="button" variant="ghost" onClick={onDone} className="max-md:min-h-11">
        Cancel
      </Button>
    </form>
  );
}

/** Settings, Voice & AI: every model, and where a Super User types Google's limits. */
export function ModelLimits({ tried, canEdit }: { tried: string[]; canEdit: boolean }) {
  const q = useModels();
  const [edit, setEdit] = useState<string | null>(null);
  const all = withUnused(q.data ?? [], tried);
  return (
    <section aria-label="Gemini models and limits" className="card-surface space-y-3 p-4">
      <h2 className="text-[15px] font-semibold">Gemini models and limits</h2>
      <p className="meta">
        If a model is busy or at its limit, the next one is tried. Each has its own limits.
      </p>
      {q.isError && <p className="text-[13px] text-st-red">Could not load the limits.</p>}
      <ul className="divide-y">
        {all.map((m) => (
          <li key={m.model} className="space-y-2 py-3 first:pt-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[14px] font-medium">{modelName(m.model)}</h3>
              <span className="meta">
                {m.last_at ? `Last used ${fmtDateTime(m.last_at)}` : "Not used lately"}
              </span>
              {canEdit && edit !== m.model && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="ml-auto max-md:min-h-11"
                  aria-label={`Set limits for ${modelName(m.model)}`}
                  onClick={() => setEdit(m.model)}
                >
                  Set limits
                </Button>
              )}
            </div>
            {edit === m.model ? <LimitForm m={m} onDone={() => setEdit(null)} /> : <Meters m={m} />}
            <Refusal m={m} />
          </li>
        ))}
      </ul>
      <p className="meta">
        Google does not give its limits to apps, so a Super User copies them from{" "}
        <a href={STUDIO} target="_blank" rel="noreferrer" className="text-st-blue hover:underline">
          Google AI Studio ↗
        </a>
        . Only use in this app is counted. The minute counts cover the last 60 seconds, and Google's
        day starts at {pacificMidnight()} your time.
      </p>
    </section>
  );
}
/** Midnight in California, shown on this device's clock. */
function pacificMidnight() {
  const now = new Date();
  const h = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Los_Angeles",
      hour: "numeric",
      hourCycle: "h23",
    }).format(now),
  );
  const hour = 3_600_000;
  const at = new Date(Math.floor(now.getTime() / hour) * hour + (24 - h) * hour);
  return at.toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" });
}
