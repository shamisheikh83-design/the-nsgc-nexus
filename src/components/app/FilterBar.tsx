import { ChevronsUpDown, Columns3, Rows3, Search, SlidersHorizontal, X } from "@/lib/icons";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { fmtDate } from "@/lib/dates";
import { ALL_COLUMNS, useLookups, type Prefs } from "@/lib/session";
import { FLAGS, type TaskFilters } from "@/lib/types";
import { COLUMN_DEFS } from "./TaskTable";
import { Combobox, DateField, Field, Segmented } from "./bits";

export interface FilterOptions {
  hideCategory?: boolean;
  hideState?: boolean;
}

function FilterFields({
  f,
  onChange,
  opts,
}: {
  f: TaskFilters;
  onChange: (p: Partial<TaskFilters>) => void;
  opts: FilterOptions;
}) {
  const lk = useLookups();
  const set = (k: keyof TaskFilters) => (v: string) =>
    onChange({ [k]: v || undefined } as Partial<TaskFilters>);
  const selStatus = f.statusIds ?? [];
  const groupOf = (closed: boolean) =>
    lk.statuses.filter((s) => s.is_closed === closed).map((s) => s.id);
  return (
    <>
      <Field label="Status">
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              data-field
              className="h-9 w-full justify-between rounded-lg px-3 font-normal shadow-none max-md:min-h-11"
              aria-label="Status filter"
            >
              <span className="truncate">
                {selStatus.length ? `${selStatus.length} selected` : "All statuses"}
              </span>
              <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-60 p-2" align="start">
            <div className="mb-1 flex gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onChange({ statusIds: groupOf(false), state: "open" })}
              >
                All Open
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onChange({ statusIds: groupOf(true), state: "closed" })}
              >
                All Closed
              </Button>
              <Button size="sm" variant="ghost" onClick={() => onChange({ statusIds: undefined })}>
                Clear
              </Button>
            </div>
            {lk.statuses.map((s) => (
              <label
                key={s.id}
                className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1.5 text-[13px] hover:bg-light-grey max-md:min-h-11"
              >
                <Checkbox
                  checked={selStatus.includes(s.id)}
                  onCheckedChange={(c) =>
                    onChange({
                      statusIds: c ? [...selStatus, s.id] : selStatus.filter((x) => x !== s.id),
                    })
                  }
                />
                <span className="size-1.5 rounded-full" style={{ backgroundColor: s.color }} />
                {s.name}
              </label>
            ))}
          </PopoverContent>
        </Popover>
      </Field>
      {!opts.hideCategory && (
        <Field label="Category">
          <Combobox
            ariaLabel="Category filter"
            allowClear
            placeholder="All categories"
            value={f.categoryId}
            onChange={set("categoryId")}
            options={lk.categories.map((c) => ({ value: c.id, label: c.name }))}
          />
        </Field>
      )}
      <Field label="Company">
        <Combobox
          ariaLabel="Company filter"
          allowClear
          placeholder="All companies"
          value={f.companyId}
          onChange={set("companyId")}
          options={lk.companies.map((c) => ({ value: c.id, label: c.name }))}
        />
      </Field>
      <Field label="Project">
        <Combobox
          ariaLabel="Project filter"
          allowClear
          placeholder="All projects"
          value={f.projectId}
          onChange={set("projectId")}
          options={lk.projects.map((p) => ({
            value: p.id,
            label: p.name,
            hint: lk.allCompanies.find((c) => c.id === p.company_id)?.name,
          }))}
        />
      </Field>
      <Field label="Assigned To">
        <Combobox
          ariaLabel="Assignee filter"
          allowClear
          placeholder="Anyone"
          value={f.assigneeId}
          onChange={set("assigneeId")}
          options={lk.members.map((m) => ({ value: m.id, label: m.full_name, hint: m.short_code }))}
        />
      </Field>
      <Field label="Priority">
        <Combobox
          ariaLabel="Priority filter"
          allowClear
          placeholder="Any priority"
          value={f.priorityId}
          onChange={set("priorityId")}
          options={lk.priorities.map((p) => ({ value: p.id, label: p.name, color: p.color }))}
        />
      </Field>
      <Field label="Flag">
        <Combobox
          ariaLabel="Flag filter"
          allowClear
          placeholder="Any flag"
          value={f.flag}
          onChange={set("flag")}
          options={FLAGS.map((x) => ({ value: x, label: x }))}
        />
      </Field>
      <Field label="Due date from">
        <DateField
          ariaLabel="Due from"
          value={f.dueFrom}
          onChange={(v) => onChange({ dueFrom: v ?? undefined })}
        />
      </Field>
      <Field label="Due date to">
        <DateField
          ariaLabel="Due to"
          value={f.dueTo}
          onChange={(v) => onChange({ dueTo: v ?? undefined })}
        />
      </Field>
      <Field label="Raised from">
        <DateField
          ariaLabel="Raised from"
          value={f.raisedFrom}
          onChange={(v) => onChange({ raisedFrom: v ?? undefined })}
        />
      </Field>
      <Field label="Raised to">
        <DateField
          ariaLabel="Raised to"
          value={f.raisedTo}
          onChange={(v) => onChange({ raisedTo: v ?? undefined })}
        />
      </Field>
    </>
  );
}

