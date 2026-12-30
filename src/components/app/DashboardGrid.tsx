import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Check, ChevronDown, GripVertical, Maximize2, RotateCcw } from "@/lib/icons";
import { useCallback, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  CARD_STYLES,
  GRID_COLS,
  HEIGHT_PRESETS,
  HEIGHT_STEP,
  MIN_HEIGHT,
  MIN_WIDTH,
  WIDTH_PRESETS,
  arrayMove,
  defaultSize,
  kindOf,
  resizeCard,
  type CardStyleId,
  type DashLayout,
} from "@/lib/dashboardLayout";
import { cn } from "@/lib/utils";

export interface DashCardDef {
  id: string;
  title: string;
  accent: string;
  content: ReactNode;
}

/* ---- One card ------------------------------------------------------------------------- */
function SortableCard({
  card,
  layout,
  editing,
  onLayout,
}: {
  card: DashCardDef;
  layout: DashLayout;
  editing: boolean;
  onLayout: (l: DashLayout) => void;
}) {
  const size = layout.sizes[card.id] ?? defaultSize(card.id);
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card.id,
    disabled: !editing,
  });
  const el = useRef<HTMLDivElement | null>(null);
  const [sizeOpen, setSizeOpen] = useState(false);
  const setRefs = useCallback(
    (node: HTMLDivElement | null) => {
      el.current = node;
      setNodeRef(node);
    },
    [setNodeRef],
  );

  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
    height: size.h ?? undefined,
    "--accent": card.accent,
    "--span-lg": size.w,
    // a chart with its table needs the whole width of a tablet
    "--span-md":
      kindOf(card.id) === "report" ? 12 : Math.min(12, Math.max(3, Math.ceil(size.w / 2))),
    "--span-sm": size.w >= 8 ? 12 : 6,
  } as CSSProperties;

  // drag the bottom-right corner: snaps to grid columns (width) and 8px steps (height)
  const startResize = (e: React.PointerEvent<HTMLButtonElement>) => {
    const card$ = el.current;
    const grid = card$?.parentElement;
    if (!card$ || !grid) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const gap = parseFloat(getComputedStyle(grid).columnGap) || 10;
    const step = (grid.clientWidth + gap) / GRID_COLS;
    const startX = e.clientX,
      startY = e.clientY,
      startW = size.w,
      startH = card$.offsetHeight;
    let draggedY = false;
    const move = (ev: PointerEvent) => {
      const w = Math.round(startW + (ev.clientX - startX) / step);
      const dy = ev.clientY - startY;
      if (Math.abs(dy) > 6) draggedY = true;
      const h = draggedY
        ? Math.max(MIN_HEIGHT, Math.round((startH + dy) / HEIGHT_STEP) * HEIGHT_STEP)
        : undefined;
      onLayoutRef.current(
        resizeCard(layoutRef.current, card.id, h === undefined ? { w } : { w, h }),
      );
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };
  // always read the newest layout during a resize gesture
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const onLayoutRef = useRef(onLayout);
  onLayoutRef.current = onLayout;

  return (
    <div
      ref={setRefs}
      className="dash-card"
      style={style}
      data-card={card.id}
      data-fixed-height={size.h !== null}
      data-dragging={isDragging}
      role="group"
      aria-label={card.title}
    >
      <div
        className={cn(
          "dash-card-body",
          editing && "pointer-events-none box-border pt-11 max-md:pt-[54px]",
        )}
        aria-hidden={editing ? true : undefined}
      >
        {card.content}
      </div>

      {editing && (
        <>
          <div className="absolute right-1.5 top-1.5 z-10 flex items-center gap-1 rounded-lg bg-card/95 p-0.5 text-navy shadow-md ring-1 ring-black/10">
            <button
              type="button"
              ref={setActivatorNodeRef}
              {...attributes}
              {...listeners}
              aria-label={`Move ${card.title}`}
              title="Drag to move (or focus, press Space, then use the arrow keys)"
              className="flex size-8 cursor-grab touch-none items-center justify-center rounded-md hover:bg-light-grey active:cursor-grabbing max-md:size-11"
            >
              <GripVertical className="size-4" />
            </button>
            <Popover open={sizeOpen} onOpenChange={setSizeOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label={`Resize ${card.title}`}
                  title="Resize"
                  className="flex size-8 items-center justify-center rounded-md hover:bg-light-grey max-md:size-11"
                >
                  <Maximize2 className="size-4" />
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 space-y-3 p-3">
                <p className="truncate text-[13px] font-semibold">{card.title}</p>
                <div>
                  <p className="meta mb-1.5 font-medium">Width</p>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Width">
                    {WIDTH_PRESETS.filter((p) => p.w >= MIN_WIDTH[kindOf(card.id)]).map((p) => (
                      <Button
                        key={p.w}
                        type="button"
                        size="sm"
                        variant={size.w === p.w ? "default" : "outline"}
                        aria-pressed={size.w === p.w}
                        aria-label={`Width ${p.label === "Full" ? "full" : p.label}`}
                        onClick={() => onLayout(resizeCard(layout, card.id, { w: p.w }))}
                        className="min-w-9"
                      >
                        {p.label}
                      </Button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="meta mb-1.5 font-medium">Height</p>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Height">
                    {HEIGHT_PRESETS.map((p) => (
                      <Button
                        key={p.label}
                        type="button"
                        size="sm"
                        variant={size.h === p.h ? "default" : "outline"}
                        aria-pressed={size.h === p.h}
                        onClick={() => onLayout(resizeCard(layout, card.id, { h: p.h }))}
                      >
                        {p.label}
                      </Button>
                    ))}
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    onLayout({
                      ...layout,
                      sizes: { ...layout.sizes, [card.id]: defaultSize(card.id) },
                    })
                  }
                >
                  <RotateCcw />
                  Reset this card
                </Button>
              </PopoverContent>
            </Popover>
          </div>
          <button
            type="button"
            aria-label={`Drag to resize ${card.title}`}
            title="Drag to resize"
            onPointerDown={startResize}
            className="absolute bottom-0 right-0 z-10 hidden size-6 cursor-nwse-resize touch-none items-end justify-end rounded-br-[10px] p-1 lg:flex"
          >
            <span className="block size-3 border-b-2 border-r-2 border-navy/70" />
          </button>
        </>
      )}
    </div>
  );
}

/* ---- The grid ----------------------------------------------------------------------------- */
export function DashboardGrid({
  cards,
  layout,
  onLayout,
  styleId,
  editing,
  label = "Dashboard cards",
  className,
}: {
  cards: DashCardDef[];
  layout: DashLayout;
  onLayout: (l: DashLayout) => void;
  styleId: CardStyleId;
  editing: boolean;
  label?: string;
  className?: string;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const byId = new Map(cards.map((c) => [c.id, c]));
  const order = layout.order.filter((id) => byId.has(id));
  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = order.indexOf(String(active.id));
    const to = order.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    onLayout({ ...layout, order: arrayMove(order, from, to) });
  };
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={order} strategy={rectSortingStrategy}>
        <div
          className={cn("dash-grid", editing && "dash-edit", className)}
          data-card-style={styleId}
          aria-label={label}
        >
          {order.map((id) => (
            <SortableCard
              key={id}
              card={byId.get(id)!}
              layout={layout}
              editing={editing}
              onLayout={onLayout}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

/** The strip shown while cards are being moved: what to do, Reset and Done. */
export function EditBar({ onReset, onDone }: { onReset: () => void; onDone: () => void }) {
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-2 rounded-lg border border-st-blue/40 bg-soft-blue px-3.5 py-2.5 text-[13px] text-navy"
    >
      <span className="min-w-0 flex-1 basis-60">
        <b>Editing layout.</b> Drag the grip to move a card; drag a card&apos;s corner (or use its
        size button) to resize. Changes save automatically.
      </span>
      <Button size="sm" variant="outline" onClick={onReset}>
        Reset
      </Button>
      <Button size="sm" onClick={onDone}>
        Done
      </Button>
    </div>
  );
}

/* ---- Customize menu (top right of the Dashboard) --------------------------------------------- */
function StyleSwatch({ id }: { id: CardStyleId }) {
  return (
    <div
      data-card-style={id}
      className="dash-grid !grid-cols-1 !gap-0 !rounded-lg !p-2"
      aria-hidden
    >
      <div
        className="dash-card"
        style={{ "--accent": "#26966f", gridColumn: "auto" } as CSSProperties}
      >
        <div className="px-2.5 py-2">
          <div className="text-[15px] font-semibold leading-none tnum">24</div>
          <div className="meta mt-1 !text-[10px]">Open tasks</div>
        </div>
      </div>
    </div>
  );
}

/** The collapsible "Card styles" list: ten designs, applied live to every dashboard card. Lives in Settings > Appearance. */
export function CardStylePicker({
  styleId,
  onStyle,
  title = "Card styles",
  startOpen = false,
}: {
  styleId: CardStyleId;
  onStyle: (id: CardStyleId) => void;
  title?: string;
  startOpen?: boolean;
}) {
  const [open, setOpen] = useState(startOpen);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-lg border">
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex min-h-11 w-full items-center justify-between px-3.5 py-2.5 text-left text-[14px] font-semibold hover:bg-light-grey/60"
        >
          {title}
          <span className="flex items-center gap-2 font-normal">
            <span className="meta">{CARD_STYLES.find((s) => s.id === styleId)?.label}</span>
            <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
          </span>
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div
          role="radiogroup"
          aria-label={title}
          className="grid grid-cols-2 gap-2.5 border-t p-3.5 sm:grid-cols-3 lg:grid-cols-5"
        >
          {CARD_STYLES.map((s) => {
            const on = s.id === styleId;
            return (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onStyle(s.id)}
                className={cn(
                  "rounded-lg border p-1.5 text-left transition-colors hover:bg-light-grey/60 max-md:min-h-11",
                  on ? "border-st-blue ring-2 ring-st-blue/40" : "border-border",
                )}
              >
                <StyleSwatch id={s.id} />
                <span className="mt-1.5 flex items-center justify-between gap-1 px-0.5 text-[12.5px] font-medium">
                  {s.label}
                  {on && <Check className="size-3.5 text-st-blue" />}
                </span>
                <span className="meta block px-0.5 !text-[11px] leading-tight">{s.hint}</span>
              </button>
            );
          })}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
