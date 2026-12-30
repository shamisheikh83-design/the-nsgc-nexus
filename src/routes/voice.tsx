import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useActions } from "@/components/app/actions";
import {
  ConvertedTag,
  TranscribeButton,
  VoiceLimits,
  VoiceMenu,
  VoiceText,
} from "@/components/pms/VoiceAI";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SendTo } from "@/components/pms/SendTo";
import { ConfirmDelete, Listing, ModulePage, usePeople } from "@/components/pms/kit";
import { fmtDateTime } from "@/lib/dates";
import { Plus, Send } from "@/lib/icons";
import { groupSent, sentTo } from "@/lib/voice";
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
      {scope?.role !== "guest" && <VoiceLimits />}
      <p className="meta">Only the sender and the people it was sent to can play a message.</p>
      <Listing q={q} empty="No voice notes or messages yet.">
        <ul className="card-surface divide-y">
          {groupSent(q.data ?? [], scope?.memberId).map((g) => (
            <Item key={g[0]!.id} v={g[0]!} group={g} />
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
  const [to, setTo] = useState<string[]>([]);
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
        // One message each, sharing one recording, so everyone has their own "Heard" and Remove.
        return sb.from("voice_messages").insert(
          (to.length ? to : [null]).map((id) => ({
            sender_id: scope!.memberId,
            recipient_id: id,
            audio_path: path,
            seconds: Math.min(secs, MAX),
            note: note.trim() || null,
          })),
        );
      },
      to.length > 1
        ? `Voice message sent to ${to.length} people`
        : to.length
          ? "Voice message sent"
          : "Voice note saved",
    ).then((ok) => {
      if (ok) {
        setClip(null);
        setNote("");
        setTo([]);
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
        <span className="ml-auto">
          <VoiceMenu />
        </span>
      </div>
      {clip && (
        <div className="grid gap-2.5 md:grid-cols-[1fr_1fr_auto]">
          <SendTo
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
            {to.length > 1 ? `Send to ${to.length}` : to.length ? "Send" : "Save"}
          </Button>
        </div>
      )}
    </section>
  );
}

function Item({ v, group }: { v: Row; group: Row[] }) {
  const { scope } = useSession();
  const act = useActions();
  const people = usePeople();
  const { run, busy } = useSave();
  const [url, setUrl] = useState<string | null>(null);
  const mine = v.sender_id === scope?.memberId;
  const heard = group.filter((g) => g.heard_at);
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
  const sent = group.filter((g) => g.recipient_id);
  const [adding, setAdding] = useState<string[] | null>(null);
  const addMore = () =>
    run(
      (sb) =>
        sb.from("voice_messages").insert(
          adding!.map((id) => ({
            sender_id: scope!.memberId,
            recipient_id: id,
            audio_path: v.audio_path,
            seconds: v.seconds,
            note: v.note,
          })),
        ),
      "Voice message sent",
    ).then((ok) => ok && setAdding(null));
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <div className="min-w-48 flex-1">
        <p className="text-[14px] font-medium">
          {mine && !sent.length
            ? "My note"
            : mine
              ? `To ${sentTo(sent.map((g) => people.name(g.recipient_id)))}`
              : `From ${people.name(v.sender_id)}`}
          {!mine && !v.heard_at && <span className="ml-2 text-[12px] text-st-blue">New</span>}
        </p>
        <p className="meta">
          {[
            v.note,
            clock(Number(v.seconds)),
            fmtDateTime(v.created_at as string),
            mine && heard.length
              ? sent.length > 1
                ? `Heard by ${heard.length} of ${sent.length}`
                : "Heard"
              : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {mine && sent.length > 1 && (
          <details className="text-[13px]">
            <summary className="meta cursor-pointer">Who has heard it</summary>
            <ul>
              {sent.map((g) => (
                <li key={g.id}>
                  {people.name(g.recipient_id)}:{" "}
                  {g.heard_at ? `heard ${fmtDateTime(g.heard_at as string)}` : "not yet"}
                </li>
              ))}
            </ul>
          </details>
        )}
        <ConvertedTag v={v} />
      </div>
      {url ? (
        <audio controls autoPlay src={url} className="h-10 max-w-full" />
      ) : (
        <Button variant="outline" size="sm" onClick={() => void load()}>
          Play
        </Button>
      )}
      {/* on a phone the actions keep one line of their own, with delete at its end */}
      <div className="flex items-center gap-3 max-md:w-full max-md:flex-wrap max-md:gap-0.5 max-md:[&>button]:px-2 max-[380px]:[&>button]:gap-1 max-[380px]:[&>button]:px-1.5 max-[380px]:gap-0 max-[380px]:[&>button+button]:px-1 max-md:[&>button:last-child]:ml-auto">
        {v.english === null && scope?.role !== "guest" && <TranscribeButton v={v} />}
        {mine && scope?.role !== "guest" && (
          <Button variant="ghost" size="sm" onClick={() => setAdding([])}>
            <Send />
            {sent.length ? "Send to more" : "Send"}
          </Button>
        )}
        {canCreateTasks(scope) && v.english === null && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              act.newTask({
                source: "voice",
                onCreated: (code) =>
                  void run((sb) =>
                    sb.rpc("voice_task_made", { p_id: v.id, p_draft: null, p_code: code }),
                  ),
              })
            }
          >
            <Plus />
            Task
          </Button>
        )}
        <ConfirmDelete
          what="this message from your list"
          onConfirm={() =>
            void run(async (sb) => {
              const all = await Promise.all(
                group.map((g) => sb.rpc("voice_action", { p_id: g.id, p_action: "remove" })),
              );
              return all.find((x) => x.error) ?? all[0]!;
            }, "Removed")
          }
        />
      </div>
      {v.english !== null && <VoiceText v={v} />}
      <Dialog open={adding !== null} onOpenChange={(o) => !o && setAdding(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send this recording</DialogTitle>
            <DialogDescription>
              Choose who gets it.{" "}
              {sent.length > 0 &&
                `Already sent to ${sentTo(sent.map((g) => people.name(g.recipient_id)))}.`}
            </DialogDescription>
          </DialogHeader>
          <SendTo
            value={adding ?? []}
            onChange={setAdding}
            empty="Choose people"
            options={people.options.filter(
              (o) => o.value !== scope?.memberId && !sent.some((g) => g.recipient_id === o.value),
            )}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdding(null)}>
              Cancel
            </Button>
            <Button disabled={busy || !adding?.length} onClick={() => void addMore()}>
              Send{adding && adding.length > 1 ? ` to ${adding.length}` : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </li>
  );
}
