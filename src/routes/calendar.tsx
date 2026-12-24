import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "@/lib/icons";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Combobox, FLAG_COLOR, FilterGrid, Segmented, tone } from "@/components/app/bits";
import { PageBody, PageHeader } from "@/components/app/Page";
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
import { useLookups } from "@/lib/session";
import type { TaskView } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EventsPanel } from "@/components/pms/Events";

export const Route = createFileRoute("/calendar")({
  head: () => ({ meta: [{ title: "Calendar — The NSGC Nexus" }] }),
  component: CalendarPage,
});

function Chip({ t }: { t: TaskView }) {
  const color = FLAG_COLOR[t.flag];
  return (
    <Link
      to="/tasks/$code"
      params={{ code: t.task_code }}
      title={`${t.task_code} · ${t.title}`}
      className={cn(
        "block truncate rounded px-1.5 py-0.5 text-[11.5px] font-medium max-md:flex max-md:min-h-11 max-md:items-center max-md:px-3 max-md:text-[13px]",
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

function CalendarPage() {
  const lk = useLookups();
  const today = todayPK();
  const [view, setView] = useState<"month" | "week" | "day">("month");
  const [cursor, setCursor] = useState(today);
  const [who, setWho] = useState("");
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
    assigneeId: who || undefined,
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
  const MAX = 3;

  return (
    <>
      <PageHeader title="Calendar" />
      <PageBody>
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
        <FilterGrid cols={3}>
          <div className="min-w-0">
            <Combobox
              ariaLabel="Assigned To"
              allowClear
              placeholder="Anyone"
              value={who}
              onChange={setWho}
              options={lk.members.map((m) => ({
                value: m.id,
                label: m.full_name,
                hint: m.short_code,
              }))}
            />
          </div>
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

        <EventsPanel from={from} to={to} day={view === "month" ? picked : cursor} />

        {overdue.length > 0 && (
          <section aria-label="Overdue tasks" className="card-surface border-st-red/30 p-3">
            <h3 className="mb-2 text-[13px] font-semibold text-st-red">
              Overdue ({overdue.length})
            </h3>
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
            <div className="grid grid-cols-7">
              {days.map((d) => {
                const items = byDay[d] ?? [];
                const out = view === "month" && d.slice(0, 7) !== cursor.slice(0, 7);
                const shown = view === "week" ? items : items.slice(0, MAX);
                return (
                  <div
                    key={d}
                    className={cn(
                      "min-h-[84px] border-b border-r p-1 last:border-r-0 md:min-h-[110px]",
                      view === "week" && "md:min-h-[260px]",
                      out && "bg-light-grey/50",
                      d === today && "bg-soft-blue/60",
                    )}
                  >
                    <p
                      className={cn(
                        "mb-1 px-1 text-[12px] tnum",
                        out ? "text-muted-foreground" : "text-slate",
                        d === today && "font-semibold text-navy",
                      )}
                    >
                      {Number(d.slice(8))}
                    </p>
                    <div className="space-y-0.5">
                      {shown.map((t) => (
                        <Chip key={t.id} t={t} />
                      ))}
                      {view === "month" && items.length > MAX && (
                        <Popover>
                          <PopoverTrigger asChild>
                            <button
                              type="button"
                              className="px-1 text-[11.5px] font-medium text-st-blue hover:underline"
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
      </PageBody>
    </>
  );
}
