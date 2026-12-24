import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  CalendarDays,
  Check,
  Download,
  LayoutDashboard,
  ListChecks,
  Palette,
  ShieldCheck,
  Upload,
  Users,
} from "@/lib/icons";
import { useAppearance, type LoginFit, type LoginId } from "@/lib/appearance";
import { FullscreenSwitch } from "./Fullscreen";
import { cn } from "@/lib/utils";
import { NexusMark } from "./bits";

export const LOGIN_SCREENS: { id: LoginId; label: string; purpose: string }[] = [
  {
    id: "classic",
    label: "Classic",
    purpose: "Calm and quick: the sign-in card with the app's ideas as a single line.",
  },
  {
    id: "split",
    label: "Split Showcase",
    purpose: "A brand panel that explains what Nexus is for, beside the form.",
  },
  {
    id: "preview",
    label: "Dashboard Preview",
    purpose: "Shows what you will see after signing in: cards, projects, subtasks.",
  },
  {
    id: "night",
    label: "Focus Night",
    purpose: "A dark, glowing welcome with a tile for every part of the app.",
  },
  {
    id: "journey",
    label: "Workflow Journey",
    purpose: "Walks from company to project, task and subtask, then done.",
  },
  {
    id: "executive",
    label: "Executive Navy",
    purpose: "Formal navy brief for management: headline figures and the ten ideas, numbered.",
  },
  {
    id: "aurora",
    label: "Aurora Glass",
    purpose: "Soft colour and a frosted card, with every idea as a floating pill.",
  },
  {
    id: "bento",
    label: "Bento Board",
    purpose: "A tidy board of coloured tiles, one per idea, with the form in the middle.",
  },
  {
    id: "team",
    label: "Team Spotlight",
    purpose: "Meet the team: member cards with their roles, tasks and handed-over subtasks.",
  },
  {
    id: "tour",
    label: "Guided Tour",
    purpose: "Pick any idea on the left and read what it does before you sign in.",
  },
];

/** Every idea in Nexus, in one place, so each login design can speak about all of them. */
export const CONCEPTS = [
  {
    Icon: ListChecks,
    title: "Tasks",
    text: "Every task has a Task ID, an owner, a due date, a status and a full history.",
  },
  {
    Icon: Briefcase,
    title: "Projects and companies",
    text: "Group tasks under projects; each project belongs to a company and has a lead.",
  },
  {
    Icon: Users,
    title: "Subtasks and teamwork",
    text: "Split a task into parts and hand each part to a colleague. The owner closes it.",
  },
  {
    Icon: LayoutDashboard,
    title: "Dashboard",
    text: "KPI cards, a card for every team member, ageing and what needs attention today.",
  },
  {
    Icon: CalendarDays,
    title: "Calendar and activity",
    text: "See work on its due date, and everything that ever happened to a task.",
  },
  {
    Icon: BarChart3,
    title: "Reports",
    text: "Charts and tables for management, exported to Excel or PDF.",
  },
  {
    Icon: ShieldCheck,
    title: "Roles and access",
    text: "App Control roles and job roles decide who sees and changes what.",
  },
  {
    Icon: Upload,
    title: "Excel import",
    text: "Bring your existing spreadsheet in safely, with a preview before anything is saved.",
  },
  {
    Icon: Palette,
    title: "Make it yours",
    text: "27 themes, dark mode, icon packs, and a navigation panel on any side.",
  },
  {
    Icon: Download,
    title: "Works anywhere",
    text: "Install it like an app on a computer or phone; a manual and tutorial are built in.",
  },
] as const;

const Brand = ({
  size = 44,
  light,
  stacked,
}: {
  size?: number;
  light?: boolean;
  stacked?: boolean;
}) => (
  <div className={cn("flex items-center gap-3", stacked && "flex-col text-center")}>
    <NexusMark size={size} />
    <span
      className={cn("text-[22px] font-semibold tracking-tight", light ? "text-white" : "text-navy")}
    >
      The NSGC Nexus
    </span>
  </div>
);

