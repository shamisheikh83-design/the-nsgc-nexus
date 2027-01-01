import { useIsMobile } from "@/hooks/use-mobile";
import { FiltersButton, FilterSheet, InHead } from "./HeadRow";
import {
  Bell,
  Briefcase,
  Check,
  ChevronsUpDown,
  Megaphone,
  Monitor,
  TrendingUp,
  Users,
  Wallet,
  X,
  CalendarDays,
  type LucideIcon,
} from "@/lib/icons";
import { useId, useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { fmtDate } from "@/lib/dates";
import { DUE_CHIPS } from "@/lib/filters";
import type { Flag } from "@/lib/types";

/* ---- Colours / pills --------------------------------------------------- */
/** Text colour for a status colour: blended with the theme's text colour so it stays readable on light and dark themes. */
export const tone = (color: string) => `color-mix(in srgb, ${color} 72%, var(--navy))`;

export const FLAG_COLOR: Record<Flag, string> = {
  Overdue: "#d9534f",
  "Due This Week": "#d99a35",
  "On Track": "#26966f",
  "Set Due Date": "#5b7391",
  Closed: "#8792a2",
};
export function Pill({
  color,
  children,
  className,
  title,
}: {
  color: string;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium",
        className,
      )}
      style={{ backgroundColor: color + "1f", color: tone(color) }}
    >
      <span
        aria-hidden
        className="size-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
      />
      <span className="truncate">{children}</span>
    </span>
  );
}
export const StatusPill = ({
  name,
  color,
  className,
}: {
  name: string;
  color: string;
  className?: string;
}) => (
  <Pill color={color} className={className}>
    {name}
  </Pill>
);
export const PriorityBadge = ({ name, color }: { name: string; color: string }) => (
  <Pill color={color}>{name}</Pill>
);
/** Task made from a voice message */
export const VoiceTag = () => <Pill color="#7a5bc7">Fed thru Voice</Pill>;
export const FlagBadge = ({ flag }: { flag: Flag }) => <Pill color={FLAG_COLOR[flag]}>{flag}</Pill>;

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Briefcase,
  Megaphone,
  TrendingUp,
  Wallet,
  Monitor,
  Users,
  Bell,
};
export function CategoryIcon({
  name,
  color,
  size = 28,
}: {
  name: string;
  color: string;
  size?: number;
}) {
  const I = CATEGORY_ICONS[name] ?? Briefcase;
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-lg"
      style={{ width: size, height: size, backgroundColor: color + "1f", color: tone(color) }}
    >
      <I strokeWidth={1.75} style={{ width: size * 0.6, height: size * 0.6 }} aria-hidden />
    </span>
  );
}

/**
 * A row of filter controls that always lines up: equal-width columns that adapt to the screen. On a phone they
 * open from a Filters button beside the search (`active` = how many are in use); `inline` keeps them in the page.
 */
