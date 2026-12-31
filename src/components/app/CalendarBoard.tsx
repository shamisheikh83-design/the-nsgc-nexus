import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "@/lib/icons";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Combobox, FLAG_COLOR, FilterGrid, Segmented, tone } from "@/components/app/bits";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  addDays,
  addMonths,
  endOfMonth,
  fmtDate,
  MONTH_NAMES,
  startOfMonth,
  startOfWeek,
  todayPK,
} from "@/lib/dates";
import { useCalendar } from "@/lib/hooks";
import { useMyProjects, useMySubtaskTasks } from "@/lib/mine";
import { useLookups, useSession } from "@/lib/session";
import type { TaskView } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EventsPanel } from "@/components/pms/Events";

function Chip({ t, small }: { t: TaskView; small?: boolean }) {
  const color = FLAG_COLOR[t.flag];
  return (
    <Link
      to="/tasks/$code"
      params={{ code: t.task_code }}
      title={`${t.task_code} · ${t.title}`}
      className={cn(
        "block truncate rounded px-1.5 py-0.5 text-[11.5px] font-medium max-md:flex max-md:min-h-11 max-md:items-center max-md:px-3 max-md:text-[13px]",
        small && "px-1 py-0 text-[10.5px] leading-4",
        t.state === "Closed" && "text-muted-foreground line-through",
      )}
      style={{
        backgroundColor: color + "1f",
        color: t.state === "Closed" ? undefined : tone(color),
      }}
    >
      {t.task_code} {t.title}
    </Link>
  );
}

