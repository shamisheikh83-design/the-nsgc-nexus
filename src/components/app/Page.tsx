import { useNavigate } from "@tanstack/react-router";
import { Plus, Search, Zap } from "@/lib/icons";
import { useState, type ReactNode } from "react";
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
  return (
    <header className="sticky top-[var(--dock-t,0px)] z-20 flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 border-b bg-background/90 px-4 py-2.5 backdrop-blur md:px-6">
      <h1 className="page-title mr-auto truncate">{title}</h1>
      <form
        role="search"
        className="relative order-last w-full md:order-none md:w-64"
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
      <NotificationBell />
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
