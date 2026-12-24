import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useActions } from "@/components/app/actions";
import { Combobox } from "@/components/app/bits";
import { ConfirmDelete, Listing, ModulePage, usePeople } from "@/components/pms/kit";
import { fmtDate, fmtDateTime, todayPK } from "@/lib/dates";
import { STATIC_HOST } from "@/lib/base";
import { voiceToText } from "@/lib/voice-ai.functions";
import { recordingToWav } from "@/lib/wav";
import { Plus, Send } from "@/lib/icons";
import { must, pmsClient, usePms, useSave, type Row } from "@/lib/pms";
import { useSession } from "@/lib/session";
import { canCreateTasks } from "@/lib/types";

export const Route = createFileRoute("/voice")({
  head: () => ({ meta: [{ title: "Voice — The NSGC Nexus" }] }),
  component: Voice,
});
const MAX = 300;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function Voice() {
  const { scope } = useSession();
  const q = usePms(["voice"], (sb) =>
    sb.from("voice_messages").select("*").order("created_at", { ascending: false }).limit(200),
  );
  return (
    <ModulePage title="Voice" module="voice">
      {scope?.role !== "guest" && <Recorder />}
      <p className="meta">
        Only the sender and the recipient can play a message.
        {!STATIC_HOST &&
          " “Turn into text” sends the recording to an AI service, which writes it in English and suggests tasks."}
      </p>
      <Listing q={q} empty="No voice notes or messages yet.">
        <ul className="card-surface divide-y">
          {(q.data ?? []).map((v) => (
            <Item key={v.id} v={v} />
          ))}
        </ul>
      </Listing>
    </ModulePage>
  );
}

function Recorder() {
  const people = usePeople();
  const { scope } = useSession();
  const { run, busy } = useSave();
  const rec = useRef<MediaRecorder | null>(null);
  const [on, setOn] = useState(false);
  const [secs, setSecs] = useState(0);
  const [clip, setClip] = useState<{ blob: Blob; url: string } | null>(null);
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!on) return;
    const t = window.setInterval(() => setSecs((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [on]);
  useEffect(() => {
    if (on && secs >= MAX) rec.current?.stop();
  }, [on, secs]);
  useEffect(
    () => () => {
      if (rec.current?.state === "recording") rec.current.stop();
    },
    [],
  );
  useEffect(
    () => () => {
      if (clip) URL.revokeObjectURL(clip.url);
    },
    [clip],
  );
  const start = async () => {
    if (!navigator.mediaDevices || typeof MediaRecorder === "undefined")
      return void toast.error("This browser can't record audio.");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return void toast.error("Allow the microphone to record.");
    }
    const r = new MediaRecorder(stream);
    const parts: Blob[] = [];
    r.ondataavailable = (e) => {
      if (e.data.size) parts.push(e.data);
    };
    r.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(parts, { type: r.mimeType || "audio/webm" });
      setClip({ blob, url: URL.createObjectURL(blob) });
      setOn(false);
    };
    rec.current = r;
    setClip(null);
    setSecs(0);
    r.start();
    setOn(true);
  };
  const save = () =>
    run(
      async (sb) => {
        const uid = (await sb.auth.getUser()).data.user?.id;
        const type = clip!.blob.type.split(";")[0]!;
        const path = `${uid}/${crypto.randomUUID()}.${type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm"}`;
        const up = await sb.storage.from("voice").upload(path, clip!.blob, { contentType: type });
        if (up.error) return { data: null, error: { message: up.error.message } };
        return sb.from("voice_messages").insert({
          sender_id: scope!.memberId,
          recipient_id: to || null,
          audio_path: path,
          seconds: Math.min(secs, MAX),
          note: note.trim() || null,
        });
      },
      to ? "Voice message sent" : "Voice note saved",
    ).then((ok) => {
      if (ok) {
        setClip(null);
        setNote("");
        setTo("");
      }
    });
  return (
    <section aria-label="Record" className="card-surface space-y-3 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant={on ? "destructive" : "default"}
          onClick={() => (on ? rec.current?.stop() : void start())}
        >
          {on ? "Stop" : clip ? "Record again" : "Record"}
        </Button>
        <span className="tnum text-[14px]" aria-live="off">
          {clock(secs)} <span className="meta">of {clock(MAX)}</span>
        </span>
        {clip && <audio controls src={clip.url} className="h-10 min-w-0 flex-1" />}
      </div>
      {clip && (
        <div className="grid gap-2.5 md:grid-cols-[1fr_1fr_auto]">
          <Combobox
            ariaLabel="Send to"
            allowClear
            placeholder="Keep as my own note"
            value={to}
            onChange={setTo}
            options={people.options.filter((o) => o.value !== scope?.memberId)}
          />
          <Input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What is it about?"
            aria-label="What is it about?"
          />
          <Button disabled={busy} onClick={() => void save()}>
            <Send />
            {to ? "Send" : "Save"}
          </Button>
        </div>
      )}
    </section>
  );
}

