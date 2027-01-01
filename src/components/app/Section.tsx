import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "@/lib/icons";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

const KEY = "nx.sections.";

interface GroupCtx {
  open: string | null;
  setOpen: (id: string | null) => void;
}
const Group = createContext<GroupCtx | null>(null);
/**
 * Sections inside a group behave like an accordion: opening one closes the others.
 * The open one is remembered on this device under `storageKey`.
 */
export function SectionGroup({
  storageKey,
  defaultOpen,
  children,
}: {
  storageKey: string;
  defaultOpen: string;
  children: ReactNode;
}) {
  const [open, setOpenState] = useState<string | null>(defaultOpen);
  useEffect(() => {
    const v = window.localStorage.getItem(KEY + storageKey);
    if (v !== null) setOpenState(v === "" ? null : v);
  }, [storageKey]);
  const setOpen = (id: string | null) => {
    setOpenState(id);
    try {
      window.localStorage.setItem(KEY + storageKey, id ?? "");
    } catch {
      /* private mode */
    }
  };
  return <Group.Provider value={{ open, setOpen }}>{children}</Group.Provider>;
}
/** A card whose body folds away. The open/closed state is remembered on this device. */
export function CollapsibleSection({
  id,
  title,
  hint,
  defaultOpen = true,
  forceOpen = false,
  actions,
  children,
  className,
}: {
  id: string;
  title: string;
  hint?: string;
  defaultOpen?: boolean;
  /** a link points into this section: open it and bring it into view */
  forceOpen?: boolean;
  /** shown in the header, to the left of the arrow */
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const group = useContext(Group);
  const [own, setOwn] = useState(defaultOpen);
  useEffect(() => {
    if (group) return;
    const v = window.localStorage.getItem(KEY + id);
    if (v === "1" || v === "0") setOwn(v === "1");
  }, [id, group]);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!forceOpen) return;
    setOwn(true);
    const go = () => box.current?.scrollIntoView({ block: "start" });
    go();
    // the sections above may still be loading, and push this one down
    const t = [400, 1200].map((ms) => setTimeout(go, ms));
    return () => t.forEach(clearTimeout);
  }, [forceOpen]);
  const open = group ? group.open === id : own;
  const change = (o: boolean) => {
    if (group) return group.setOpen(o ? id : null);
    setOwn(o);
    try {
      window.localStorage.setItem(KEY + id, o ? "1" : "0");
    } catch {
      /* private mode */
    }
  };
  return (
    <Collapsible
      ref={box}
      open={open}
      onOpenChange={change}
      data-section={id}
      className={cn("card-surface scroll-mt-20 max-md:scroll-mt-32 overflow-hidden", className)}
    >
      <div className="flex items-center gap-2 pr-3">
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="flex min-h-12 flex-1 items-center gap-3 px-4 py-3 text-left hover:bg-light-grey/50"
          >
            <ChevronDown
              className={cn(
                "size-4 shrink-0 text-slate transition-transform",
                !open && "-rotate-90",
              )}
            />
            <span className="min-w-0">
              <span className="section-title block">{title}</span>
              {hint && <span className="meta block">{hint}</span>}
            </span>
          </button>
        </CollapsibleTrigger>
        {actions}
      </div>
      <CollapsibleContent>
        <div className="border-t p-4">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}