/* 1 ---------------------------------------------------------------------------------------- */
function Classic({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-6 bg-background px-4 py-10">
      <Brand />
      <p className="max-w-md text-center text-[14px] text-slate">
        Tasks, projects and subtasks for your whole team, with a dashboard, calendar and reports for
        management.
      </p>
      {children}
      <ul className="flex max-w-xl flex-wrap justify-center gap-2" aria-label="What Nexus does">
        {CONCEPTS.map((c) => (
          <li
            key={c.title}
            className="flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-[12px] font-medium text-slate"
          >
            <c.Icon className="size-3.5" aria-hidden />
            {c.title}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* 2 ---------------------------------------------------------------------------------------- */
function Split({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-full bg-background @3xl:grid-cols-[1.05fr_1fr]">
      <section
        aria-label="About Nexus"
        className="flex flex-col justify-center gap-6 p-8 text-white @3xl:p-12"
        style={{ background: "linear-gradient(145deg, #5e1236 0%, #8a1c4a 38%, #14707a 100%)" }}
      >
        <Brand light size={52} />
        <h1 className="max-w-lg text-[28px] font-semibold leading-tight @3xl:text-[34px]">
          Every task, every project, every person, in one place.
        </h1>
        <p className="max-w-lg text-[14.5px] text-white/85">
          Nexus keeps the work of a team and its management together: who does what, by when, and
          how it is going.
        </p>
        <ul className="hidden gap-3 @3xl:grid @3xl:grid-cols-2" aria-label="What Nexus does">
          {CONCEPTS.slice(0, 8).map((c) => (
            <li key={c.title} className="flex gap-2.5 rounded-xl bg-white/10 p-3 backdrop-blur-sm">
              <c.Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
              <span>
                <b className="block text-[13.5px]">{c.title}</b>
                <span className="text-[12px] leading-snug text-white/80">{c.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
      <div className="flex items-center justify-center p-6">{children}</div>
    </div>
  );
}

/* 3 ---------------------------------------------------------------------------------------- */
function MockDashboard() {
  const kpis: [string, string][] = [
    ["15", "Open tasks"],
    ["4", "Overdue"],
    ["3", "Closed this month"],
  ];
  return (
    <div aria-hidden className="w-full max-w-[520px] rounded-2xl border bg-card p-4 shadow-xl">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-[14px] font-semibold text-navy">Dashboard</span>
        <span className="rounded-md bg-primary px-2.5 py-1 text-[11px] font-medium text-primary-foreground">
          + New Task
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {kpis.map(([n, l]) => (
          <div key={l} className="rounded-lg border p-2.5">
            <div className="text-[20px] font-bold leading-none text-navy">{n}</div>
            <div className="mt-1 text-[11px] text-slate">{l}</div>
          </div>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {[
          ["Maya Chen", "Manager", [2, 2, 1]],
          ["Daniel Ortiz", "Executive", [3, 0, 1]],
        ].map(([n, r, v]) => (
          <div key={String(n)} className="rounded-lg border p-2.5">
            <div className="text-[12.5px] font-semibold text-navy">{n as string}</div>
            <div className="text-[10.5px] text-slate">{r as string}</div>
            <div className="mt-2 flex gap-1.5">
              {(v as number[]).map((x, i) => (
                <span
                  key={i}
                  className="flex-1 rounded bg-light-grey py-1 text-center text-[11px] font-semibold text-navy"
                >
                  {x}
                  <span className="block text-[9px] font-normal text-slate">
                    {["Open", "In progress", "Closed"][i]}
                  </span>
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 rounded-lg border p-2.5">
        <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-navy">
          <Briefcase className="size-3.5" /> Website Relaunch{" "}
          <span className="font-normal text-slate">· Northwind Trading</span>
        </div>
        {["Wireframes", "Copywriting", "Build the pages"].map((t, i) => (
          <div key={t} className="flex items-center gap-2 py-0.5 text-[11.5px] text-slate">
            <span
              className={cn(
                "grid size-4 place-items-center rounded border",
                i === 1 && "border-[#26966f] bg-[#26966f] text-white",
              )}
            >
              {i === 1 && <Check className="size-3" />}
            </span>
            {t}
          </div>
        ))}
      </div>
      <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-light-grey">
        <span className="w-[45%] bg-[#4388d6]" />
        <span className="w-[25%] bg-[#d99a35]" />
        <span className="w-[12%] bg-[#d9534f]" />
      </div>
      <div className="mt-1 text-[10.5px] text-slate">
        Task ageing: how long open tasks have waited
      </div>
    </div>
  );
}
function Preview({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-full bg-background @3xl:grid-cols-[minmax(340px,1fr)_1.25fr]">
      <div className="flex flex-col justify-center gap-5 p-8 @3xl:p-12">
        <Brand />
        <div>
          <h1 className="text-[24px] font-semibold leading-tight text-navy">
            See where everything stands.
          </h1>
          <p className="mt-1.5 text-[13.5px] text-slate">
            Sign in to your dashboard: your tasks, your projects, the subtasks colleagues have
            handed you, and the whole team at a glance.
          </p>
        </div>
        {children}
      </div>
      <section
        aria-label="A look inside Nexus"
        className="hidden flex-col items-center justify-center gap-5 bg-soft-blue p-10 @3xl:flex"
      >
        <MockDashboard />
        <ul
          className="grid max-w-[520px] grid-cols-2 gap-x-6 gap-y-2 text-[12.5px] text-slate"
          aria-label="What Nexus does"
        >
          {CONCEPTS.slice(1, 9).map((c) => (
            <li key={c.title} className="flex items-center gap-2">
              <c.Icon className="size-4 shrink-0 text-navy" aria-hidden />
              {c.title}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/* 4 ---------------------------------------------------------------------------------------- */
function Night({ children }: { children: ReactNode }) {
  return (
    <div
      className="relative flex min-h-full flex-col items-center gap-7 overflow-hidden px-4 py-10 text-white"
      style={{
        background:
          "radial-gradient(900px 480px at 20% -10%, #8a1c4a55, transparent 60%), radial-gradient(800px 480px at 90% 10%, #1f8a8a55, transparent 60%), linear-gradient(180deg, #0f1626, #0a0f1c)",
      }}
    >
      <Brand light size={64} stacked />
      <div className="text-center">
        <h1 className="text-[28px] font-semibold leading-tight">
          Your team's work, finally in focus.
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-[14px] text-white/75">
          Tasks, projects, subtasks, dashboards, calendar, reports and roles: everything a team and
          its management need to keep work moving.
        </p>
      </div>
      <div className="flex w-full justify-center text-foreground">{children}</div>
      <ul
        className="grid w-full max-w-4xl grid-cols-2 gap-3 @3xl:grid-cols-5"
        aria-label="What Nexus does"
      >
        {CONCEPTS.map((c) => (
          <li
            key={c.title}
            className="rounded-xl border border-white/15 bg-white/[.06] p-3 backdrop-blur-sm"
          >
            <c.Icon className="mb-1.5 size-5 text-[#7fd6d6]" aria-hidden />
            <b className="block text-[12.5px]">{c.title}</b>
            <span className="hidden text-[11px] leading-snug text-white/65 @3xl:block">
              {c.text}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* 5 ---------------------------------------------------------------------------------------- */
function Journey({ children }: { children: ReactNode }) {
  const steps = [
    ["Company", "The business the work belongs to"],
    ["Project", "A goal, with a lead"],
    ["Task", "One job, one owner, one due date"],
    ["Subtasks", "Parts handed to colleagues"],
    ["Done", "Closed by the owner, kept in history"],
  ];
  return (
    <div className="flex min-h-full flex-col bg-background">
      <header className="bg-soft-blue px-6 py-8 text-center @3xl:py-10">
        <div className="mb-3 flex justify-center">
          <Brand />
        </div>
        <h1 className="text-[24px] font-semibold text-navy">From company to done, step by step.</h1>
        <ol
          className="mx-auto mt-6 flex max-w-4xl flex-wrap items-stretch justify-center gap-y-3"
          aria-label="How work flows in Nexus"
        >
          {steps.map(([t, d], i) => (
            <li key={t} className="flex items-stretch">
              <div
                className="flex w-[150px] flex-col rounded-xl border-2 bg-card p-2.5 text-left"
                style={{ borderColor: ["#4388d6", "#1f8a8a", "#8a1c4a", "#d99a35", "#26966f"][i] }}
              >
                <b className="flex items-center gap-1.5 text-[13px] text-navy">
                  <span
                    className="grid size-5 place-items-center rounded-full text-[11px] text-white"
                    style={{
                      background: ["#4388d6", "#1f8a8a", "#8a1c4a", "#d99a35", "#26966f"][i],
                    }}
                  >
                    {i + 1}
                  </span>
                  {t}
                </b>
                <span className="mt-1 text-[11.5px] leading-snug text-slate">{d}</span>
              </div>
              {i < steps.length - 1 && (
                <ArrowRight className="mx-1 size-5 self-center text-slate" aria-hidden />
              )}
            </li>
          ))}
        </ol>
      </header>
      <div className="flex flex-1 flex-col items-center gap-6 px-4 py-8">
        {children}
        <ul
          className="flex max-w-3xl flex-wrap justify-center gap-x-5 gap-y-1.5 text-[12.5px] text-slate"
          aria-label="What Nexus does"
        >
          {CONCEPTS.slice(3).map((c) => (
            <li key={c.title} className="flex items-center gap-1.5">
              <c.Icon className="size-3.5" aria-hidden />
              {c.title}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* 6 ---------------------------------------------------------------------------------------- */
function Executive({ children }: { children: ReactNode }) {
  const figs: [string, string][] = [
    ["15", "Open tasks"],
    ["4", "Overdue"],
    ["92%", "Closed on time"],
  ];
  return (
    <div className="grid min-h-full bg-background @3xl:grid-cols-[1.2fr_1fr]">
      <section
        aria-label="About Nexus"
        className="flex flex-col justify-center gap-6 p-8 text-white @3xl:p-12"
        style={{ background: "linear-gradient(160deg, #0b1f3a 0%, #12305a 60%, #17406f 100%)" }}
      >
        <Brand light size={48} />
        <div>
          <p className="text-[11.5px] font-semibold uppercase tracking-[.18em] text-[#8fb8e8]">
            Executive operations
          </p>
          <h1 className="mt-1.5 max-w-xl text-[28px] font-semibold leading-tight @3xl:text-[32px]">
            One clear view of the work, for those who answer for it.
          </h1>
        </div>
        <div className="grid max-w-xl grid-cols-3 gap-px overflow-hidden rounded-xl bg-white/15">
          {figs.map(([n, l]) => (
            <div key={l} className="bg-white/[.07] p-3">
              <div className="text-[24px] font-bold leading-none">{n}</div>
              <div className="mt-1 text-[11.5px] text-white/70">{l}</div>
            </div>
          ))}
        </div>
        <ol
          className="hidden max-w-xl grid-cols-2 gap-x-6 gap-y-2 @3xl:grid"
          aria-label="What Nexus does"
        >
          {CONCEPTS.map((c, i) => (
            <li key={c.title} className="flex items-center gap-2.5 text-[13px] text-white/90">
              <span className="grid size-6 place-items-center rounded-full border border-white/30 text-[11px] font-semibold">
                {i + 1}
              </span>
              {c.title}
            </li>
          ))}
        </ol>
      </section>
      <div className="flex items-center justify-center p-6">{children}</div>
    </div>
  );
}

/* 7 ---------------------------------------------------------------------------------------- */
function Aurora({ children }: { children: ReactNode }) {
  return (
    <div
      className="relative flex min-h-full flex-col items-center justify-center gap-6 overflow-hidden px-4 py-10"
      style={{
        background:
          "radial-gradient(600px 420px at 10% 15%, #ffd6e8aa, transparent 65%), radial-gradient(640px 440px at 90% 20%, #c9e6ffaa, transparent 65%), radial-gradient(700px 480px at 50% 100%, #d3f5e4aa, transparent 65%), #f7f5fb",
      }}
    >
      <Brand />
      <h1 className="max-w-lg text-center text-[26px] font-semibold leading-tight text-navy">
        Bright, calm and in control.
      </h1>
      <div className="w-full max-w-sm rounded-3xl border border-white/80 bg-white/55 p-2 shadow-xl backdrop-blur-md [&>*]:w-full [&>*]:max-w-none">
        {children}
      </div>
      <ul
        className="grid max-w-3xl grid-cols-2 gap-2 @3xl:grid-cols-5"
        aria-label="What Nexus does"
      >
        {CONCEPTS.map((c, i) => (
          <li
            key={c.title}
            className="flex items-center gap-2 rounded-full border border-white/80 bg-white/60 px-3 py-1.5 text-[12px] font-medium text-navy backdrop-blur-sm"
          >
            <span
              className="grid size-5 shrink-0 place-items-center rounded-full text-white"
              style={{
                background: ["#d6457f", "#4388d6", "#1f8a8a", "#d99a35", "#7a5cd6"][i % 5],
              }}
            >
              <c.Icon className="size-3" aria-hidden />
            </span>
            {c.title}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* 8 ---------------------------------------------------------------------------------------- */
const TILE = ["#e8f1fc", "#e3f4f1", "#fbe9f1", "#fdf1dc", "#e9f6ee"];
const TILE_INK = ["#2a68b0", "#17706f", "#a3225b", "#9a6a14", "#1c7a56"];
function Bento({ children }: { children: ReactNode }) {
  const tile = (i: number) => {
    const c = CONCEPTS[i];
    return (
      <li
        key={c.title}
        className="rounded-2xl p-3.5"
        style={{ background: TILE[i % 5], color: TILE_INK[i % 5] }}
      >
        <c.Icon className="mb-1.5 size-5" aria-hidden />
        <b className="block text-[13.5px]">{c.title}</b>
        <span className="mt-0.5 block text-[11.5px] leading-snug text-slate">{c.text}</span>
      </li>
    );
  };
  return (
    <div className="min-h-full bg-background p-4 @3xl:p-8">
      <div className="mx-auto mb-5 flex max-w-5xl items-center justify-between">
        <Brand size={40} />
        <span className="hidden text-[13px] text-slate @3xl:block">
          Everything your team needs to move work forward.
        </span>
      </div>
      <div className="mx-auto grid max-w-5xl gap-3 @3xl:grid-cols-4">
        <ul className="contents" aria-label="What Nexus does">
          {[0, 1, 2].map(tile)}
          <li className="flex items-center justify-center rounded-2xl border bg-card p-3 @3xl:col-span-1 @3xl:row-span-2 @3xl:col-start-2 @3xl:row-start-1">
            {children}
          </li>
          {[3, 4, 5, 6, 7, 8, 9].map(tile)}
        </ul>
      </div>
    </div>
  );
}

/* 9 ---------------------------------------------------------------------------------------- */
function Team({ children }: { children: ReactNode }) {
  const people: [string, string, string, number[]][] = [
    ["Maya Chen", "Manager", "MC", [2, 2, 1]],
    ["Daniel Ortiz", "Executive", "DO", [3, 0, 1]],
    ["Priya Nair", "Assistant Manager", "PN", [1, 3, 4]],
    ["Tom Becker", "Intern", "TB", [2, 1, 0]],
  ];
  const col = ["#4388d6", "#1f8a8a", "#8a1c4a", "#d99a35"];
  return (
    <div className="grid min-h-full bg-background @3xl:grid-cols-[1.3fr_minmax(340px,1fr)]">
      <section
        aria-label="The team"
        className="flex flex-col justify-center gap-5 bg-soft-blue p-8 @3xl:p-12"
      >
        <Brand />
        <div>
          <h1 className="text-[26px] font-semibold leading-tight text-navy">
            Everyone knows what is theirs.
          </h1>
          <p className="mt-1.5 max-w-lg text-[13.5px] text-slate">
            Each person has a card with their open, in-progress and closed work, the projects they
            lead and the subtasks colleagues have handed them.
          </p>
        </div>
        <div aria-hidden className="grid max-w-xl grid-cols-2 gap-3">
          {people.map(([n, r, ini, v], i) => (
            <div key={n} className="rounded-xl border bg-card p-3 shadow-sm">
              <div className="flex items-center gap-2.5">
                <span
                  className="grid size-9 place-items-center rounded-full text-[12px] font-bold text-white"
                  style={{ background: col[i] }}
                >
                  {ini}
                </span>
                <span>
                  <b className="block text-[13px] text-navy">{n}</b>
                  <span className="text-[11px] text-slate">{r}</span>
                </span>
              </div>
              <div className="mt-2.5 flex gap-1.5">
                {v.map((x, k) => (
                  <span
                    key={k}
                    className="flex-1 rounded bg-light-grey py-1 text-center text-[12px] font-semibold text-navy"
                  >
                    {x}
                    <span className="block text-[9px] font-normal text-slate">
                      {["Open", "In progress", "Closed"][k]}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
        <ul
          className="flex max-w-xl flex-wrap gap-x-4 gap-y-1 text-[12px] text-slate"
          aria-label="What Nexus does"
        >
          {CONCEPTS.map((c) => (
            <li key={c.title} className="flex items-center gap-1.5">
              <c.Icon className="size-3.5" aria-hidden />
              {c.title}
            </li>
          ))}
        </ul>
      </section>
      <div className="flex items-center justify-center p-6">{children}</div>
    </div>
  );
}

/* 10 --------------------------------------------------------------------------------------- */
function Tour({ children }: { children: ReactNode }) {
  const [i, setI] = useState(0);
  const c = CONCEPTS[i];
  return (
    <div className="grid min-h-full bg-background @3xl:grid-cols-[1.25fr_1fr]">
      <section aria-label="A tour of Nexus" className="flex flex-col gap-5 p-8 @3xl:p-12">
        <Brand />
        <h1 className="text-[24px] font-semibold leading-tight text-navy">
          Take a look around before you sign in.
        </h1>
        <div className="grid gap-4 @3xl:grid-cols-[210px_1fr]">
          <div
            role="group"
            aria-label="What Nexus does"
            className="flex flex-wrap gap-1.5 @3xl:flex-col @3xl:flex-nowrap"
          >
            {CONCEPTS.map((k, n) => (
              <button
                key={k.title}
                type="button"
                aria-pressed={n === i}
                onClick={() => setI(n)}
                className={cn(
                  "flex min-h-9 items-center gap-2 rounded-lg border px-2.5 text-left text-[12.5px] font-medium max-md:min-h-11",
                  n === i
                    ? "border-st-blue bg-soft-blue text-navy"
                    : "bg-card text-slate hover:bg-light-grey",
                )}
              >
                <k.Icon className="size-4 shrink-0" aria-hidden />
                {k.title}
              </button>
            ))}
          </div>
          <div className="rounded-2xl border bg-card p-5" aria-live="polite">
            <span className="grid size-12 place-items-center rounded-xl bg-soft-blue text-navy">
              <c.Icon className="size-6" aria-hidden />
            </span>
            <h2 className="mt-3 text-[18px] font-semibold text-navy">{c.title}</h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate">{c.text}</p>
            <p className="mt-4 text-[11.5px] text-slate">
              {i + 1} of {CONCEPTS.length}
            </p>
          </div>
        </div>
      </section>
      <div className="flex items-center justify-center bg-soft-blue p-6">{children}</div>
    </div>
  );
}

const VIEWS: Record<LoginId, (p: { children: ReactNode }) => ReactNode> = {
  classic: Classic,
  split: Split,
  preview: Preview,
  night: Night,
  journey: Journey,
  executive: Executive,
  aurora: Aurora,
  bento: Bento,
  team: Team,
  tour: Tour,
};

/**
 * "Fit to scale": the design is drawn on a fixed-width canvas (wide on a computer, narrow on a phone) and
 * scaled as a whole so that all of it fits the box without scrolling, whatever the screen's ratio.
 */
function ScaleToFit({ children, contained }: { children: ReactNode; contained?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const b = box.current;
    const n = inner.current;
    if (!b || !n) return;
    const run = () => {
      const bw = b.clientWidth || 1;
      const bh = b.clientHeight || 1;
      const measure = (w: number) => {
        n.style.width = `${w}px`;
        n.style.height = "auto";
        return Math.max(n.scrollHeight, 1);
      };
      const base = bw < 720 ? 420 : 1280;
      // widen the canvas when the screen is relatively wider than the design, so no side strips are left
      const cw = bw / Math.min(bw / base, bh / measure(base));
      const nat = measure(cw);
      const s = Math.min(bw / cw, bh / nat);
      n.style.height = `${bh / s}px`;
      n.style.transform = `translateX(-50%) scale(${s})`;
    };
    run();
    const ro = new ResizeObserver(run);
    ro.observe(b);
    ro.observe(n);
    return () => ro.disconnect();
  }, [children]);
  return (
    <div ref={box} className={cn("relative overflow-hidden", contained ? "h-full" : "h-dvh")}>
      <div ref={inner} className="absolute left-1/2 top-0 origin-top">
        {children}
      </div>
    </div>
  );
}

/**
 * Wraps the sign-in form in the chosen login design. `variant` and `contained` are for the previews in
 * Settings: the design then fills its box instead of the screen. Layouts follow the width of their own box.
 * `fit` overrides the saved screen-fit setting.
 */
export function LoginLayout({
  children,
  variant,
  contained,
  fit,
}: {
  children: ReactNode;
  variant?: LoginId;
  contained?: boolean;
  fit?: LoginFit;
}) {
  const a = useAppearance();
  const V = VIEWS[variant ?? a.login] ?? Classic;
  const mode = fit ?? a.loginFit;
  const body = (
    <main
      className={cn(
        "@container",
        contained ? "h-full" : mode === "scale" ? "h-full" : "min-h-screen",
      )}
      data-login={variant ?? a.login}
      data-fit={mode}
    >
      <V>{children}</V>
    </main>
  );
  return (
    <>
      {mode === "scale" ? <ScaleToFit contained={contained}>{body}</ScaleToFit> : body}
      {!contained && (
        <div className="fixed right-3 top-3 z-50 rounded-md border bg-background/80 text-foreground backdrop-blur">
          <FullscreenSwitch compact />
        </div>
      )}
    </>
  );
}
