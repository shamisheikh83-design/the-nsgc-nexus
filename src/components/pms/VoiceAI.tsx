import { FunctionRegion } from "@supabase/supabase-js";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useActions } from "@/components/app/actions";
import { Pill, Segmented } from "@/components/app/bits";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ModelLimits, ModelStrip } from "@/components/pms/GeminiLimits";
import { usePeople } from "@/components/pms/kit";
import { fmtDate } from "@/lib/dates";
import { MoreHorizontal, Plus } from "@/lib/icons";
import { must, pmsClient, usePms, useSave, type Row } from "@/lib/pms";
import { useSession } from "@/lib/session";
import { canCreateTasks } from "@/lib/types";
import { STYLES, taskFromText, whoIs, type Draft, type Style } from "@/lib/voice";
import { recordingToWav } from "@/lib/wav";

export const PAID_LINK = "https://ai.google.dev/gemini-api/docs/billing";
const KEY_LINK = "https://aistudio.google.com/apikey";
const LIMITS_LINK = "https://ai.google.dev/gemini-api/docs/rate-limits";

export interface AiInfo {
  plan: "free" | "paid";
  limit: number;
  mine: number;
  today: number;
  month: { used: number; seconds: number; tokens: number };
  people: { name: string; today: number; month: number; seconds: number }[] | null;
}
export const useAiInfo = () => usePms<AiInfo>(["voice-ai"], (sb) => sb.rpc("voice_ai_info"));

async function call(body: Record<string, unknown>) {
  const { data, error } = await (
    await pmsClient()
  ).functions.invoke("voice-text", {
    region: FunctionRegion.ApSoutheast1, // Singapore, like the database; otherwise the nearest place runs it
    body,
  });
  if (!error) return data as { ready?: boolean; ok?: boolean; models?: string[] };
  const said = await (error.context as Response | undefined)?.json?.().catch(() => null);
  throw Object.assign(
    new Error(said?.error ?? "Could not reach the transcription service. Please try again."),
    { code: said?.code as string | undefined },
  );
}

/** Is the key there, and which models does the service try? */
const useService = () =>
  useQuery({
    queryKey: ["voice-service"],
    queryFn: () => call({ action: "status" }),
    staleTime: 600_000,
    retry: false,
  });
/** Voice page: Google's limits for the model in use. */
export function VoiceLimits() {
  const s = useService().data;
  const info = useAiInfo().data;
  if (!s?.ready || !info) return null;
  return <ModelStrip tried={s.models ?? []} paid={info.plan === "paid"} />;
}

const STYLE_KEY = "nx.voice.style";
const savedStyle = (): Style => {
  const s = localStorage.getItem(STYLE_KEY);
  return STYLES.some((x) => x.value === s) ? (s as Style) : "mix";
};

