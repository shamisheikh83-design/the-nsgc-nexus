import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { dropLookupCache } from "./backend-supabase";
import { pmsClient } from "./pms";
import { isBusy, QUIET_MS } from "./refresh";
import { useSession } from "./session";

interface Pulse {
  mark: string;
  seconds: number;
}

/**
 * Keeps an open screen up to date. Every so often it asks the database one small question, "has anything changed?",
 * and loads the data again only when the answer is yes. The Super User sets how often, for everybody.
 */
export function useAutoRefresh() {
  const qc = useQueryClient();
  const { mode, scope } = useSession();
  const on = mode === "supabase" && !!scope;
  useEffect(() => {
    if (!on) return;
    let off = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let seconds = 30;
    let seen: string | null = null;
    let waiting: string | null = null; // a change that is known but not shown yet, because someone is busy
    let asking = false;
    // not Date.now(): a device that corrects its clock must not stop the refresh
    let touched = -QUIET_MS;
    const touch = () => (touched = performance.now());
    const awake = () => document.visibilityState === "visible" && navigator.onLine;
    const later = (ms: number) => {
      clearTimeout(timer);
      if (!off) timer = setTimeout(() => void tick(), ms);
    };
    const show = () => {
      if (!waiting) return true;
      if (isBusy(document, touched, performance.now())) return false;
      seen = waiting;
      waiting = null;
      dropLookupCache();
      void qc.invalidateQueries({ queryKey: ["data"] });
      void qc.invalidateQueries({ queryKey: ["pms"] });
      return true;
    };
    const tick = async () => {
      if (off || asking || !awake()) return; // it starts again when the app is back on screen and online
      asking = true;
      try {
        const r = await (await pmsClient()).rpc("pulse");
        const p = r.data as Pulse | null;
        if (!off && p) {
          seconds = p.seconds;
          if (seen === null) seen = p.mark;
          else if (p.mark !== seen) waiting = p.mark;
        }
      } catch {
        /* no connection just now: the next round asks again */
      } finally {
        asking = false;
      }
      if (off) return;
      // off: this screen asks no more, until the app is opened or comes back to the front
      if (!show()) later(2000);
      else if (seconds > 0) later(seconds * 1000);
    };
    const wake = () => {
      if (awake()) later(300);
    };
    const quiet = { passive: true, capture: true } as const;
    for (const e of ["pointerdown", "keydown", "wheel", "touchmove"] as const)
      window.addEventListener(e, touch, quiet);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    later(0);
    return () => {
      off = true;
      clearTimeout(timer);
      for (const e of ["pointerdown", "keydown", "wheel", "touchmove"] as const)
        window.removeEventListener(e, touch, quiet);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  }, [on, qc, scope?.memberId]);
}
