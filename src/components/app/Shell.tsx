import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  Bell,
  Download,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  History,
  LayoutDashboard,
  LayoutGrid,
  ListChecks,
  LogOut,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings as SettingsIcon,
  BarChart3,
  FolderKanban,
  Move,
  Zap,
  type IconComponent,
} from "@/lib/icons";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useCategoryCounts, useMyOverdue } from "@/lib/hooks";
import { useInstall } from "@/lib/pwa";
import { accessLabel, canCreateTasks, roleLabel } from "@/lib/types";
import { STATIC_HOST } from "@/lib/base";
import { DOCKS, setDock, useAppearance, type Dock } from "@/lib/appearance";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useLookups, useSession } from "@/lib/session";
import { getDB } from "@/lib/store";
import { cn } from "@/lib/utils";
import { useActions } from "./actions";
import { Avatar, CategoryIcon, Combobox, NexusMark } from "./bits";
import { DarkModeSwitch } from "./Appearance";
import { FullscreenSwitch } from "./Fullscreen";
import { LoginLayout } from "./LoginScreens";
import { LockGate } from "@/components/pms/AppLock";
import { groupOf, usePmsNav } from "@/components/pms/nav";

const DOCK_LABEL: Record<Dock, string> = {
  left: "Left",
  right: "Right",
  top: "Top",
  bottom: "Bottom",
};

const COLLAPSE_KEY = "ops.sidebar.collapsed";

function Logo({ small, size = 32 }: { small?: boolean; size?: number }) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <NexusMark size={size} />
      {!small && (
        <span className="whitespace-nowrap text-[15px] font-semibold tracking-tight text-navy">
          The NSGC Nexus
        </span>
      )}
    </div>
  );
}

function LocalSignIn() {
  const { signIn } = useSession();
  const people = getDB().members.filter((m) => m.is_active && m.user_id);
  return (
    <LoginLayout>
      <div className="card-surface w-full max-w-sm space-y-5 p-6">
        <Logo />
        <div>
          <h1 className="page-title">Sign in</h1>
          <p className="mt-1 text-[13px] text-slate">
            Local mode: the database isn&apos;t connected, so data is saved in this browser only.
            Choose your profile to continue. Email sign-in appears once the database schema is
            applied.
          </p>
        </div>
        <ul className="space-y-2">
          {people.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => signIn(m.id)}
                className="flex min-h-12 w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left hover:bg-light-grey"
              >
                <Avatar name={m.full_name} size={32} />
                <span className="flex-1">
                  <span className="block text-[14px] font-medium">{m.full_name}</span>
                  <span className="meta">{roleLabel(m.role)}</span>
                </span>
                <ChevronRight className="size-4 text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </LoginLayout>
  );
}