export function FilterGrid({
  cols = 4,
  active = 0,
  inline = false,
  className,
  children,
}: {
  cols?: 3 | 4 | 5 | 6;
  active?: number;
  inline?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const mobile = useIsMobile();
  const [open, setOpen] = useState(false);
  if (mobile && !inline)
    return (
      <>
        <InHead place="head-filters">
          <FiltersButton active={active} onClick={() => setOpen(true)} />
        </InHead>
        <FilterSheet open={open} onOpenChange={setOpen}>
          <div className="filter-zone mt-4 grid grid-cols-2 items-center gap-2.5">{children}</div>
        </FilterSheet>
      </>
    );
  return (
    <div
      className={cn(
        "filter-zone grid grid-cols-2 items-center gap-2.5",
        cols === 3 && "md:grid-cols-3",
        cols === 4 && "md:grid-cols-4",
        cols === 5 && "md:grid-cols-3 xl:grid-cols-5",
        cols === 6 && "md:grid-cols-3 xl:grid-cols-6",
        !inline && "max-md:hidden",
        className,
      )}
    >
      {children}
    </div>
  );
}

/* ---- Combobox ----------------------------------------------------------- */
export interface Opt {
  value: string;
  label: string;
  hint?: string;
  color?: string;
}
export function Combobox({
  value,
  onChange,
  options,
  placeholder = "Select…",
  allowClear,
  className,
  disabled,
  id,
  searchPlaceholder = "Search…",
  ariaLabel,
}: {
  value: string | undefined;
  onChange: (v: string) => void;
  options: Opt[];
  placeholder?: string;
  allowClear?: boolean;
  className?: string;
  disabled?: boolean;
  id?: string;
  searchPlaceholder?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const sel = options.find((o) => o.value === value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={ariaLabel}
          disabled={disabled}
          className={cn(
            "h-9 w-full justify-between rounded-lg px-3 font-normal shadow-none max-md:min-h-11",
            !sel && "text-muted-foreground",
            className,
          )}
        >
          <span className="flex min-w-0 items-center gap-2 truncate">
            {sel?.color && (
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: sel.color }}
              />
            )}
            <span className="truncate">{sel ? sel.label : placeholder}</span>
          </span>
          <span className="flex items-center gap-1">
            {allowClear && sel && (
              <span
                role="button"
                aria-label="Clear"
                tabIndex={-1}
                onClick={(e) => {
                  e.stopPropagation();
                  onChange("");
                }}
                className="rounded p-0.5 text-muted-foreground hover:bg-muted"
              >
                <X className="size-3.5" />
              </span>
            )}
            <ChevronsUpDown className="size-3.5 text-muted-foreground" />
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-56 p-0" align="start">
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>No matches.</CommandEmpty>
            <CommandGroup>
              {options.map((o) => (
                <CommandItem
                  key={o.value}
                  value={`${o.label} ${o.hint ?? ""}`}
                  onSelect={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                >
                  {o.color && (
                    <span
                      className="mr-2 size-2 rounded-full"
                      style={{ backgroundColor: o.color }}
                    />
                  )}
                  <span className="flex-1 truncate">{o.label}</span>
                  {o.hint && <span className="ml-2 text-xs text-muted-foreground">{o.hint}</span>}
                  <Check
                    className={cn("ml-2 size-4", o.value === value ? "opacity-100" : "opacity-0")}
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/* ---- Date field ------------------------------------------------------------ */
export const toLocalDate = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y!, m! - 1, d);
};
export const fromLocalDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function DateField({
  value,
  onChange,
  placeholder = "Pick a date",
  chips,
  clearable = true,
  className,
  min,
  id,
  ariaLabel,
  children,
}: {
  value: string | null | undefined;
  onChange: (v: string | null) => void;
  placeholder?: string;
  chips?: boolean;
  clearable?: boolean;
  className?: string;
  min?: string;
  id?: string;
  ariaLabel?: string;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const chipList = useMemo(() => (chips ? DUE_CHIPS() : []), [chips, open]);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {children ?? (
          <Button
            id={id}
            type="button"
            variant="outline"
            data-field
            aria-label={ariaLabel}
            className={cn(
              "h-9 w-full justify-start rounded-lg px-3 font-normal shadow-none max-md:min-h-11",
              !value && "text-muted-foreground",
              className,
            )}
          >
            <CalendarDays className="size-4 text-muted-foreground" />
            {value ? fmtDate(value) : placeholder}
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        {chips && (
          <div className="flex flex-wrap gap-1.5 border-b p-2.5">
            {chipList.map((c) => (
              <button
                key={c.label}
                type="button"
                onClick={() => {
                  onChange(c.value);
                  setOpen(false);
                }}
                className="rounded-md bg-light-grey px-2 py-1 text-xs font-medium text-slate hover:bg-soft-blue"
              >
                {c.label}
              </button>
            ))}
          </div>
        )}
        <Calendar
          mode="single"
          selected={value ? toLocalDate(value) : undefined}
          defaultMonth={value ? toLocalDate(value) : undefined}
          disabled={min ? { before: toLocalDate(min) } : undefined}
          onSelect={(d) => {
            if (d) {
              onChange(fromLocalDate(d));
              setOpen(false);
            }
          }}
        />
        {clearable && value && (
          <div className="border-t p-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => {
                onChange(null);
                setOpen(false);
              }}
            >
              Clear date
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

/* ---- Misc -------------------------------------------------------------------- */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  className?: string;
}) {
  return (
    <div role="tablist" className={cn("inline-flex rounded-lg bg-light-grey p-0.5", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-md px-3 py-1 text-[13px] font-medium text-slate max-md:min-h-11 max-md:min-w-11",
            value === o.value && "bg-card text-navy shadow-[0_1px_2px_rgb(0_0_0/.12)]",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
export function EmptyState({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
      <p className="text-sm text-muted-foreground">{text}</p>
      {action}
    </div>
  );
}
export const Req = () => (
  <span className="ml-0.5 text-st-red" aria-hidden>
    *
  </span>
);
export function Field({
  label,
  required,
  error,
  help,
  children,
  className,
  htmlFor,
}: {
  label: string;
  required?: boolean;
  error?: string;
  /** a short explanation under the field */
  help?: string;
  children: ReactNode;
  className?: string;
  htmlFor?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="text-[13px] font-medium text-slate">
        {label}
        {required && <Req />}
      </label>
      {children}
      {help && !error && <p className="text-xs text-muted-foreground">{help}</p>}
      {error && (
        <p role="alert" className="text-xs text-st-red">
          {error}
        </p>
      )}
    </div>
  );
}
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
export function Avatar({ name, size = 28 }: { name: string; size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-soft-blue text-[11px] font-semibold"
      style={{ width: size, height: size, color: "var(--navy)" }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

/** The Nexus app icon (connected N), drawn inline so it matches the installed icon exactly. */
export function NexusMark({ size = 32, className }: { size?: number; className?: string }) {
  // its own id: a hidden copy of the icon must not own the colour of a visible one
  const id = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      role="img"
      aria-label="Nexus"
      className={cn("shrink-0", className)}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7A1F3D" />
          <stop offset="1" stopColor="#4A0D26" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="112" fill={`url(#${id})`} />
      <path
        d="M150 372V140l212 232V140"
        fill="none"
        stroke="#14B8A6"
        strokeWidth="40"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {[
        [150, 372],
        [150, 140],
        [362, 372],
        [362, 140],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r="38" fill="#5EEAD4" />
          <circle cx={x} cy={y} r="15" fill="#4A0D26" />
        </g>
      ))}
    </svg>
  );
}
