import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { SlidersHorizontal } from "@/lib/icons";

/**
 * On a phone the page's search and its filters share one row in the header. The header has two places for them:
 * `head-search` (a page's own search, which takes the place of the general one) and `head-filters` (the button beside it).
 */
export type HeadPlace = "head-search" | "head-filters";
export function InHead({ place, children }: { place: HeadPlace; children: ReactNode }) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => setEl(document.getElementById(place)), [place]);
  return el && createPortal(children, el);
}

export function FiltersButton({ active = 0, onClick }: { active?: number; onClick: () => void }) {
  return (
    <Button
      variant="outline"
      aria-label={active ? `Filters, ${active} in use` : "Filters"}
      className="min-h-11 shrink-0 gap-1.5 px-3"
      onClick={onClick}
    >
      <SlidersHorizontal />
      Filters
      {active > 0 && (
        <span className="tnum rounded bg-soft-blue px-1.5 text-xs text-navy">{active}</span>
      )}
    </Button>
  );
}

/** The phone's list of filters, from the bottom of the screen. */
export function FilterSheet({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-2xl">
        <SheetHeader className="text-left">
          <SheetTitle>Filters</SheetTitle>
          <SheetDescription className="sr-only">Choose what this page shows</SheetDescription>
        </SheetHeader>
        {children}
        <Button className="mt-5 min-h-11 w-full" onClick={() => onOpenChange(false)}>
          Show results
        </Button>
      </SheetContent>
    </Sheet>
  );
}
