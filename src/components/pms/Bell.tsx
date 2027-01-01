import { at } from "@/lib/base";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { fmtDateTime, todayPK } from "@/lib/dates";
import { githubUse, quotaWarnings, usedFrom, type SupabaseUse } from "@/lib/quota";
import { Bell } from "@/lib/icons";
import { pmsClient, usePms, useSave } from "@/lib/pms";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";

interface Note {
  id: string;
  title: string;
  body: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
}

let remindedAt = 0;
const SEEN = "nx.alerts.seen";

/** Show new notifications as device alerts while the app is open or in the background. */
async function deviceAlerts(fresh: Note[]) {
  const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void> };
  void nav.setAppBadge?.(fresh.length).catch(() => undefined);
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const seen = window.localStorage.getItem(SEEN) ?? "";
  const next = fresh.filter((n) => n.created_at > seen);
  if (!next.length) return;
  window.localStorage.setItem(SEEN, next[0]!.created_at);
  const reg = await navigator.serviceWorker?.getRegistration();
  if (!document.hidden || !reg) return;
  for (const n of next.slice(0, 3))
    await reg.showNotification(n.title, {
      body: n.body ?? undefined,
      tag: n.id,
      icon: at("/icons/icon-192.png"),
      data: { link: at(n.link ?? "/") },
    });
}

export function NotificationBell() {
  const [asked, setAsked] = useState(false);
  const { mode, scope } = useSession();
  const access = scope?.access;
  const nav = useNavigate();
  const { run } = useSave();
  const [open, setOpen] = useState(false);
  const q = usePms<Note[]>(["notifications"], (sb) =>
    sb.from("notifications").select("*").order("created_at", { ascending: false }).limit(40),
  );
  const { refetch } = q;
  useEffect(() => {
    if (mode !== "supabase") return;
    const tick = async () => {
      if (Date.now() - remindedAt > 3_600_000) {
        remindedAt = Date.now();
        const sb = await pmsClient();
        await sb.rpc("run_task_series");
        await sb.rpc("make_reminders");
        if (access === "super_user") {
          const [use, git] = await Promise.all([sb.rpc("quota_info"), githubUse(todayPK())]);
          const q = use.data as (SupabaseUse & { limits: Record<string, number> }) | null;
          for (const w of quotaWarnings(usedFrom(q ?? undefined, git), q?.limits))
            await sb.rpc("quota_alert", { p_key: w.key, p_level: w.level, p_body: w.text });
        }
      }
      void refetch();
    };
    void tick();
    const t = window.setInterval(() => void tick(), 60000);
    return () => window.clearInterval(t);
  }, [mode, access, refetch]);
  const { data } = q;
  useEffect(() => {
    if (data) void deviceAlerts(data.filter((n) => !n.read_at));
  }, [data]);
  if (mode !== "supabase") return null;
  const list = q.data ?? [];
  const fresh = list.filter((n) => !n.read_at);
  const read = (ids: string[]) =>
    ids.length
      ? run((sb) =>
          sb.from("notifications").update({ read_at: new Date().toISOString() }).in("id", ids),
        )
      : Promise.resolve(true);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative max-md:size-11"
          aria-label={fresh.length ? `Notifications, ${fresh.length} unread` : "Notifications"}
        >
          <Bell />
          {fresh.length > 0 && (
            <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-st-red px-1 text-[10px] font-semibold leading-4 text-white">
              {fresh.length}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center border-b px-3 py-2">
          <p className="flex-1 text-[13px] font-semibold">Notifications</p>
          <Button
            size="sm"
            variant="ghost"
            disabled={!fresh.length}
            onClick={() => void read(fresh.map((n) => n.id))}
          >
            Mark all read
          </Button>
        </div>
        {list.length ? (
          <ul className="max-h-96 divide-y overflow-y-auto">
            {list.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  className={cn(
                    "w-full px-3 py-2.5 text-left text-[13px] hover:bg-light-grey",
                    !n.read_at && "bg-soft-blue/50",
                  )}
                  onClick={() => {
                    setOpen(false);
                    if (!n.read_at) void read([n.id]);
                    if (n.link) {
                      const [to, query] = n.link.split("?");
                      void nav({
                        to,
                        search: Object.fromEntries(new URLSearchParams(query)),
                      } as never);
                    }
                  }}
                >
                  <span className="block font-medium">{n.title}</span>
                  {n.body && <span className="block truncate text-slate">{n.body}</span>}
                  <span className="meta">{fmtDateTime(n.created_at)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-3 py-8 text-center text-[13px] text-muted-foreground">Nothing new.</p>
        )}
        {typeof Notification !== "undefined" && Notification.permission === "default" && !asked && (
          <div className="border-t p-2">
            <Button
              size="sm"
              variant="outline"
              className="w-full"
              onClick={() => void Notification.requestPermission().then(() => setAsked(true))}
            >
              Turn on device alerts
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
