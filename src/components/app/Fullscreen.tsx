import { useEffect, useState } from "react";
import { Maximize2, Minimize2 } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

export const SMALL_SWITCH = "h-4 w-7 [&>span]:size-3 [&>span]:data-[state=checked]:translate-x-3";

function useFullscreen() {
  const [on, setOn] = useState(false);
  const [can, setCan] = useState(false);
  useEffect(() => {
    setCan(typeof document !== "undefined" && !!document.fullscreenEnabled);
    const f = () => setOn(!!document.fullscreenElement);
    f();
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  const toggle = (want?: boolean) => {
    const next = want ?? !document.fullscreenElement;
    const r = next
      ? document.documentElement.requestFullscreen?.()
      : document.fullscreenElement
        ? document.exitFullscreen?.()
        : undefined;
    void Promise.resolve(r).catch(() => undefined);
  };
  return { on, can, toggle };
}

/** Full screen on/off, shown beside the dark mode switch. Hidden where the browser has no full screen (e.g. iPhone Safari). */
export function FullscreenSwitch({
  compact,
  small,
  className,
}: {
  compact?: boolean;
  /** just the name and a small switch, to share the narrow side panel with Dark mode */
  small?: boolean;
  className?: string;
}) {
  const { on, can, toggle } = useFullscreen();
  if (!can) return null;
  if (compact)
    return (
      <Button
        variant="ghost"
        size="icon"
        role="switch"
        aria-checked={on}
        aria-label="Full screen"
        title={on ? "Full screen: on (press Esc to leave)" : "Full screen: off"}
        onClick={() => toggle()}
        className={cn("size-8 max-md:size-11", className)}
      >
        {on ? <Minimize2 /> : <Maximize2 />}
      </Button>
    );
  return (
    <label
      className={cn(
        "flex min-h-8 cursor-pointer items-center justify-between gap-2.5 text-[13px] font-medium text-slate max-md:min-h-11",
        small && "gap-1.5 whitespace-nowrap text-[12px]",
        className,
      )}
    >
      <span className="flex items-center gap-2">
        {!small && (on ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />)}
        Full screen
        {!small && <span className="meta max-md:hidden">{on ? "On" : "Off"}</span>}
      </span>
      <Switch
        checked={on}
        onCheckedChange={(v) => toggle(v)}
        aria-label="Full screen"
        className={cn(small && SMALL_SWITCH)}
      />
    </label>
  );
}