interface Draft {
  title: string;
  details: string;
  due_date: string | null;
  assignee: string | null;
}

function Item({ v }: { v: Row }) {
  const qc = useQueryClient();
  const { scope } = useSession();
  const act = useActions();
  const people = usePeople();
  const { run } = useSave();
  const [url, setUrl] = useState<string | null>(null);
  const mine = v.sender_id === scope?.memberId;
  const load = async () => {
    try {
      const sb = await pmsClient();
      const d = await must<{ signedUrl: string }>(
        sb.storage.from("voice").createSignedUrl(String(v.audio_path), 3600),
      );
      setUrl(d.signedUrl);
      if (!mine && !v.heard_at)
        void run((s) => s.rpc("voice_action", { p_id: v.id, p_action: "heard" }));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not play.");
    }
  };
  const [reading, setReading] = useState(false);
  const read = async () => {
    setReading(true);
    try {
      const sb = await pmsClient();
      const blob = await must<Blob>(sb.storage.from("voice").download(String(v.audio_path)));
      const r = await voiceToText({
        data: {
          id: v.id,
          wav: await recordingToWav(blob),
          today: todayPK(),
          people: people.options.map((o) => o.label),
        },
      });
      if (r.error) toast.error(r.error);
      else await qc.invalidateQueries({ queryKey: ["pms"] });
    } catch {
      toast.error("The message could not be turned into text. Try again.");
    } finally {
      setReading(false);
    }
  };
  const drafts = (v.drafts ?? []) as Draft[];
  const made = (v.tasks ?? []) as { draft: number; code: string }[];
  const make = (d: Draft, n: number) =>
    act.newTask({
      title: d.title,
      details: d.details || d.title,
      dueDate: d.due_date ?? undefined,
      assignedToId: people.options.find((o) => o.label === d.assignee)?.value,
      onCreated: (code) =>
        void run((sb) => sb.rpc("voice_task_made", { p_id: v.id, p_draft: n, p_code: code })),
    });
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <div className="min-w-48 flex-1">
        <p className="text-[14px] font-medium">
          {!v.recipient_id
            ? "My note"
            : mine
              ? `To ${people.name(v.recipient_id)}`
              : `From ${people.name(v.sender_id)}`}
          {!mine && !v.heard_at && <span className="ml-2 text-[12px] text-st-blue">New</span>}
        </p>
        <p className="meta">
          {[
            v.note,
            clock(Number(v.seconds)),
            fmtDateTime(v.created_at as string),
            mine && v.heard_at ? "Heard" : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      {url ? (
        <audio controls autoPlay src={url} className="h-10 max-w-full" />
      ) : (
        <Button variant="outline" size="sm" onClick={() => void load()}>
          Play
        </Button>
      )}
      {!STATIC_HOST && v.english === null && scope?.role !== "guest" && (
        <Button variant="outline" size="sm" disabled={reading} onClick={() => void read()}>
          {reading ? "Reading…" : "Turn into text"}
        </Button>
      )}
      {canCreateTasks(scope) && (
        <Button variant="ghost" size="sm" onClick={() => act.newTask()}>
          <Plus />
          Task
        </Button>
      )}
      <ConfirmDelete
        what="this message from your list"
        onConfirm={() =>
          void run((sb) => sb.rpc("voice_action", { p_id: v.id, p_action: "remove" }), "Removed")
        }
      />
      {v.english !== null && (
        <div className="w-full space-y-2 rounded-lg border p-3 text-[13.5px]">
          <p className="whitespace-pre-wrap">{String(v.english)}</p>
          {!!v.transcript && v.transcript !== v.english && (
            <details>
              <summary className="meta cursor-pointer">Original words</summary>
              <p className="whitespace-pre-wrap text-slate">{String(v.transcript)}</p>
            </details>
          )}
          {drafts.length > 0 && (
            <ul aria-label="Suggested tasks" className="divide-y border-t">
              {drafts.map((d, n) => {
                const code = made.find((m) => m.draft === n)?.code;
                return (
                  <li key={n} className="flex items-center gap-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{d.title}</p>
                      <p className="meta">
                        {[d.assignee, d.due_date && fmtDate(d.due_date)]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    {code ? (
                      <Link
                        to="/tasks/$code"
                        params={{ code }}
                        className="text-st-blue hover:underline"
                      >
                        {code}
                      </Link>
                    ) : (
                      canCreateTasks(scope) && (
                        <Button size="sm" variant="outline" onClick={() => make(d, n)}>
                          <Plus />
                          Create task
                        </Button>
                      )
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="meta">Written by AI. Check it before you rely on it.</p>
        </div>
      )}
    </li>
  );
}