/** Removable chips for every active filter. */
export function FilterChips({
  f,
  onChange,
}: {
  f: TaskFilters;
  onChange: (p: Partial<TaskFilters>) => void;
}) {
  const lk = useLookups();
  const chips: { label: string; clear: Partial<TaskFilters> }[] = [];
  const nm = <T extends { id: string; name?: string; full_name?: string }>(
    list: T[],
    id?: string,
  ) => {
    const x = list.find((y) => y.id === id);
    return x?.name ?? x?.full_name ?? "?";
  };
  if (f.statusIds?.length)
    chips.push({
      label: `Status: ${f.statusIds.map((i) => nm(lk.allStatuses, i)).join(", ")}`,
      clear: { statusIds: undefined },
    });
  if (f.categoryId)
    chips.push({
      label: `Category: ${nm(lk.allCategories, f.categoryId)}`,
      clear: { categoryId: undefined },
    });
  if (f.companyId)
    chips.push({
      label: `Company: ${nm(lk.allCompanies, f.companyId)}`,
      clear: { companyId: undefined },
    });
  if (f.projectId)
    chips.push({
      label: `Project: ${nm(lk.allProjects, f.projectId)}`,
      clear: { projectId: undefined },
    });
  if (f.assigneeId)
    chips.push({
      label: `Assigned: ${nm(lk.allMembers, f.assigneeId)}`,
      clear: { assigneeId: undefined },
    });
  if (f.priorityId)
    chips.push({
      label: `Priority: ${nm(lk.allPriorities, f.priorityId)}`,
      clear: { priorityId: undefined },
    });
  if (f.flag) chips.push({ label: `Flag: ${f.flag}`, clear: { flag: undefined } });
  if (f.responsibleToId)
    chips.push({
      label:
        f.responsibleToId === "none"
          ? "Responsible to: not set"
          : `Responsible to: ${nm(lk.allMembers, f.responsibleToId)}`,
      clear: { responsibleToId: undefined },
    });
  if (f.band)
    chips.push({ label: `Age: ${f.band.replace("-", "–")} days`, clear: { band: undefined } });
  if (f.stale)
    chips.push({
      label: `No update in ${lk.settings.stale_update_days}+ days`,
      clear: { stale: undefined },
    });
  if (f.longPending)
    chips.push({
      label: `Open over ${lk.settings.long_pending_days} days`,
      clear: { longPending: undefined },
    });
  if (f.dueFrom || f.dueTo)
    chips.push({
      label: `Due: ${fmtDate(f.dueFrom)} → ${fmtDate(f.dueTo)}`,
      clear: { dueFrom: undefined, dueTo: undefined },
    });
  if (f.raisedFrom || f.raisedTo)
    chips.push({
      label: `Raised: ${fmtDate(f.raisedFrom)} → ${fmtDate(f.raisedTo)}`,
      clear: { raisedFrom: undefined, raisedTo: undefined },
    });
  if (f.closedFrom || f.closedTo)
    chips.push({
      label: `Closed: ${fmtDate(f.closedFrom)} → ${fmtDate(f.closedTo)}`,
      clear: { closedFrom: undefined, closedTo: undefined },
    });
  if (f.closedWithinDays !== undefined)
    chips.push({
      label: `Closed in last ${f.closedWithinDays} days`,
      clear: { closedWithinDays: undefined },
    });
  if (!chips.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {chips.map((c) => (
        <span
          key={c.label}
          className="inline-flex items-center gap-1 rounded-md bg-soft-blue py-1 pl-2 pr-1 text-xs font-medium text-navy"
        >
          {c.label}
          <button
            type="button"
            aria-label={`Remove ${c.label}`}
            onClick={() => onChange(c.clear)}
            className="rounded p-0.5 hover:bg-card/70 max-md:-my-2 max-md:inline-flex max-md:size-11 max-md:items-center max-md:justify-center"
          >
            <X className="size-3" />
          </button>
        </span>
      ))}
      <Button
        variant="ghost"
        size="sm"
        onClick={() =>
          onChange(
            Object.fromEntries(
              chips.flatMap((c) => Object.keys(c.clear)).map((k) => [k, undefined]),
            ) as Partial<TaskFilters>,
          )
        }
      >
        Clear all
      </Button>
    </div>
  );
}