function SupabaseSignIn() {
  const { authEmail, canClaimAdmin, signInWithPassword, signUp, claimAdmin, signOut } =
    useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [code, setCode] = useState("EHT");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const err = await (creating
      ? signUp(email.trim(), password)
      : signInWithPassword(email.trim(), password));
    setMsg(err);
    setBusy(false);
  };
  // Signed in, but no team member is linked to this login yet
  if (authEmail !== null)
    return (
      <LoginLayout>
        <div className="card-surface w-full max-w-sm space-y-4 p-6">
          <Logo />
          <h1 className="page-title">Almost there</h1>
          <p className="text-[13px] text-slate">
            You&apos;re signed in as <b>{authEmail}</b>, but this login isn&apos;t linked to a team
            member.
            {canClaimAdmin
              ? " No admin has signed in yet, so you can claim one of the starter admin profiles."
              : " Ask an admin to add this email to your team member profile in Settings, then sign in again."}
          </p>
          {canClaimAdmin && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setMsg(await claimAdmin(code));
              }}
              className="space-y-2"
            >
              <label htmlFor="claim" className="text-[13px] font-medium text-slate">
                Which profile are you?
              </label>
              <Combobox
                id="claim"
                ariaLabel="Admin profile"
                value={code}
                onChange={setCode}
                options={[
                  { value: "EHT", label: "Ehtisham" },
                  { value: "SM", label: "Sir Munir" },
                ]}
              />
              <Button type="submit" className="w-full max-md:min-h-11">
                Claim this profile
              </Button>
            </form>
          )}
          {msg && (
            <p role="alert" className="text-[13px] text-st-red">
              {msg}
            </p>
          )}
          <Button variant="outline" className="w-full max-md:min-h-11" onClick={signOut}>
            Sign out
          </Button>
        </div>
      </LoginLayout>
    );
  return (
    <LoginLayout>
      <form onSubmit={submit} className="card-surface w-full max-w-sm space-y-4 p-6">
        <Logo />
        <h1 className="page-title">{creating ? "Create account" : "Sign in"}</h1>
        <div className="space-y-1.5">
          <label htmlFor="si-email" className="text-[13px] font-medium text-slate">
            Email
          </label>
          <Input
            id="si-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="max-md:min-h-11"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="si-pw" className="text-[13px] font-medium text-slate">
            Password
          </label>
          <Input
            id="si-pw"
            type="password"
            autoComplete={creating ? "new-password" : "current-password"}
            minLength={6}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="max-md:min-h-11"
          />
        </div>
        {msg && (
          <p role="alert" className="text-[13px] text-st-red">
            {msg}
          </p>
        )}
        <Button type="submit" disabled={busy} className="w-full max-md:min-h-11">
          {busy ? "Please wait…" : creating ? "Create account" : "Sign in"}
        </Button>
        {STATIC_HOST ? (
          <p className="meta text-center">
            No login yet, or forgot your password? Ask your administrator.
          </p>
        ) : (
          <button
            type="button"
            onClick={() => {
              setCreating((c) => !c);
              setMsg(null);
            }}
            className="w-full text-center text-[13px] text-st-blue hover:underline"
          >
            {creating ? "I already have an account" : "First time? Create an account"}
          </button>
        )}
      </form>
    </LoginLayout>
  );
}

export function SignIn() {
  const { mode } = useSession();
  return mode === "supabase" ? <SupabaseSignIn /> : <LocalSignIn />;
}

function NavItem({
  to,
  icon: I,
  label,
  badge,
  collapsed,
  row,
  search,
}: {
  to: string;
  icon: IconComponent;
  label: string;
  badge?: number;
  collapsed: boolean;
  /** horizontal panel (docked top or bottom) */
  row?: boolean;
  search?: Record<string, unknown>;
}) {
  const loc = useLocation();
  const group = groupOf(to);
  const active =
    to === "/"
      ? loc.pathname === "/"
      : group
        ? groupOf(loc.pathname) === group
        : loc.pathname === to || loc.pathname.startsWith(to + "/");
  return (
    <Link
      to={to}
      search={search as never}
      title={collapsed ? label : undefined}
      aria-label={label}
      className={cn(
        "flex shrink-0 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent/60",
        row ? "h-9" : "h-[30px] pointer-coarse:h-9",
        active && "bg-sidebar-accent text-sidebar-foreground",
        collapsed && !row && "justify-center px-0",
        row && "gap-1.5 px-2",
      )}
    >
      <I className="nav-icon size-[18px] shrink-0" strokeWidth={1.75} />
      {(!collapsed || row) && <span className={cn(!row && "flex-1 truncate")}>{label}</span>}
      {(!collapsed || row) && !!badge && (
        <span className="rounded-md bg-st-red/10 px-1.5 text-xs font-semibold text-st-red">
          {badge}
        </span>
      )}
    </Link>
  );
}