/** The signed-in person's own tasks on their due dates, their project dates, and their events. `compact` fits a whole month in the height of the screen. */
export function CalendarBoard({ compact }: { compact?: boolean }) {
  const lk = useLookups();
  const today = todayPK();
  const [view, setView] = useState<"month" | "week" | "day">("month");
  const [cursor, setCursor] = useState(today);
  const { scope } = useSession();
  const mySubs = useMySubtaskTasks();
  const myProjects = useMyProjects();
  const [cat, setCat] = useState("");
  const [showClosed, setShowClosed] = useState(false);
  const mobile = useIsMobile();
  const [picked, setPicked] = useState(today);

  const { from, to, days } = useMemo(() => {
    if (view === "month") {
      const s = startOfWeek(startOfMonth(cursor));
      const e = addDays(startOfWeek(endOfMonth(cursor)), 6);
      const n = (Date.parse(e) - Date.parse(s)) / 86400000 + 1;
      return { from: s, to: e, days: Array.from({ length: n }, (_, i) => addDays(s, i)) };
    }
    if (view === "week") {
      const s = startOfWeek(cursor);
      return {
        from: s,
        to: addDays(s, 6),
        days: Array.from({ length: 7 }, (_, i) => addDays(s, i)),
      };
    }
    return { from: cursor, to: cursor, days: [cursor] };
  }, [view, cursor]);
  const q = useCalendar(from, to, {
    mine: { memberId: scope?.memberId ?? "", taskIds: mySubs },
    categoryId: cat || undefined,
    showClosed,
  });
  const step = (dir: number) => {
    const next =
      view === "month" ? addMonths(cursor, dir) : addDays(cursor, dir * (view === "week" ? 7 : 1));
    setCursor(next);
    setPicked(next);
  };
  const title =
    view === "month"
      ? `${MONTH_NAMES[Number(cursor.slice(5, 7)) - 1]} ${cursor.slice(0, 4)}`
      : view === "week"
        ? `${fmtDate(from)} – ${fmtDate(to)}`
        : fmtDate(cursor);
  const byDay = q.data?.byDay ?? {};
  const overdue = q.data?.overdue ?? [];
  // start and end dates of my projects that fall in the days shown
  const ending = myProjects
    .flatMap((p) => {
      const x = p as typeof p & { start_date?: string | null; end_date?: string | null };
      return [
        { id: p.id, name: p.name, what: "starts", date: x.start_date },
        { id: p.id, name: p.name, what: "ends", date: x.end_date },
      ];
    })
    .filter((x): x is typeof x & { date: string } => !!x.date && x.date >= from && x.date <= to)
    .sort((a, b) => a.date.localeCompare(b.date));
  const MAX = compact ? 2 : 3;
  const small = compact && !mobile;

  const filters = (
    <FilterGrid cols={3} active={[cat, showClosed].filter(Boolean).length}>
      <div className="min-w-0">
        <Combobox
          ariaLabel="Category"
          allowClear
          placeholder="All categories"
          value={cat}
          onChange={setCat}
          options={lk.categories.map((c) => ({ value: c.id, label: c.name }))}
        />
      </div>
      <label className="flex min-h-11 items-center gap-2 text-[13px] text-slate">
        <Switch checked={showClosed} onCheckedChange={setShowClosed} aria-label="Show closed" />
        Show closed
      </label>
    </FilterGrid>
  );
  const extras = (
    <>
      <EventsPanel from={from} to={to} day={view === "month" ? picked : cursor} />
      {ending.length > 0 && (
        <section aria-label="Project dates" className="card-surface p-3.5">
          <h3 className="mb-2 text-[13px] font-semibold text-navy">
            My project dates ({ending.length})
          </h3>
          <ul className="space-y-1 text-[13px]">
            {ending.map((p) => (
              <li key={p.id + p.what} className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate">
                  {p.name} {p.what}
                </span>
                <span className="meta tnum shrink-0">{fmtDate(p.date)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {overdue.length > 0 && (
        <section aria-label="Overdue tasks" className="card-surface border-st-red/30 p-3">
          <h3 className="mb-2 text-[13px] font-semibold text-st-red">Overdue ({overdue.length})</h3>
          <div className="flex flex-wrap gap-1.5 max-md:flex-col max-md:flex-nowrap">
            {overdue.slice(0, 12).map((t) => (
              <div key={t.id} className="max-w-[260px] max-md:max-w-none">
                <Chip t={t} />
              </div>
            ))}
            {overdue.length > 12 && (
              <span className="meta self-center">+{overdue.length - 12} more</span>
            )}
          </div>
        </section>
      )}
    </>
  );

  return (
    <div className={cn("min-w-0", small ? "space-y-2.5" : "space-y-4")}>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            aria-label="Previous"
            onClick={() => step(-1)}
            className="max-md:size-11"
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setCursor(today);
              setPicked(today);
            }}
            className="max-md:min-h-11"
          >
            Today
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Next"
            onClick={() => step(1)}
            className="max-md:size-11"
          >
            <ChevronRight />
          </Button>
        </div>
        <h2 className="section-title min-w-40 flex-1">{title}</h2>
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: "month", label: "Month" },
            { value: "week", label: "Week" },
            { value: "day", label: "Day" },
          ]}
        />
      </div>
      {filters}
      {!compact && extras}

      {mobile && view === "month" ? (
        <>
          <div className="card-surface overflow-hidden">
            <div className="grid grid-cols-7 border-b bg-card text-center text-[12px] font-medium text-slate">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                <div key={d} className="py-2">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {days.map((d) => {
                const items = byDay[d] ?? [];
                const out = d.slice(0, 7) !== cursor.slice(0, 7);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-label={`${fmtDate(d)}, ${items.length} task${items.length === 1 ? "" : "s"}`}
                    aria-pressed={d === picked}
                    onClick={() => setPicked(d)}
                    className={cn(
                      "flex min-h-12 flex-col items-center justify-center gap-1 border-b border-r text-[13px] tnum last:border-r-0",
                      out && "bg-light-grey/50 text-muted-foreground",
                      d === today && "font-semibold text-navy",
                      d === picked && "bg-soft-blue ring-2 ring-inset ring-st-blue/50",
                    )}
                  >
                    {Number(d.slice(8))}
                    <span className="flex h-1.5 gap-0.5">
                      {items.slice(0, 3).map((t) => (
                        <span
                          key={t.id}
                          className="size-1.5 rounded-full"
                          style={{ backgroundColor: FLAG_COLOR[t.flag] }}
                        />
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <section className="card-surface p-3.5" aria-label={`Tasks on ${fmtDate(picked)}`}>
            <h3 className="mb-2 text-[13px] font-semibold text-navy">{fmtDate(picked)}</h3>
            {(byDay[picked] ?? []).length ? (
              <ul className="space-y-1.5">
                {byDay[picked]!.map((t) => (
                  <li key={t.id}>
                    <Chip t={t} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-3 text-sm text-muted-foreground">Nothing due on this day.</p>
            )}
          </section>
        </>
      ) : mobile && view === "week" ? (
        <div className="space-y-2.5">
          {days.map((d) => (
            <section
              key={d}
              className={cn("card-surface p-3.5", d === today && "ring-1 ring-st-blue/40")}
            >
              <h3 className="mb-1.5 text-[13px] font-semibold text-navy">{fmtDate(d)}</h3>
              {(byDay[d] ?? []).length ? (
                <ul className="space-y-1.5">
                  {byDay[d]!.map((t) => (
                    <li key={t.id}>
                      <Chip t={t} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] text-muted-foreground">Nothing due.</p>
              )}
            </section>
          ))}
        </div>
      ) : view === "day" ? (
        <section className="card-surface p-3.5">
          {(byDay[cursor] ?? []).length ? (
            <ul className="space-y-1.5">
              {byDay[cursor]!.map((t) => (
                <li key={t.id}>
                  <Chip t={t} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Nothing due on this day.
            </p>
          )}
        </section>
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="grid grid-cols-7 border-b bg-card text-center text-[12px] font-medium text-slate">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d} className="py-2">
                {d}
              </div>
            ))}
          </div>
          <div
            className="grid grid-cols-7"
            style={
              small
                ? {
                    gridAutoRows: `max(3.75rem, calc((100dvh - var(--dock-t, 0px) - var(--dock-b, 0px) - 16.5rem) / ${days.length / 7}))`,
                  }
                : undefined
            }
          >
            {days.map((d) => {
              const items = byDay[d] ?? [];
              const out = view === "month" && d.slice(0, 7) !== cursor.slice(0, 7);
              const shown = view === "week" ? items : items.slice(0, MAX);
              return (
                <div
                  key={d}
                  className={cn(
                    "border-b border-r p-1 last:border-r-0",
                    small
                      ? "min-h-0 overflow-y-auto p-0.5"
                      : view === "week"
                        ? "min-h-[84px] md:min-h-[260px]"
                        : "min-h-[84px] md:min-h-[110px]",
                    out && "bg-light-grey/50",
                    d === today && "bg-soft-blue/60",
                  )}
                >
                  <p
                    className={cn(
                      small ? "px-1 text-[11px] leading-4 tnum" : "mb-1 px-1 text-[12px] tnum",
                      out ? "text-muted-foreground" : "text-slate",
                      d === today && "font-semibold text-navy",
                    )}
                  >
                    {Number(d.slice(8))}
                  </p>
                  <div className="space-y-0.5">
                    {shown.map((t) => (
                      <Chip key={t.id} t={t} small={small} />
                    ))}
                    {view === "month" && items.length > MAX && (
                      <Popover>
                        <PopoverTrigger asChild>
                          <button
                            type="button"
                            className={cn(
                              "px-1 font-medium text-st-blue hover:underline",
                              small ? "block text-[10.5px] leading-4" : "text-[11.5px]",
                            )}
                          >
                            +{items.length - MAX} more
                          </button>
                        </PopoverTrigger>
                        <PopoverContent className="w-72 space-y-1 p-2" align="start">
                          <p className="meta px-1 pb-1 font-medium">{fmtDate(d)}</p>
                          {items.map((t) => (
                            <Chip key={t.id} t={t} />
                          ))}
                        </PopoverContent>
                      </Popover>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {compact && extras}
    </div>
  );
}
