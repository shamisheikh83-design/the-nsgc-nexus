import { useState } from "react";
import type { IconComponent } from "@/lib/icons";
import { cn } from "@/lib/utils";

export interface ViewDef<T extends string> {
  key: T;
  label: string;
  icon: IconComponent;
}

/** The chosen way of looking at a page, remembered in this browser. */
export function useViewMode<T extends string>(page: string, views: ViewDef<T>[]) {
  const store = `ops.view.${page}`;
  const [view, setView] = useState<T>(() => {
    try {
      const v = localStorage.getItem(store) as T | null;
      return views.some((x) => x.key === v) ? v! : views[0]!.key;
    } catch {
      return views[0]!.key;
    }
  });
  const choose = (v: T) => {
    setView(v);
    try {
      localStorage.setItem(store, v);
    } catch {
      /* private mode: the choice holds until the page is closed */
    }
  };
  return [view, choose] as const;
}

export function ViewSwitch<T extends string>({
  views,
  value,
  onChange,
}: {
  views: ViewDef<T>[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="View"
      className="inline-flex rounded-lg bg-light-grey p-0.5 max-md:flex max-md:w-full"
    >
      {views.map((v) => (
        <button
          key={v.key}
          type="button"
          role="tab"
          aria-selected={value === v.key}
          onClick={() => onChange(v.key)}
          className={cn(
            "flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-[13px] font-medium text-slate max-md:min-h-11 max-md:flex-auto max-md:px-2",
            value === v.key && "bg-card text-navy shadow-[0_1px_2px_rgb(0_0_0/.12)]",
          )}
        >
          <v.icon className="size-4" />
          {v.label}
        </button>
      ))}
    </div>
  );
}