/** Move the navigation panel to any side of the screen. */
export function DockMenu({ className }: { className?: string }) {
  const a = useAppearance();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Move navigation panel"
          title="Move panel"
          className={cn("size-8", className)}
        >
          <Move />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-44">
        <DropdownMenuLabel>Dock panel</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={a.dock} onValueChange={(v) => setDock(v as Dock)}>
          {DOCKS.map((d) => (
            <DropdownMenuRadioItem key={d} value={d}>
              {DOCK_LABEL[d]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function CategoryLinks({ onPick }: { onPick?: () => void }) {
  const lk = useLookups();
  const counts = useCategoryCounts();
  const loc = useLocation();
  return (
    <ul>
      {lk.categories.map((c) => {
        const active = loc.pathname === `/categories/${c.id}`;
        return (
          <li key={c.id}>
            <Link
              to="/categories/$id"
              params={{ id: c.id }}
              onClick={onPick}
              className={cn(
                "flex h-[27px] items-center gap-2 rounded-lg pl-3 pr-2.5 text-[13px] text-sidebar-foreground/80 hover:bg-sidebar-accent/60 pointer-coarse:h-9",
                active && "bg-sidebar-accent font-medium text-sidebar-foreground",
              )}
            >
              <CategoryIcon name={c.icon} color={c.color} size={18} />
              <span className="flex-1 truncate">{c.name}</span>
              <span className="tnum text-xs text-muted-foreground">{counts.data?.[c.id] ?? 0}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function PmsLinks({ collapsed }: { collapsed: boolean }) {
  const items = usePmsNav();
  return (
    <div className="my-0.5 border-y border-sidebar-border py-0.5">
      {items.map((e) => (
        <NavItem key={e.to} to={e.to} icon={e.icon} label={e.label} collapsed={collapsed} />
      ))}
    </div>
  );
}

/** The PMS pages behind one button, for the horizontal panel. */
function PmsMenu({ side }: { side: "top" | "bottom" }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2 text-[13.5px] font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent/60"
        >
          <LayoutGrid className="nav-icon size-[18px]" strokeWidth={1.75} />
          Manage
          <ChevronDown className="size-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side={side}
        className="side-scope max-h-[70vh] w-60 overflow-y-auto bg-sidebar p-2"
        onClick={() => setOpen(false)}
      >
        <PmsLinks collapsed={false} />
        <NavItem to="/activity" icon={History} label="Activity History" collapsed={false} />
      </PopoverContent>
    </Popover>
  );
}

function Sidebar({
  collapsed,
  setCollapsed,
}: {
  collapsed: boolean;
  setCollapsed: (c: boolean) => void;
}) {
  const { member, signOut, scope } = useSession();
  const act = useActions();
  const overdue = useMyOverdue();
  const { dock } = useAppearance();
  const [catsOpen, setCatsOpen] = useState(true);
  const canCreate = canCreateTasks(scope);
  const { canInstall, install } = useInstall();
  const row = dock === "top" || dock === "bottom";

  if (row)
    return (
      <aside
        className={cn(
          "side-scope fixed inset-x-0 z-30 hidden h-14 items-center gap-0.5 bg-sidebar px-2.5 text-sidebar-foreground md:flex",
          dock === "top"
            ? "top-0 border-b border-sidebar-border"
            : "bottom-0 border-t border-sidebar-border",
        )}
        aria-label="Primary"
      >
        <Logo size={28} />
        <nav className="mx-1 flex min-w-0 flex-1 items-center overflow-x-auto" aria-label="Main">
          <NavItem to="/" icon={LayoutDashboard} label="Dashboard" collapsed={false} row />
          <NavItem to="/tasks" icon={ListChecks} label="All Tasks" collapsed={false} row />
          <NavItem
            to="/my-tasks"
            icon={CheckSquare}
            label="My Projects / Tasks"
            badge={overdue.data}
            collapsed={false}
            row
          />
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2 text-[13.5px] font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent/60"
              >
                <FolderKanban className="nav-icon size-[18px]" strokeWidth={1.75} />
                Categories
                <ChevronDown className="size-4" />
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="start"
              side={dock === "top" ? "bottom" : "top"}
              className="side-scope max-h-[70vh] w-64 overflow-y-auto bg-sidebar p-2"
            >
              <CategoryLinks />
            </PopoverContent>
          </Popover>
          <PmsMenu side={dock === "top" ? "bottom" : "top"} />
          <NavItem
            to="/planner"
            icon={CalendarDays}
            label="Planner & Checks"
            collapsed={false}
            row
          />
          <NavItem to="/reports" icon={BarChart3} label="Reports" collapsed={false} row />
          <NavItem to="/settings" icon={SettingsIcon} label="Settings" collapsed={false} row />
        </nav>
        {canCreate && (
          <Button
            onClick={() => act.newTask()}
            aria-label="New Task"
            title="New Task"
            className="shrink-0 max-2xl:size-9 max-2xl:px-0"
          >
            <Plus />
            <span className="max-2xl:hidden">New Task</span>
          </Button>
        )}
        {canInstall && (
          <Button
            variant="outline"
            size="icon"
            aria-label="Install The NSGC Nexus"
            title="Install The NSGC Nexus"
            onClick={() => void install()}
          >
            <Download />
          </Button>
        )}
        <DarkModeSwitch compact />
        <FullscreenSwitch compact />
        <DockMenu />
        {member && (
          <span
            className="flex shrink-0 items-center gap-2 pl-1"
            title={`${member.full_name} · ${roleLabel(member.role)}`}
          >
            <Avatar name={member.full_name} size={30} />
            <span className="hidden max-w-28 truncate text-[13px] font-medium 2xl:block">
              {member.full_name}
            </span>
          </span>
        )}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Sign out"
          title="Sign out"
          onClick={signOut}
          className="size-8"
        >
          <LogOut />
        </Button>
      </aside>
    );

  return (
    <aside
      className={cn(
        "side-scope fixed inset-y-0 z-30 hidden flex-col bg-sidebar text-sidebar-foreground transition-[width] duration-150 md:flex",
        dock === "right"
          ? "right-0 border-l border-sidebar-border"
          : "left-0 border-r border-sidebar-border",
        collapsed ? "w-16" : "w-60",
      )}
      aria-label="Primary"
    >
      <div
        className={cn(
          "flex h-12 shrink-0 items-center",
          collapsed ? "justify-center" : "justify-between pl-3 pr-1.5",
        )}
      >
        <Logo small={collapsed} size={28} />
        {!collapsed && (
          <span className="flex items-center">
            <DockMenu className="size-7" />
            <Button
              variant="ghost"
              size="icon"
              aria-label="Collapse sidebar"
              onClick={() => setCollapsed(true)}
              className="size-7"
            >
              <PanelLeftClose />
            </Button>
          </span>
        )}
      </div>
      {collapsed && (
        <div className="mb-1 flex flex-col items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Expand sidebar"
            onClick={() => setCollapsed(false)}
            className="size-8"
          >
            <PanelLeftOpen />
          </Button>
          <DockMenu />
        </div>
      )}
      <div className={cn("px-3 pb-2", collapsed && "px-2")}>
        {canCreate &&
          (collapsed ? (
            <Button
              size="icon"
              aria-label="New Task"
              onClick={() => act.newTask()}
              className="w-full"
            >
              <Plus />
            </Button>
          ) : (
            <Button onClick={() => act.newTask()} className="w-full">
              <Plus />
              New Task
            </Button>
          ))}
      </div>
      <nav className="flex-1 overflow-y-auto px-3 pb-2" aria-label="Main">
        <NavItem to="/" icon={LayoutDashboard} label="Dashboard" collapsed={collapsed} />
        <NavItem to="/tasks" icon={ListChecks} label="All Tasks" collapsed={collapsed} />
        <NavItem
          to="/my-tasks"
          icon={CheckSquare}
          label="My Projects / Tasks"
          badge={overdue.data}
          collapsed={collapsed}
        />
        {collapsed ? (
          <NavItem to="/categories" icon={FolderKanban} label="Categories" collapsed />
        ) : (
          <div>
            <button
              type="button"
              onClick={() => setCatsOpen((o) => !o)}
              aria-expanded={catsOpen}
              className="flex h-[30px] w-full items-center gap-2.5 pointer-coarse:h-9 rounded-lg px-2.5 text-[13.5px] font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent/60"
            >
              <FolderKanban className="nav-icon size-[18px]" strokeWidth={1.75} />
              <span className="flex-1 text-left">Categories</span>
              <ChevronDown
                className={cn("size-4 transition-transform", !catsOpen && "-rotate-90")}
              />
            </button>
            {catsOpen && <CategoryLinks />}
          </div>
        )}
        <PmsLinks collapsed={collapsed} />
        <NavItem to="/activity" icon={History} label="Activity History" collapsed={collapsed} />
        <NavItem to="/planner" icon={CalendarDays} label="Planner & Checks" collapsed={collapsed} />
        <NavItem to="/reports" icon={BarChart3} label="Reports" collapsed={collapsed} />
        <NavItem to="/settings" icon={SettingsIcon} label="Settings" collapsed={collapsed} />
      </nav>
      {canInstall && (
        <div className={cn("px-3 pb-2", collapsed && "px-2")}>
          {collapsed ? (
            <Button
              variant="outline"
              size="icon"
              aria-label="Install The NSGC Nexus"
              title="Install The NSGC Nexus"
              onClick={() => void install()}
              className="w-full"
            >
              <Download />
            </Button>
          ) : (
            <Button variant="outline" onClick={() => void install()} className="w-full">
              <Download />
              Install The NSGC Nexus
            </Button>
          )}
        </div>
      )}
      <div className="border-t border-sidebar-border p-3">
        <div className={cn("flex items-center gap-2.5", collapsed && "flex-col")}>
          {member && <Avatar name={member.full_name} size={32} />}
          {!collapsed && member && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium">{member.full_name}</p>
              <p className="meta">
                {roleLabel(member.role)} · {accessLabel(member.access)}
              </p>
            </div>
          )}
          {collapsed && (
            <>
              <DarkModeSwitch compact />
              <FullscreenSwitch compact />
            </>
          )}
          <Button
            variant="ghost"
            size="icon"
            aria-label="Sign out"
            title="Sign out"
            onClick={signOut}
            className="size-8"
          >
            <LogOut />
          </Button>
        </div>
        {!collapsed && (
          <div className="mt-2 flex items-center justify-between gap-2 border-t border-sidebar-border pt-1">
            <DarkModeSwitch small />
            <FullscreenSwitch small />
          </div>
        )}
      </div>
    </aside>
  );
}

/** Phones: the app's name on the left and the signed-in person on the right, on every page. */
function MobileTop() {
  const { member } = useSession();
  return (
    <div
      data-testid="mobile-top"
      className="side-scope fixed inset-x-0 top-0 z-30 flex h-[var(--dock-t)] items-center justify-between gap-3 border-b border-sidebar-border bg-sidebar px-4 pt-[env(safe-area-inset-top)] text-sidebar-foreground md:hidden print:hidden"
    >
      <Logo size={28} />
      {member && (
        <div className="flex min-w-0 items-center gap-2" title={member.full_name}>
          <span className="truncate text-[13px] font-medium">{member.full_name}</span>
          <Avatar name={member.full_name} size={28} />
        </div>
      )}
    </div>
  );
}

function MobileBar() {
  const act = useActions();
  const nav = useNavigate();
  const loc = useLocation();
  const { signOut, member, scope } = useSession();
  const lk = useLookups();
  const [more, setMore] = useState(false);
  const pms = usePmsNav();
  const canCreate = canCreateTasks(scope);
  const { canInstall, install, iosHint } = useInstall();
  const tab = (to: string, Icon: IconComponent, label: string, exact = false, text = label) => {
    const active = exact ? loc.pathname === to : loc.pathname.startsWith(to);
    return (
      <Link
        to={to}
        aria-label={label}
        className={cn(
          "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate",
          active && "text-navy",
        )}
      >
        <Icon className="size-5" strokeWidth={active ? 2 : 1.75} />
        {text}
      </Link>
    );
  };
  const go = (to: string, params?: Record<string, string>) => {
    setMore(false);
    void nav({ to, params } as never);
  };
  return (
    <>
      <nav
        aria-label="Mobile"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center side-scope border-t bg-sidebar pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {tab("/", LayoutDashboard, "Dashboard", true)}
        {tab("/tasks", ListChecks, "Tasks")}
        <div className="flex flex-1 justify-center">
          {canCreate ? (
            <Button
              size="icon"
              aria-label="New Task"
              onClick={() => act.newTask()}
              className="-mt-5 size-12 rounded-full shadow-lg"
            >
              <Plus className="!size-6" />
            </Button>
          ) : (
            <span className="w-12" />
          )}
        </div>
        {tab("/my-tasks", CheckSquare, "My Projects / Tasks", false, "My Work")}
        <button
          type="button"
          onClick={() => setMore(true)}
          className="flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate"
          aria-label="More"
        >
          <MoreHorizontal className="size-5" strokeWidth={1.75} />
          More
        </button>
      </nav>
      <Sheet open={more} onOpenChange={setMore}>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-2xl">
          <SheetHeader className="text-left">
            <SheetTitle>More</SheetTitle>
            <SheetDescription className="sr-only">Other sections</SheetDescription>
          </SheetHeader>
          <div className="mt-3 space-y-1">
            <p className="meta px-1 pt-1 font-medium uppercase tracking-wide">Categories</p>
            {lk.categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => go("/categories/$id", { id: c.id })}
                className="flex min-h-11 w-full items-center gap-3 rounded-lg px-1 text-left text-[14px] hover:bg-light-grey"
              >
                <CategoryIcon name={c.icon} color={c.color} size={28} />
                {c.name}
              </button>
            ))}
            <div className="my-2 border-t" />
            {[
              ...pms.map((e) => [e.to, e.icon, e.label]),
              ["/activity", History, "Activity History"],
              ["/planner", CalendarDays, "Planner & Checks"],
              ["/reports", BarChart3, "Reports"],
              ["/settings", SettingsIcon, "Settings"],
            ].map(([to, I, label]) => {
              const Icon = I as IconComponent;
              return (
                <button
                  key={to as string}
                  type="button"
                  onClick={() => go(to as string)}
                  className="flex min-h-11 w-full items-center gap-3 rounded-lg px-1 text-left text-[14px] hover:bg-light-grey"
                >
                  <Icon className="size-5 text-slate" strokeWidth={1.75} />
                  {label as string}
                </button>
              );
            })}
            <div className="my-2 border-t" />
            <button
              type="button"
              onClick={() => {
                setMore(false);
                act.focusQuickAdd();
              }}
              className="flex min-h-11 w-full items-center gap-3 rounded-lg px-1 text-left text-[14px] hover:bg-light-grey"
            >
              <Zap className="size-5 text-slate" strokeWidth={1.75} />
              Quick Add
            </button>
            {canInstall && (
              <button
                type="button"
                onClick={() => {
                  setMore(false);
                  void install();
                }}
                className="flex min-h-11 w-full items-center gap-3 rounded-lg px-1 text-left text-[14px] hover:bg-light-grey"
              >
                <Download className="size-5 text-slate" strokeWidth={1.75} />
                Install The NSGC Nexus
              </button>
            )}
            {iosHint && (
              <p className="px-1 py-2 text-[13px] text-slate">
                To install Nexus on this iPhone or iPad, tap Share, then &ldquo;Add to Home
                Screen&rdquo;.
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-x-4 px-1">
              <DarkModeSwitch />
              <FullscreenSwitch />
            </div>
            <button
              type="button"
              onClick={signOut}
              className="flex min-h-11 w-full items-center gap-3 rounded-lg px-1 text-left text-[14px] hover:bg-light-grey"
            >
              <LogOut className="size-5 text-slate" strokeWidth={1.75} />
              Sign out{member ? ` (${member.full_name})` : ""}
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function Shortcuts() {
  const act = useActions();
  const { scope } = useSession();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement;
      if (el.closest("input,textarea,select,[contenteditable=true]")) return;
      if (document.querySelector("[role=dialog],[role=alertdialog]")) return;
      if (e.key === "/") {
        e.preventDefault();
        document.getElementById("global-search")?.focus();
      } else if (canCreateTasks(scope) && (e.key === "n" || e.key === "N")) {
        e.preventDefault();
        act.newTask();
      } else if (canCreateTasks(scope) && (e.key === "q" || e.key === "Q")) {
        e.preventDefault();
        act.focusQuickAdd();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [act, scope]);
  return null;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { ready, scope } = useSession();
  const { dock } = useAppearance();
  const [collapsed, setCollapsedState] = useState(false);
  useEffect(() => setCollapsedState(window.localStorage.getItem(COLLAPSE_KEY) === "1"), []);
  const setCollapsed = (c: boolean) => {
    setCollapsedState(c);
    window.localStorage.setItem(COLLAPSE_KEY, c ? "1" : "0");
  };
  if (!ready)
    return (
      <div className="p-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="mt-4 h-40 w-full" />
      </div>
    );
  if (!scope) return <SignIn />;
  return (
    <LockGate key={scope.memberId}>
      <div className="min-h-screen">
        <Shortcuts />
        <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
        <MobileTop />
        <div
          className={cn(
            "min-h-screen transition-[padding] duration-150 max-md:pt-[var(--dock-t)]",
            dock === "left" && (collapsed ? "md:pl-16" : "md:pl-60"),
            dock === "right" && (collapsed ? "md:pr-16" : "md:pr-60"),
            dock === "top" && "md:pt-14",
            dock === "bottom" && "md:pb-14",
          )}
        >
          {children}
        </div>
        <MobileBar />
      </div>
    </LockGate>
  );
}
