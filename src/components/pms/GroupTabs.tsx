import { Link, useLocation } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { useHiddenModules } from "@/lib/pms";
import { cn } from "@/lib/utils";
import { groupOf } from "./nav";

/** The tabs of a merged page (Team, Planner & Checks). Every tab keeps its own address. */
export function GroupTabs() {
  const { pathname } = useLocation();
  const hidden = useHiddenModules();
  const group = groupOf(pathname);
  // on a phone the open tab may start outside the screen
  const open = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const bar = open.current?.parentElement;
    if (bar) bar.scrollLeft = open.current!.offsetLeft - bar.offsetLeft - 40;
  }, [pathname]);
  const tabs = group?.tabs.filter((t) => !t.module || !hidden.has(t.module)) ?? [];
  if (tabs.length < 2) return null;
  return (
    <nav aria-label={group!.label} className="-mt-2 flex gap-1 overflow-x-auto border-b">
      {tabs.map((t) => {
        const on = pathname.replace(/\/$/, "") === t.to;
        return (
          <Link
            key={t.to}
            ref={on ? open : undefined}
            to={t.to}
            aria-current={on ? "page" : undefined}
            className={cn(
              "-mb-px flex h-9 shrink-0 items-center border-b-2 border-transparent px-3 text-[13.5px] font-medium text-slate hover:text-navy max-md:min-h-11 max-md:px-2.5",
              on && "border-st-blue text-navy",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
