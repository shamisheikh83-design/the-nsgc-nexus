import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { fmtDateTime } from "@/lib/dates";
import { Bell } from "@/lib/icons";
import { usePms, useSave } from "@/lib/pms";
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

export function NotificationBell() {
  const { mode } = useSession();
  const nav = useNavigate();
  const { run } = useSave();
  const [open, setOpen] = useState(false);
  const q = usePms<Note[]>(["notifications"], (sb) =>
    sb.from("notifications").select("*").order("created_at", { ascending: false }).limit(40),
  );
  const { refetch } = q;
  useEffect(() => {
    if (mode !== "supabase") return;
    const t = window.setInterval(() => {
      if (!document.hidden) void refetch();
    }, 60000);
    return () => window.clearInterval(t);
  }, [mode, refetch]);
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
                    if (n.link) void nav({ to: n.link } as never);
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
      </PopoverContent>
    </Popover>
  );
}
