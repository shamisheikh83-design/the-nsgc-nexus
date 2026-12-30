import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { GripVertical, Move, X } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Pos {
  x: number;
  y: number;
}
const MARGIN = 8;
const clampPos = (p: Pos, w: number, _h: number): Pos => ({
  x: Math.min(Math.max(MARGIN - w + 120, p.x), window.innerWidth - 120),
  y: Math.min(Math.max(0, p.y), Math.max(0, window.innerHeight - 48)),
});

/**
 * A window that floats above the app and can be dragged anywhere (header, or arrow keys on the handle).
 * It does not block the page behind it, so people can look something up while a form is open.
 * Phones get a full-screen panel instead. The position is remembered per `storageKey`.
 */
export function FloatingWindow({
  open,
  onClose,
  title,
  description,
  storageKey,
  width = 480,
  children,
  footer,
  onKeyDown,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  storageKey: string;
  width?: number;
  children: ReactNode;
  footer?: ReactNode;
  onKeyDown?: (e: React.KeyboardEvent) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<Pos | null>(null);
  const [mounted, setMounted] = useState(false);
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  useEffect(() => setMounted(true), []);

  const defaultPos = useCallback(
    (): Pos => ({ x: Math.max(MARGIN, window.innerWidth - width - 24), y: 16 }),
    [width],
  );
  // restore the saved position each time the window opens
  useLayoutEffect(() => {
    if (!open) return;
    let p: Pos | null = null;
    try {
      p = JSON.parse(window.localStorage.getItem(storageKey) ?? "null");
    } catch {
      p = null;
    }
    setPos(
      p && Number.isFinite(p.x) && Number.isFinite(p.y) ? clampPos(p, width, 400) : defaultPos(),
    );
  }, [open, storageKey, width, defaultPos]);

  const save = (p: Pos) => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(p));
    } catch {
      /* private mode */
    }
  };
  const move = (p: Pos) => {
    const el = ref.current;
    const next = clampPos(p, el?.offsetWidth ?? width, el?.offsetHeight ?? 400);
    setPos(next);
    return next;
  };

  useEffect(() => {
    if (!open) return;
    const onResize = () => setPos((p) => (p ? clampPos(p, width, 400) : p));
    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // let an open menu or date picker close first
      if (document.querySelector("[data-radix-popper-content-wrapper]")) return;
      onClose();
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onEsc);
    };
  }, [open, onClose, width]);

  if (!open || !mounted) return null;
  const startDrag = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button, a, input")) return;
    if (window.innerWidth < 768 || !pos) return;
    drag.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  const onMove = (e: React.PointerEvent) => {
    if (drag.current) move({ x: e.clientX - drag.current.dx, y: e.clientY - drag.current.dy });
  };
  const endDrag = () => {
    if (!drag.current) return;
    drag.current = null;
    if (pos) save(pos);
  };
  const handleKey = (e: React.KeyboardEvent) => {
    if (!pos) return;
    const step = e.shiftKey ? 64 : 16;
    const d: Record<string, Pos> = {
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
      ArrowUp: { x: 0, y: -step },
      ArrowDown: { x: 0, y: step },
    };
    const v = d[e.key];
    if (!v) return;
    e.preventDefault();
    save(move({ x: pos.x + v.x, y: pos.y + v.y }));
  };
  const reset = () => {
    const p = defaultPos();
    setPos(p);
    save(p);
  };

  return createPortal(
    <div
      ref={ref}
      role="dialog"
      aria-modal="false"
      aria-label={title}
      onKeyDown={onKeyDown}
      style={
        pos
          ? ({
              "--fw-x": `${pos.x}px`,
              "--fw-y": `${pos.y}px`,
              "--fw-w": `${width}px`,
            } as React.CSSProperties)
          : undefined
      }
      className={cn(
        "fixed z-50 flex flex-col overflow-hidden border bg-card text-card-foreground shadow-2xl",
        // phones: the whole screen below the top bar; larger screens: a floating window
        "max-md:inset-x-0 max-md:bottom-0 max-md:top-[var(--dock-t,0px)] max-md:rounded-none md:left-[var(--fw-x)] md:top-[var(--fw-y)] md:w-[var(--fw-w)] md:max-h-[calc(100dvh-16px)] md:rounded-xl",
      )}
    >
      <div
        onPointerDown={startDrag}
        onPointerMove={onMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={reset}
        data-testid="floating-handle"
        className="flex touch-none select-none items-center gap-2 border-b bg-sidebar px-3 py-2.5 md:cursor-grab md:active:cursor-grabbing"
      >
        <button
          type="button"
          aria-label={`Move ${title} window. Use the arrow keys, or drag the title bar.`}
          title="Drag the title bar to move. Double-click to put it back."
          onKeyDown={handleKey}
          className="hidden size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-sidebar-accent md:flex"
        >
          <GripVertical className="size-4" />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[16px] font-semibold">{title}</h2>
          {description && <p className="sr-only">{description}</p>}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Reset window position"
          title="Reset position"
          onClick={reset}
          className="hidden size-8 md:inline-flex"
        >
          <Move />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Close"
          onClick={onClose}
          className="size-8 max-md:size-11"
        >
          <X />
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      {footer}
    </div>,
    document.body,
  );
}
