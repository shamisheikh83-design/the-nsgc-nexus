import { useNavigate } from "@tanstack/react-router";
import { Plus, Search, Zap } from "@/lib/icons";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSession } from "@/lib/session";
import { canCreateTasks } from "@/lib/types";
import { NotificationBell } from "@/components/pms/Bell";
import { useActions } from "./actions";

export function PageHeader({
  title,
  actions,
  endActions,
  defaults,
}: {
  title: string;
  actions?: ReactNode;
  /** rendered last, at the far right of the header */
  endActions?: ReactNode;
  defaults?: { categoryId?: string; lockCategory?: boolean };
}) {
  const act = useActions();
  const nav = useNavigate();
  const { scope } = useSession();
  const [q, setQ] = useState("");
  const canCreate = canCreateTasks(scope);
  // on a phone everything above the search (title, page buttons) scrolls away under the top bar, so more of the page shows
  const head = useRef<HTMLElement>(null);
  const search = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = head.current;
    if (!h) return;
    const set = () =>
      h.style.setProperty("--head-up", `${Math.max(0, (search.current?.offsetTop ?? 0) - 10)}px`);
    const ro = new ResizeObserver(set);
    ro.observe(h);
    set();
    return () => ro.disconnect();
  }, []);
  return (
    <header
      ref={head}
      className="sticky top-[var(--dock-t,0px)] max-md:top-[calc(var(--dock-t,0px)-var(--head-up,3.25rem))] z-20 flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 border-b bg-background/90 px-4 py-2.5 backdrop-blur md:px-6"
    >
      <h1 className="page-title mr-auto truncate max-md:-order-2">{title}</h1>
      {/* phone: one row with the search and the page's filters (see HeadRow) */}
      <div ref={search} className="order-last flex w-full items-center gap-2 md:contents">
        <div
          id="head-search"
          className="peer flex min-w-0 flex-1 items-center gap-2 empty:hidden md:hidden"
        />
        <form
          role="search"
          className="relative min-w-0 flex-1 peer-[:not(:empty)]:max-md:hidden md:w-64 md:flex-none"
          onSubmit={(e) => {
            e.preventDefault();
            void nav({ to: "/tasks", search: { q: q.trim() || undefined, state: "all" } });
          }}
        >
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="global-search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search all tasks  ( / )"
            aria-label="Global search"
            className="h-9 bg-card pl-8 max-md:min-h-11"
          />
        </form>
        <div id="head-filters" className="shrink-0 empty:hidden md:hidden" />
      </div>
      {actions}
      {canCreate && (
        <>
          <Button
            variant="outline"
            onClick={() => act.focusQuickAdd()}
            className="hidden md:inline-flex"
          >
            <Zap />
            Quick Add
          </Button>
          <Button onClick={() => act.newTask(defaults)} className="hidden md:inline-flex">
            <Plus />
            New Task
          </Button>
        </>
      )}
      <span className="max-md:-order-1">
        <NotificationBell />
      </span>
      {endActions}
    </header>
  );
}
export function PageBody({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`mx-auto w-full max-w-[1400px] space-y-4 px-4 pb-24 pt-4 md:px-6 md:pb-10 ${className}`}
    >
      {children}
    </div>
  );
}