export function FilterBar({
  f,
  onChange,
  prefs,
  onPrefs,
  opts = {},
  right,
}: {
  f: TaskFilters;
  onChange: (p: Partial<TaskFilters>) => void;
  prefs: Prefs;
  onPrefs: (p: Partial<Prefs>) => void;
  opts?: FilterOptions;
  right?: React.ReactNode;
}) {
  const [q, setQ] = useState(f.q ?? "");
  const [sheet, setSheet] = useState(false);
  useEffect(() => setQ(f.q ?? ""), [f.q]);
  useEffect(() => {
    if (q === (f.q ?? "")) return;
    const t = setTimeout(() => onChange({ q: q || undefined }), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  const activeCount = [
    f.statusIds?.length,
    f.categoryId && !opts.hideCategory,
    f.companyId,
    f.assigneeId,
    f.priorityId,
    f.flag,
    f.dueFrom || f.dueTo,
    f.raisedFrom || f.raisedTo,
  ].filter(Boolean).length;
  return (
    <div className="space-y-2.5">
      <div className="filter-zone flex flex-wrap items-center gap-2">
        {!opts.hideState && (
          <Segmented
            value={(f.state ?? "open") as "open" | "closed" | "all"}
            onChange={(v) => onChange({ state: v })}
            options={[
              { value: "open", label: "Open" },
              { value: "closed", label: "Closed" },
              { value: "all", label: "All" },
            ]}
          />
        )}
        <div className="relative min-w-0 flex-1 basis-48">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search ID, title, details, update, MJT Job ID, old S No…"
            aria-label="Search tasks"
            className="h-9 pl-8 max-md:min-h-11"
          />
        </div>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className="hidden md:inline-flex">
              <SlidersHorizontal />
              Filters
              {activeCount > 0 && (
                <span className="ml-1 rounded bg-soft-blue px-1.5 text-xs">{activeCount}</span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="hidden w-[560px] md:block">
            <div className="filter-zone grid grid-cols-2 gap-3">
              <FilterFields f={f} onChange={onChange} opts={opts} />
            </div>
          </PopoverContent>
        </Popover>
        <Button
          variant="outline"
          className="md:hidden max-md:min-h-11"
          onClick={() => setSheet(true)}
        >
          <SlidersHorizontal />
          Filters{activeCount > 0 && ` (${activeCount})`}
        </Button>
        <div className="hidden items-center gap-2 md:flex">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Columns">
                <Columns3 />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Columns</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {COLUMN_DEFS.map((c) => (
                <DropdownMenuCheckboxItem
                  key={c.key}
                  checked={prefs.columns.includes(c.key)}
                  onSelect={(e) => e.preventDefault()}
                  onCheckedChange={(on) =>
                    onPrefs({
                      columns: ALL_COLUMNS.filter((k) =>
                        k === c.key ? on : prefs.columns.includes(k),
                      ),
                    })
                  }
                >
                  {c.label}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="outline"
            size="icon"
            aria-label={`Density: ${prefs.density}. Switch`}
            title={`Density: ${prefs.density}`}
            onClick={() =>
              onPrefs({ density: prefs.density === "compact" ? "comfortable" : "compact" })
            }
          >
            <Rows3 />
          </Button>
        </div>
        {right}
      </div>
      <Sheet open={sheet} onOpenChange={setSheet}>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-2xl">
          <SheetHeader className="text-left">
            <SheetTitle>Filters</SheetTitle>
            <SheetDescription className="sr-only">Filter the task list</SheetDescription>
          </SheetHeader>
          <div className="filter-zone mt-4 space-y-3">
            <FilterFields f={f} onChange={onChange} opts={opts} />
          </div>
          <Button className="mt-5 w-full max-md:min-h-11" onClick={() => setSheet(false)}>
            Show results
          </Button>
        </SheetContent>
      </Sheet>
      <FilterChips f={f} onChange={onChange} />
    </div>
  );
}
