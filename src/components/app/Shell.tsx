import { useAutoRefresh } from "@/lib/useAutoRefresh";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  Download,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  LayoutDashboard,
  ListChecks,
  LogOut,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings as SettingsIcon,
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
import { isActive, useMenu, type MenuEntry } from "@/components/pms/nav";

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

/** The database doesn't answer yet. The app keeps asking; this is never a reason to show another sign-in. */
function Connecting() {
  const { retryNow } = useSession();
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div role="status" className="card-surface w-full max-w-sm space-y-4 p-6">
        <Logo />
        <h1 className="page-title">Connecting…</h1>
        <p className="text-[13.5px] text-slate">
          Nexus can&apos;t reach your data yet. Your internet may be slow or switched off. It keeps
          trying, and opens by itself as soon as there is an answer. Everything you saved is safe.
        </p>
        <Button className="w-full max-md:min-h-11" onClick={retryNow}>
          Try now
        </Button>
      </div>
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

/** Side panel: rows share the free height up to 38 px each; the rest becomes the space between them. */
const MENU_ROW = "min-h-[30px] max-h-[38px] flex-1 basis-[30px] pointer-coarse:min-h-9";

function NavItem({
  to,
  icon: I,
  label,
  badge,
  collapsed,
  row,
  also,
}: {
  to: string;
  icon: IconComponent;
  label: string;
  badge?: number;
  collapsed: boolean;
  /** horizontal panel (docked top or bottom) */
  row?: boolean;
  /** pages opened from this one */
  also?: string[];
}) {
  const loc = useLocation();
  const active = isActive({ to, also }, loc.pathname);
  return (
    <Link
      to={to}
      title={collapsed ? label : undefined}
      aria-label={label}
      className={cn(
        "flex shrink-0 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent/60",
        row ? "h-9" : MENU_ROW,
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

/** The app's icon and name: a click opens who is signed in, the panel position, dark mode, full screen and Sign out. */
function AppMenu({ small, side = "bottom" }: { small?: boolean; side?: "top" | "bottom" }) {
  const { member, signOut } = useSession();
  const { dock } = useAppearance();
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="The NSGC Nexus menu"
          title="Open the app menu"
          className="flex shrink-0 items-center gap-1 rounded-lg p-1 hover:bg-sidebar-accent/60 max-md:min-h-11"
        >
          <Logo small={small} size={28} />
          {!small && (
            <ChevronDown
              className={cn("size-4 text-slate transition-transform", open && "rotate-180")}
            />
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side={side}
        collisionPadding={8}
        aria-label="App menu"
        className="side-scope w-64 bg-sidebar p-3 text-sidebar-foreground"
      >
        {member && (
          <div className="flex items-center gap-2.5 border-b border-sidebar-border pb-3">
            <Avatar name={member.full_name} size={36} />
            <div className="min-w-0 flex-1">
              <p className="break-words text-[14px] font-medium">{member.full_name}</p>
              <p className="meta">
                {roleLabel(member.role)} · {accessLabel(member.access)}
              </p>
            </div>
          </div>
        )}
        {/* a phone always has its bar at the bottom, so there is nothing to move there */}
        <div className="border-b border-sidebar-border py-2.5 max-md:hidden">
          <p id="dock-label" className="mb-1.5 flex items-center gap-2 text-[12px] font-medium">
            <Move className="size-4" />
            Move tool bar
          </p>
          <div role="radiogroup" aria-labelledby="dock-label" className="grid grid-cols-4 gap-1">
            {DOCKS.map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={dock === d}
                onClick={() => {
                  setOpen(false);
                  setDock(d);
                }}
                className={cn(
                  "h-8 rounded-md border border-sidebar-border text-[12px] font-medium hover:bg-sidebar-accent/60",
                  dock === d &&
                    "border-primary bg-primary text-primary-foreground hover:bg-primary",
                )}
              >
                {DOCK_LABEL[d]}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 border-b border-sidebar-border py-1.5">
          <DarkModeSwitch small />
          <FullscreenSwitch small />
        </div>
        <Button
          variant="ghost"
          onClick={signOut}
          className="mt-1.5 w-full justify-start px-2 max-md:min-h-11"
        >
          <LogOut />
          Sign out
        </Button>
      </PopoverContent>
    </Popover>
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

/** One menu item of the side panel. Categories open and close as a list; the rest are links. */
function MenuItem({ e, collapsed, badge }: { e: MenuEntry; collapsed: boolean; badge?: number }) {
  const [open, setOpen] = useState(false);
  if (e.list && !collapsed)
    return (
      <div className={cn("flex flex-col", open ? "shrink-0" : MENU_ROW)}>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex min-h-[30px] w-full flex-1 items-center gap-2.5 rounded-lg pointer-coarse:min-h-9 px-2.5 text-[13.5px] font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent/60"
        >
          <e.icon className="nav-icon size-[18px]" strokeWidth={1.75} />
          <span className="flex-1 text-left">{e.label}</span>
          <ChevronDown className={cn("size-4 transition-transform", !open && "-rotate-90")} />
        </button>
        {open && <CategoryLinks />}
      </div>
    );
  return (
    <NavItem
      to={e.to}
      also={e.also}
      icon={e.icon}
      label={e.label}
      badge={badge}
      collapsed={collapsed}
    />
  );
}

/** A button of the horizontal panel that opens a list. */
function RowMenu({
  label,
  icon: I,
  side,
  lit,
  children,
}: {
  label: string;
  icon: IconComponent;
  side: "top" | "bottom";
  lit?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2 text-[13.5px] font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent/60",
            lit && "bg-sidebar-accent text-sidebar-foreground",
          )}
        >
          <I className="nav-icon size-[18px]" strokeWidth={1.75} />
          {label}
          <ChevronDown className="size-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side={side}
        className="side-scope max-h-[70vh] w-60 overflow-y-auto bg-sidebar p-2"
        onClick={() => setOpen(false)}
      >
        {children}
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
  const { scope } = useSession();
  const act = useActions();
  const overdue = useMyOverdue();
  const { dock } = useAppearance();
  const loc = useLocation();
  const menu = useMenu();
  const badgeOf = (e: MenuEntry) => (e.to === "/my-tasks" ? overdue.data : undefined);
  const canCreate = canCreateTasks(scope);
  const { canInstall, install } = useInstall();
  const row = dock === "top" || dock === "bottom";
  const side = dock === "top" ? "bottom" : "top";
  // a bar has room for the items down to Categories; the rest, in the same order, are under More
  const cut = menu.findIndex((e) => e.list) + 1;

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
        <AppMenu side={side} />
        <nav className="mx-1 flex min-w-0 flex-1 items-center overflow-x-auto" aria-label="Main">
          {menu.slice(0, cut).map((e) =>
            e.list ? (
              <RowMenu key={e.to} label={e.label} icon={e.icon} side={side}>
                <CategoryLinks />
              </RowMenu>
            ) : (
              <NavItem
                key={e.to}
                to={e.to}
                also={e.also}
                icon={e.icon}
                label={e.label}
                badge={badgeOf(e)}
                collapsed={false}
                row
              />
            ),
          )}
          <RowMenu
            label="More"
            icon={MoreHorizontal}
            side={side}
            lit={menu.slice(cut).some((e) => isActive(e, loc.pathname))}
          >
            {menu.slice(cut).map((e) => (
              <MenuItem key={e.to} e={e} collapsed={false} />
            ))}
          </RowMenu>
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
          collapsed ? "justify-center" : "justify-between pl-2 pr-1.5",
        )}
      >
        <AppMenu small={collapsed} />
        {!collapsed && (
          <span className="flex items-center">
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
      <nav className="min-h-0 flex-1 overflow-y-auto px-3" aria-label="Main">
        {/* the menu fills three quarters of the panel; it only scrolls when a long list is open in a short window */}
        <div className="flex min-h-[min(75dvh,100%)] flex-col justify-between">
          {menu.map((e) => (
            <MenuItem key={e.to} e={e} collapsed={collapsed} badge={badgeOf(e)} />
          ))}
        </div>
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
    </aside>
  );
}

/** Phones: the app menu on the left and the signed-in person's initials on the right, on every page. */
function MobileTop() {
  const { member } = useSession();
  return (
    <div
      data-testid="mobile-top"
      className="side-scope fixed inset-x-0 top-0 z-30 flex h-[var(--dock-t)] items-center justify-between gap-3 border-b border-sidebar-border bg-sidebar pl-3 pr-4 pt-[env(safe-area-inset-top)] text-sidebar-foreground md:hidden print:hidden"
    >
      <AppMenu />
      {member && (
        <span title={member.full_name}>
          <Avatar name={member.full_name} size={28} />
        </span>
      )}
    </div>
  );
}

function MobileBar() {
  const act = useActions();
  const nav = useNavigate();
  const loc = useLocation();
  const { scope } = useSession();
  const lk = useLookups();
  const [more, setMore] = useState(false);
  // the bottom bar already has these three
  const rest = useMenu().filter((e) => !["/", "/tasks", "/my-tasks"].includes(e.to));
  const [cats, setCats] = useState(false);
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
            {rest.map((e) => (
              <div key={e.to}>
                <button
                  type="button"
                  aria-expanded={e.list ? cats : undefined}
                  onClick={() => (e.list ? setCats((o) => !o) : go(e.to))}
                  className={cn(
                    "flex min-h-11 w-full items-center gap-3 rounded-lg px-1 text-left text-[14px] hover:bg-light-grey",
                    !e.list && isActive(e, loc.pathname) && "font-semibold text-navy",
                  )}
                >
                  <e.icon className="size-5 text-slate" strokeWidth={1.75} />
                  <span className="flex-1">{e.label}</span>
                  {e.list && (
                    <ChevronDown
                      className={cn("size-4 transition-transform", !cats && "-rotate-90")}
                    />
                  )}
                </button>
                {e.list && cats && (
                  <div className="ml-4 border-l pl-3">
                    {lk.categories.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => go("/categories/$id", { id: c.id })}
                        className="flex min-h-11 w-full items-center gap-3 rounded-lg px-1 text-left text-[14px] hover:bg-light-grey"
                      >
                        <CategoryIcon name={c.icon} color={c.color} size={26} />
                        {c.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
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

function AutoRefresh() {
  useAutoRefresh();
  return null;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { ready, scope, trouble } = useSession();
  const { dock } = useAppearance();
  const [collapsed, setCollapsedState] = useState(false);
  useEffect(() => setCollapsedState(window.localStorage.getItem(COLLAPSE_KEY) === "1"), []);
  const setCollapsed = (c: boolean) => {
    setCollapsedState(c);
    window.localStorage.setItem(COLLAPSE_KEY, c ? "1" : "0");
  };
  if (!ready && trouble > 0) return <Connecting />;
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
        <AutoRefresh />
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
