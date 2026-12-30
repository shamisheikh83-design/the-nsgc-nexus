import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  BarChart3,
  CalendarDays,
  Check,
  ICON_PACKS,
  LayoutDashboard,
  LayoutGrid,
  ListChecks,
  Moon,
  PackGlyph,
  RotateCcw,
  Sun,
} from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  DOCKS,
  activeThemeId,
  chooseTheme,
  setBackground,
  setDock,
  setIconPack,
  setLogin,
  setLoginFit,
  toggleDarkMode,
  useAppearance,
  type Dock,
  type LoginId,
  type LoginFit,
} from "@/lib/appearance";
import { DEFAULT_STYLE, isStyle, type CardStyleId } from "@/lib/dashboardLayout";
import { usePrefs } from "@/lib/session";
import {
  BACKGROUNDS,
  DARK_THEMES,
  DEEP_THEMES,
  LIGHT_THEMES,
  RAISED,
  WHITE_THEMES,
  backgroundColor,
  palette,
  type ThemeDef,
} from "@/lib/themes";
import { tone } from "./bits";
import { CollapsibleSection, SectionGroup } from "./Section";
import { LOGIN_SCREENS, LoginLayout } from "./LoginScreens";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { FullscreenSwitch, SMALL_SWITCH } from "./Fullscreen";
import { CardStylePicker } from "./DashboardGrid";

/** Dark mode on/off. `compact` is an icon-only button for the collapsed sidebar. */
export function DarkModeSwitch({
  compact,
  small,
  className,
}: {
  compact?: boolean;
  small?: boolean;
  className?: string;
}) {
  const a = useAppearance();
  const dark = a.mode === "dark";
  if (compact)
    return (
      <Button
        variant="ghost"
        size="icon"
        role="switch"
        aria-checked={dark}
        aria-label="Dark mode"
        title={dark ? "Dark mode: on" : "Dark mode: off"}
        onClick={() => toggleDarkMode(!dark)}
        className={cn("size-8", className)}
      >
        {dark ? <Moon /> : <Sun />}
      </Button>
    );
  return (
    <label
      className={cn(
        "flex min-h-8 cursor-pointer items-center justify-between gap-2.5 text-[13px] font-medium text-slate max-md:min-h-11",
        small && "gap-1.5 whitespace-nowrap text-[12px]",
        className,
      )}
    >
      <span className="flex items-center gap-2">
        {!small && (dark ? <Moon className="size-4" /> : <Sun className="size-4" />)}
        Dark mode
        {!small && <span className="meta max-md:hidden">{dark ? "On" : "Off"}</span>}
      </span>
      <Switch
        checked={dark}
        onCheckedChange={toggleDarkMode}
        aria-label="Dark mode"
        className={cn(small && SMALL_SWITCH)}
      />
    </label>
  );
}

/** A tiny preview of a theme drawn with its own colours. */
function ThemePreview({ t }: { t: ThemeDef }) {
  const p = palette(t);
  return (
    <div
      className="flex h-[58px] overflow-hidden rounded-md border"
      style={{ background: p.bg, borderColor: p.border }}
      aria-hidden
    >
      <div
        className="w-[26%] space-y-1 p-1.5"
        style={{ background: p.side, borderRight: `1px solid ${p.border}` }}
      >
        <div className="h-1.5 rounded-sm" style={{ background: p.sideAccent }} />
        <div
          className="h-1.5 w-4/5 rounded-sm"
          style={{ background: p.sideMuted, opacity: 0.45 }}
        />
        <div
          className="h-1.5 w-3/5 rounded-sm"
          style={{ background: p.sideMuted, opacity: 0.45 }}
        />
      </div>
      <div className="flex-1 space-y-1 p-1.5">
        <div className="flex gap-1">
          <div className="h-3 w-7 rounded-sm" style={{ background: p.primary }} />
          <div
            className="h-3 flex-1 rounded-sm"
            style={{ background: p.surface, border: `1px solid ${p.border}` }}
          />
        </div>
        <div
          className="rounded-sm p-1"
          style={{
            background: p.surface,
            border: `1px solid ${p.border}`,
            boxShadow: t.white === "raised" ? RAISED : undefined,
          }}
        >
          <div className="h-1 w-2/3 rounded-sm" style={{ background: p.navy }} />
          <div className="mt-1 h-1 w-1/2 rounded-sm" style={{ background: p.slate }} />
        </div>
      </div>
    </div>
  );
}