/** Three dots in the Voice tab: plan, use, settings and the paid version. */
export function VoiceMenu() {
  const info = useAiInfo().data;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Transcription plan and usage"
          className="max-md:size-11"
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>
          Transcription: Gemini {info?.plan === "paid" ? "Paid" : "Free"}
        </DropdownMenuLabel>
        {info && (
          <div className="meta space-y-0.5 px-2 pb-2">
            <p>
              You, today: {info.mine} of {info.limit}
            </p>
            <p>Team, today: {info.today}</p>
            <p>Team, this month: {info.month.used}</p>
          </div>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/settings" hash="voice">
            Usage and settings
          </Link>
        </DropdownMenuItem>
        {info?.plan !== "paid" && (
          <DropdownMenuItem asChild>
            <a href={PAID_LINK} target="_blank" rel="noreferrer">
              Get Gemini Paid ↗
            </a>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Choose the style, read what happens to the recording, then transcribe. */
export function TranscribeButton({ v }: { v: Row }) {
  const qc = useQueryClient();
  const info = useAiInfo().data;
  const [open, setOpen] = useState(false);
  const [style, setStyle] = useState<Style>(savedStyle);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    setBusy(true);
    setErr(null);
    localStorage.setItem(STYLE_KEY, style);
    try {
      try {
        await call({ id: v.id });
      } catch (e) {
        if ((e as { code?: string }).code !== "wav") throw e;
        // This phone's recording format was not accepted: send it again as plain WAV.
        const sb = await pmsClient();
        const blob = await must<Blob>(sb.storage.from("voice").download(String(v.audio_path)));
        await call({ id: v.id, wav: await recordingToWav(blob) });
      }
      setOpen(false);
      await qc.invalidateQueries({ queryKey: ["pms"] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not transcribe. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          setErr(null);
          setStyle(savedStyle());
          setOpen(true);
        }}
      >
        Transcribe
      </Button>
      <Dialog open={open} onOpenChange={(o) => !busy && setOpen(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Transcribe this message</DialogTitle>
            <DialogDescription>
              Choose how the text is written. You can switch and correct it afterwards.
            </DialogDescription>
          </DialogHeader>
          <div role="radiogroup" aria-label="Text style" className="grid gap-2">
            {STYLES.map((s) => (
              <label
                key={s.value}
                className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 has-[:checked]:border-navy has-[:checked]:bg-light-grey"
              >
                <input
                  type="radio"
                  name="voice-style"
                  checked={style === s.value}
                  onChange={() => setStyle(s.value)}
                  className="mt-1 accent-[var(--navy)]"
                />
                <span>
                  <span className="block text-[14px] font-medium">{s.label}</span>
                  <span className="meta">{s.example}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="meta">
            The recording is sent to Google Gemini to be written down.{" "}
            {info?.plan === "paid"
              ? "On the paid plan, Google does not use it to improve its products."
              : "On the free plan, Google may use it to improve its products and its staff may review it, so don't transcribe anything confidential."}
            {info && ` You have used ${info.mine} of ${info.limit} today.`}
          </p>
          {err && (
            <p role="alert" className="text-[13px] text-st-red">
              {err}
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={busy} onClick={() => void go()}>
              {busy ? "Listening…" : "Transcribe"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

type Made = { draft: number | null; code: string; by?: string };
/** Tasks made from this recording, whoever made them. */
export function ConvertedTag({ v }: { v: Row }) {
  const people = usePeople();
  const made = (v.tasks ?? []) as Made[];
  if (!made.length) return null;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
      <Pill color="#26966f">Converted to Task{made.length > 1 ? ` (${made.length})` : ""}</Pill>
      {made.map((m) => (
        <Link
          key={m.code}
          to="/tasks/$code"
          params={{ code: m.code }}
          title={m.by ? `Made by ${people.name(m.by)}` : undefined}
          className="text-[13px] text-st-blue hover:underline"
        >
          {m.code}
        </Link>
      ))}
    </div>
  );
}

/** The text in the chosen style: correct it, copy it, or turn it into a task. */
export function VoiceText({ v }: { v: Row }) {
  const { scope } = useSession();
  const act = useActions();
  const people = usePeople();
  const { run } = useSave();
  const [style, setStyle] = useState<Style>(savedStyle);
  const words = (s: Style) => String((s === "mix" ? v.transcript : v[s]) ?? v.english ?? "");
  // corrections are kept per style while the page is open
  const [edits, setEdits] = useState<Partial<Record<Style, string>>>({});
  const text = edits[style] ?? words(style);
  const drafts = (v.drafts ?? []) as Draft[];
  const made = (v.tasks ?? []) as Made[];
  const mayAdd = canCreateTasks(scope);
  const make = (d: Draft | null, n: number | null) => {
    const t = taskFromText(text, d, style, n === null);
    act.newTask({
      title: t.title,
      details: t.details,
      dueDate: d?.due_date ?? undefined,
      assignedToId: whoIs(d?.assignee, people.options),
      source: "voice",
      onCreated: (code) =>
        void run((sb) => sb.rpc("voice_task_made", { p_id: v.id, p_draft: n, p_code: code })),
    });
  };
  return (
    <div className="w-full space-y-3 rounded-lg border p-3 text-[13.5px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented value={style} onChange={setStyle} options={STYLES} />
        <span className="meta">Written by AI. Check it before you use it.</span>
      </div>
      <Textarea
        aria-label="Transcribed text"
        rows={Math.min(8, Math.max(3, Math.ceil(text.length / 90)))}
        value={text}
        onChange={(e) => setEdits({ ...edits, [style]: e.target.value })}
      />
      <div className="flex flex-wrap items-center gap-2">
        {mayAdd && (
          <Button
            size="sm"
            disabled={!text.trim()}
            onClick={() => make(drafts.length === 1 ? drafts[0]! : null, null)}
            className="max-md:min-h-11"
          >
            <Plus />
            {made.length ? "Make another task" : "Make task"}
          </Button>
        )}
        <Button
          size="sm"
          variant="outline"
          className="max-md:min-h-11"
          onClick={() =>
            void navigator.clipboard.writeText(text).then(
              () => toast.success("Copied"),
              () => toast.error("Could not copy. Select the text and copy it."),
            )
          }
        >
          Copy text
        </Button>
        {edits[style] !== undefined && edits[style] !== words(style) && (
          <Button
            size="sm"
            variant="ghost"
            className="max-md:min-h-11"
            onClick={() => setEdits({ ...edits, [style]: undefined })}
          >
            Undo my changes
          </Button>
        )}
      </div>
      {drafts.length > 1 && (
        <div>
          <p className="font-medium">{drafts.length} tasks were heard in this message</p>
          <ul aria-label="Suggested tasks" className="divide-y">
            {drafts.map((d, n) => (
              <li key={n} className="flex flex-wrap items-center gap-3 py-2">
                <div className="min-w-40 flex-1">
                  <p>{d.title[style]}</p>
                  <p className="meta">
                    {[
                      d.assignee,
                      d.due_date && fmtDate(d.due_date),
                      made.find((m) => m.draft === n)?.code,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                {mayAdd && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="max-md:min-h-11"
                    onClick={() => make(d, n)}
                  >
                    <Plus />
                    {made.some((m) => m.draft === n) ? "Make again" : "Make task"}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

const Ext = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="text-st-blue hover:underline">
    {children} ↗
  </a>
);
const mins = (s: number) => `${Math.ceil(s / 60)} min`;

/** Settings, Voice & AI: plan, use, limit and how to switch to the paid plan. */
export function VoiceAiPanel() {
  const { scope } = useSession();
  const q = useAiInfo();
  const info = q.data;
  const { run, busy } = useSave();
  const service = useService();
  const ready = service.data ? !!service.data.ready : null;
  const [limit, setLimit] = useState("");
  const [confirm, setConfirm] = useState(false);
  const isSuper = scope?.access === "super_user";
  useEffect(() => {
    if (info) setLimit(String(info.limit));
  }, [info]);
  if (!info) return <p className="meta">{q.isError ? "Could not load the usage." : "Loading…"}</p>;
  const paid = info.plan === "paid";
  const save = (plan: string, n: number, done: string) =>
    run((sb) => sb.rpc("voice_ai_settings", { p_plan: plan, p_limit: n }), done);
  const n = Number(limit);
  const good = Number.isInteger(n) && n >= 1 && n <= 500;
  return (
    <div className="space-y-4">
      <section className="card-surface space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-[15px] font-semibold">Voice transcription</h2>
          <Pill color={paid ? "#26966f" : "#4388d6"}>{paid ? "Gemini Paid" : "Gemini Free"}</Pill>
          {ready !== null && (
            <Pill color={ready ? "#26966f" : "#d99a35"}>{ready ? "Ready" : "Key not added"}</Pill>
          )}
        </div>
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ["You, today", `${info.mine} of ${info.limit}`],
            ["Team, today", info.today],
            ["Team, this month", info.month.used],
            ["Audio, this month", mins(info.month.seconds)],
          ].map(([k, x]) => (
            <div key={k} className="rounded-lg border p-3">
              <dt className="meta">{k}</dt>
              <dd className="tnum text-[18px] font-semibold">{x}</dd>
            </div>
          ))}
        </dl>
        <p className="meta">
          This counts transcriptions made in this app ({info.month.tokens.toLocaleString("en")}{" "}
          tokens this month). About Google's own limits:{" "}
          <Ext href={LIMITS_LINK}>Google's limits</Ext>
        </p>
        <p className="meta">
          Recordings and text are stored in your database in Singapore. To write a message down,
          Google processes it on its own servers, and doesn't promise which country they are in.
        </p>
      </section>
      <ModelLimits tried={service.data?.models ?? []} canEdit={isSuper} />
      <section className="card-surface space-y-3 p-4">
        <h2 className="text-[15px] font-semibold">Free and paid</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b">
                <th className="py-2 pr-3 font-medium" />
                <th className="py-2 pr-3 font-medium">Free</th>
                <th className="py-2 font-medium">Paid</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {[
                ["Features in this app", "All", "All"],
                ["Google's daily limit", "Low, shared by the team", "Much higher"],
                ["Used to improve Google's products", "Yes", "No"],
                ["Google staff may review", "Yes", "Only to check misuse"],
                ["Cost", "None", "Billed by Google for use"],
              ].map((r) => (
                <tr key={r[0]}>
                  <th className="py-2 pr-3 font-normal text-slate">{r[0]}</th>
                  <td className="py-2 pr-3">{r[1]}</td>
                  <td className="py-2">{r[2]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!paid && (
          <ol className="list-decimal space-y-1 pl-5 text-[13px]">
            <li>
              Turn on billing for your Gemini key's project at Google:{" "}
              <Ext href={PAID_LINK}>Get Gemini Paid</Ext>
            </li>
            <li>Wait until Google shows billing as active. The same key keeps working.</li>
            <li>A Super User turns on the switch below. Nothing needs to be installed.</li>
          </ol>
        )}
        {isSuper && (
          <>
            <label className="flex min-h-11 items-center gap-3 text-[14px]">
              <Switch
                checked={paid}
                disabled={busy}
                aria-label="Paid plan is active"
                onCheckedChange={(on) =>
                  on ? setConfirm(true) : void save("free", info.limit, "Set to the free plan")
                }
              />
              Paid plan is active at Google
            </label>
            <form
              className="flex flex-wrap items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (good) void save(info.plan, n, "Daily limit saved");
              }}
            >
              <label className="text-[13px] font-medium text-slate">
                Transcriptions per person, per day
                <Input
                  type="number"
                  min={1}
                  max={500}
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                  className="mt-1 w-32 max-md:min-h-11"
                />
              </label>
              <Button
                type="submit"
                variant="outline"
                disabled={busy || !good || n === info.limit}
                className="max-md:min-h-11"
              >
                Save limit
              </Button>
            </form>
            {ready === false && (
              <p className="text-[13px]">
                To switch transcription on, make a key at{" "}
                <Ext href={KEY_LINK}>Google AI Studio</Ext> and save it in Supabase, Edge Functions,
                Secrets, with the name <b>GEMINI_API_KEY</b>. Never send the key to anyone.
              </p>
            )}
          </>
        )}
      </section>
      {info.people && info.people.length > 0 && (
        <section className="card-surface overflow-x-auto p-4">
          <h2 className="mb-2 text-[15px] font-semibold">By person, this month</h2>
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b">
                {["Name", "Today", "This month", "Audio"].map((h) => (
                  <th key={h} className="py-2 pr-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="tnum divide-y">
              {info.people.map((p) => (
                <tr key={p.name}>
                  <td className="py-2 pr-3">{p.name}</td>
                  <td className="py-2 pr-3">{p.today}</td>
                  <td className="py-2 pr-3">{p.month}</td>
                  <td className="py-2">{mins(p.seconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Is billing already active at Google?</DialogTitle>
            <DialogDescription>
              This switch doesn't buy anything. It tells your team that Google no longer uses their
              recordings, which is only true once Google shows billing as active for this key.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(false)}>
              Not yet
            </Button>
            <Button
              disabled={busy}
              onClick={() =>
                void save("paid", info.limit, "Paid plan is on").then(() => setConfirm(false))
              }
            >
              Yes, it's active
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