function ThemeGrid({
  title,
  hint,
  themes,
  selected,
  current,
}: {
  title: string;
  hint: string;
  themes: ThemeDef[];
  selected: string;
  current: string;
}) {
  return (
    <div>
      <h4 className="text-[13.5px] font-semibold">{title}</h4>
      <p className="meta mb-2.5">{hint}</p>
      <div
        role="radiogroup"
        aria-label={title}
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
      >
        {themes.map((t) => {
          const on = t.id === selected;
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => chooseTheme(t.id)}
              className={cn(
                "rounded-lg border p-1.5 text-left transition-colors hover:bg-light-grey/60 max-md:min-h-11",
                on ? "border-st-blue ring-2 ring-st-blue/40" : "border-border",
              )}
            >
              <ThemePreview t={t} />
              <span className="mt-1.5 flex items-center justify-between gap-1 px-0.5 text-[12.5px] font-medium">
                {t.label}
                {on && (
                  <Check
                    className="size-3.5 text-st-blue"
                    aria-label={t.id === current ? "In use" : "Selected"}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** A stand-in for the sign-in form, so the designs can be shown without a real form. */
function StubCard() {
  return (
    <div className="card-surface w-full max-w-sm space-y-3 p-6" aria-hidden>
      <div className="h-6 w-24 rounded bg-light-grey" />
      <div className="h-9 rounded-md border" />
      <div className="h-9 rounded-md border" />
      <div className="h-10 rounded-md bg-primary" />
    </div>
  );
}
/** The real design, drawn small. */
function LoginThumb({ id }: { id: LoginId }) {
  return (
    <div
      className="relative aspect-[16/10] overflow-hidden rounded-md border bg-background"
      aria-hidden
    >
      <div className="pointer-events-none absolute left-0 top-0 h-[400%] w-[400%] origin-top-left scale-[.25]">
        <LoginLayout variant={id} contained>
          <StubCard />
        </LoginLayout>
      </div>
    </div>
  );
}
function LoginPicker() {
  const a = useAppearance();
  const [view, setView] = useState<LoginId | null>(null);
  return (
    <>
      <div className="mb-4">
        <p className="mb-1.5 text-[13.5px] font-semibold">Scale and screen ratio</p>
        <div
          role="radiogroup"
          aria-label="Login screen fit"
          className="grid grid-cols-1 gap-2 sm:grid-cols-2"
        >
          {(
            [
              [
                "actual",
                "Fit to screen (100%)",
                "Normal size at 100% zoom, filling the screen. Scrolls if the window is small.",
              ],
              [
                "scale",
                "Fit to scale",
                "Scales the whole design up or down to fit any window or screen ratio, with no scrolling.",
              ],
            ] as [LoginFit, string, string][]
          ).map(([id, t, d]) => {
            const on = a.loginFit === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={t}
                onClick={() => setLoginFit(id)}
                className={cn(
                  "flex min-h-11 flex-col rounded-lg border p-2.5 text-left hover:bg-light-grey/60",
                  on ? "border-st-blue ring-2 ring-st-blue/40" : "border-border",
                )}
              >
                <span className="flex items-center justify-between text-[13.5px] font-semibold">
                  {t}
                  {on && <Check className="size-4 text-st-blue" aria-label="In use" />}
                </span>
                <span className="meta">{d}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div
        role="radiogroup"
        aria-label="Login screen"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        {LOGIN_SCREENS.map((l) => {
          const on = a.login === l.id;
          return (
            <div
              key={l.id}
              className={cn(
                "flex flex-col rounded-lg border p-2",
                on ? "border-st-blue ring-2 ring-st-blue/40" : "border-border",
              )}
            >
              <button
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={l.label}
                onClick={() => setLogin(l.id)}
                className="rounded-md text-left hover:bg-light-grey/60"
              >
                <LoginThumb id={l.id} />
                <span className="mt-2 flex items-center justify-between px-0.5 text-[13.5px] font-semibold">
                  {l.label}
                  {on && <Check className="size-4 text-st-blue" aria-label="In use" />}
                </span>
                <span className="meta block px-0.5 pb-1">{l.purpose}</span>
              </button>
              <Button
                variant="outline"
                size="sm"
                className="mt-auto max-md:min-h-11"
                onClick={() => setView(l.id)}
              >
                Preview full size
              </Button>
            </div>
          );
        })}
      </div>
      <Dialog open={!!view} onOpenChange={(o) => !o && setView(null)}>
        <DialogContent className="h-[88vh] max-w-6xl grid-rows-[auto_1fr] gap-3 p-4">
          <DialogHeader>
            <DialogTitle>{LOGIN_SCREENS.find((l) => l.id === view)?.label}</DialogTitle>
            <DialogDescription>
              How the sign-in screen looks with this design (the form is a stand-in).
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 overflow-auto rounded-lg border">
            {view && (
              <LoginLayout variant={view} contained fit={a.loginFit}>
                <StubCard />
              </LoginLayout>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

const SAMPLE_ICONS = [
  "LayoutDashboard",
  "ListChecks",
  "CalendarDays",
  "BarChart3",
  "Settings",
  "Bell",
  "Users",
  "Search",
];

function IconPackPicker() {
  const a = useAppearance();
  return (
    <div
      role="radiogroup"
      aria-label="Icon pack"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
    >
      {ICON_PACKS.map((p) => {
        const on = p.id === a.icons;
        return (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => setIconPack(p.id)}
            className={cn(
              "rounded-lg border p-3 text-left transition-colors hover:bg-light-grey/60 max-md:min-h-11",
              on ? "border-st-blue ring-2 ring-st-blue/40" : "border-border",
            )}
          >
            <span className="flex items-center justify-between text-[13.5px] font-semibold">
              {p.label}
              {on && <Check className="size-4 text-st-blue" aria-label="In use" />}
            </span>
            <span className="meta mb-2 block">{p.hint}</span>
            <span
              className="flex flex-wrap gap-2 text-slate"
              style={
                p.accent ? { color: `color-mix(in srgb, ${p.accent} 72%, var(--navy))` } : undefined
              }
            >
              {SAMPLE_ICONS.map((n) => (
                <PackGlyph key={n} name={n} pack={p} className="size-5" />
              ))}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function BackgroundPicker() {
  const a = useAppearance();
  const opts = [{ id: "theme", label: "Theme default", h: 0, s: 0 }, ...BACKGROUNDS];
  return (
    <div
      role="radiogroup"
      aria-label="Background colour"
      className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-7"
    >
      {opts.map((b) => {
        const on = a.bg === b.id;
        const color =
          b.id === "theme"
            ? palette({ id: "x", label: "", mode: a.mode, h: 0, s: 0 }).bg
            : backgroundColor(b, a.mode);
        return (
          <button
            key={b.id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={b.label}
            onClick={() => setBackground(b.id)}
            className={cn(
              "rounded-lg border p-1.5 text-left transition-colors hover:bg-light-grey/60 max-md:min-h-11",
              on ? "border-st-blue ring-2 ring-st-blue/40" : "border-border",
            )}
          >
            <span
              className="block h-10 rounded-md border"
              style={
                b.id === "theme"
                  ? {
                      background:
                        "repeating-linear-gradient(45deg, var(--background), var(--background) 6px, var(--light-grey) 6px, var(--light-grey) 12px)",
                    }
                  : { background: color }
              }
              aria-hidden
            />
            <span className="mt-1.5 flex items-center justify-between gap-1 px-0.5 text-[12.5px] font-medium">
              {b.label}
              {on && <Check className="size-3.5 text-st-blue" aria-hidden />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

const DOCK_TEXT: Record<Dock, string> = {
  left: "Left",
  right: "Right",
  top: "Top",
  bottom: "Bottom",
};
function DockPicker() {
  const a = useAppearance();
  return (
    <div
      role="radiogroup"
      aria-label="Panel position"
      className="grid grid-cols-2 gap-3 sm:grid-cols-4"
    >
      {DOCKS.map((d) => {
        const on = a.dock === d;
        const bar =
          d === "left"
            ? "inset-y-0 left-0 w-1/4"
            : d === "right"
              ? "inset-y-0 right-0 w-1/4"
              : d === "top"
                ? "inset-x-0 top-0 h-1/4"
                : "inset-x-0 bottom-0 h-1/4";
        return (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => setDock(d)}
            className={cn(
              "rounded-lg border p-1.5 text-left transition-colors hover:bg-light-grey/60 max-md:min-h-11",
              on ? "border-st-blue ring-2 ring-st-blue/40" : "border-border",
            )}
          >
            <span
              className="relative block h-14 overflow-hidden rounded-md border bg-background"
              aria-hidden
            >
              <span className={cn("absolute bg-sidebar-accent", bar)} />
            </span>
            <span className="mt-1.5 flex items-center justify-between gap-1 px-0.5 text-[12.5px] font-medium">
              {DOCK_TEXT[d]}
              {on && <Check className="size-3.5 text-st-blue" aria-hidden />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** A small copy of the app drawn with the live theme, background, icons and panel position. */
function AppearancePreview() {
  const { dock } = useAppearance();
  const row = dock === "top" || dock === "bottom";
  const nav: [typeof LayoutDashboard, string][] = [
    [LayoutDashboard, "Dashboard"],
    [ListChecks, "All Tasks"],
    [CalendarDays, "Planner & Checks"],
    [BarChart3, "Reports"],
  ];
  return (
    <section className="card-surface p-3" aria-label="Preview">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="section-title">Preview</h3>
        <span className="meta">Changes show here and across the whole app straight away</span>
      </div>
      <div
        data-testid="appearance-preview"
        className={cn(
          "flex h-[230px] overflow-hidden rounded-lg border bg-background",
          dock === "left" && "flex-row",
          dock === "right" && "flex-row-reverse",
          dock === "top" && "flex-col",
          dock === "bottom" && "flex-col-reverse",
        )}
      >
        <div
          className={cn(
            "side-scope flex shrink-0 gap-1 bg-sidebar p-2 text-sidebar-foreground",
            row ? "h-11 flex-row items-center border-b" : "w-36 flex-col border-r",
            dock === "bottom" && "border-b-0 border-t",
            dock === "right" && "border-l border-r-0",
            "border-sidebar-border",
          )}
        >
          <span
            className={cn(
              "flex items-center gap-1 px-1 text-[11.5px] font-semibold",
              !row && "mb-1",
            )}
          >
            <span className="grid size-5 place-items-center rounded bg-primary text-[10px] text-primary-foreground">
              N
            </span>
            <span className={cn("whitespace-nowrap", row && "max-sm:hidden")}>The NSGC Nexus</span>
          </span>
          {nav.map(([Icon, label], i) => (
            <span
              key={label}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[11.5px]",
                i === 0 ? "bg-sidebar-accent font-medium" : "text-sidebar-foreground/80",
              )}
            >
              <Icon className="nav-icon size-3.5 shrink-0" />
              <span className={cn(row && "max-sm:hidden")}>{label}</span>
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1 space-y-2 overflow-hidden p-3">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-navy">Dashboard</span>
            <span className="rounded-md bg-primary px-2.5 py-1 text-[11px] font-medium text-primary-foreground">
              New Task
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              ["5", "Open"],
              ["2", "Overdue"],
              ["1", "Closed"],
            ].map(([n, l]) => (
              <div key={l} className="rounded-lg border bg-card px-2.5 py-2">
                <div className="text-[17px] font-semibold leading-none text-navy">{n}</div>
                <div className="mt-1 text-[11px] text-slate">{l}</div>
              </div>
            ))}
          </div>
          <div className="rounded-lg border bg-card">
            {[
              ["T-001", "Renew trade licence", "#d9534f", "High"],
              ["T-002", "Approve campaign creative", "#d99a35", "Medium"],
            ].map(([c, t, col, pri]) => (
              <div
                key={c}
                className="flex items-center gap-2 border-b px-2.5 py-1.5 text-[11.5px] last:border-0"
              >
                <span className="text-slate">{c}</span>
                <span className="flex-1 truncate text-navy">{t}</span>
                <span
                  className="rounded px-1.5 py-0.5 text-[10.5px] font-medium"
                  style={{ background: col + "26", color: tone(col!) }}
                >
                  {pri}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Settings > Appearance: available to everyone, applies to this device (and, for the dashboard, this login). */
/** Edit and reset the cards of one page, and choose their style. */
function CardLayoutTools({
  name,
  link,
  onReset,
  style,
  onStyle,
  startOpen,
}: {
  name: string;
  link: ReactNode;
  onReset: () => void;
  style: string | undefined;
  onStyle: (id: CardStyleId) => void;
  startOpen?: boolean;
}) {
  return (
    <section aria-label={`${name} cards`}>
      <h3 className="mb-2 text-[14px] font-semibold">{name}</h3>
      <div className="mb-3 flex flex-wrap gap-2">
        <Button asChild>{link}</Button>
        <Button
          variant="outline"
          onClick={() => {
            onReset();
            toast.success(`${name}: layout and style reset`);
          }}
        >
          <RotateCcw />
          Reset layout and style
        </Button>
      </div>
      <CardStylePicker
        title={`${name} card styles`}
        startOpen={startOpen}
        styleId={isStyle(style) ? style : DEFAULT_STYLE}
        onStyle={onStyle}
      />
    </section>
  );
}

export function AppearancePanel() {
  const a = useAppearance();
  const [prefs, setPrefs] = usePrefs();
  const current = activeThemeId(a);
  return (
    <div className="space-y-4">
      <AppearancePreview />
      <SectionGroup storageKey="appearance-open" defaultOpen="ap-themes">
        <CollapsibleSection
          id="ap-themes"
          title="Themes and dark mode"
          hint="Light, white, deep colour and dark themes. Opening one section closes the others."
        >
          <div className="space-y-5">
            <div>
              <div className="flex flex-wrap items-center gap-x-10 max-md:justify-between max-md:gap-x-2">
                <DarkModeSwitch className="text-[14px] [&_svg]:max-sm:hidden" />
                <FullscreenSwitch className="text-[14px] [&_svg]:max-sm:hidden" />
              </div>
              <p className="meta mt-1">
                Dark mode uses your chosen dark theme; switching it off returns to your chosen light
                theme. You can also flip it from the menu under the app name.
              </p>
            </div>
            <ThemeGrid
              title="Light themes"
              hint="Soft mid-tone colours. The Nexus default is the original look."
              themes={LIGHT_THEMES}
              selected={a.light}
              current={current}
            />
            <ThemeGrid
              title="White themes"
              hint="White page, panel and cards: flat, slightly raised, or raised with burgundy text."
              themes={WHITE_THEMES}
              selected={a.light}
              current={current}
            />
            <ThemeGrid
              title="Deep colour themes"
              hint="A light page with a dark-coloured navigation panel and bolder accents."
              themes={DEEP_THEMES}
              selected={a.light}
              current={current}
            />
            <ThemeGrid
              title="Dark themes"
              hint="Choosing one turns dark mode on."
              themes={DARK_THEMES}
              selected={a.dark}
              current={current}
            />
          </div>
        </CollapsibleSection>
        <CollapsibleSection
          id="ap-bg"
          title="Background colours"
          hint="The page behind the cards. Themes colour everything else, including the navigation panel."
        >
          <BackgroundPicker />
        </CollapsibleSection>
        <CollapsibleSection
          id="ap-dock"
          title="Navigation panel position"
          hint="Dock the panel to the left, right, top or bottom of the screen (phones always use the bottom bar)"
        >
          <DockPicker />
        </CollapsibleSection>
        <CollapsibleSection
          id="ap-icons"
          title="Icon packs"
          hint="Restyle every icon in the app. Packs use open-licensed icon sets in each system's style."
        >
          <IconPackPicker />
        </CollapsibleSection>
        <CollapsibleSection
          id="ap-login"
          title="Login screen"
          hint="Ten designs for the sign-in screen, and how they fit the screen. What you pick is shown on this device before anyone signs in."
        >
          <LoginPicker />
        </CollapsibleSection>
        <CollapsibleSection
          id="ap-cards"
          title="Dashboard and report cards"
          hint="Move and resize the cards, and pick how they look. Saved for your login on this device."
        >
          <div className="space-y-6">
            <CardLayoutTools
              name="Dashboard"
              startOpen
              link={
                <Link to="/" search={{ edit: true } as never}>
                  <LayoutGrid />
                  Edit dashboard layout
                </Link>
              }
              onReset={() => setPrefs({ dashLayout: undefined, dashStyle: undefined })}
              style={prefs.dashStyle}
              onStyle={(id) => setPrefs({ dashStyle: id })}
            />
            <CardLayoutTools
              name="Reports, Charts & tables"
              link={
                <Link to="/reports" search={{ edit: true }}>
                  <LayoutGrid />
                  Edit reports layout
                </Link>
              }
              onReset={() => setPrefs({ reportLayout: undefined, reportStyle: undefined })}
              style={prefs.reportStyle}
              onStyle={(id) => setPrefs({ reportStyle: id })}
            />
          </div>
        </CollapsibleSection>
      </SectionGroup>
    </div>
  );
}
