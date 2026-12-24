import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { at } from "./base";

/** Don't register inside the Lovable editor preview (an iframe on a preview host): a cached shell there only confuses editing. */
function isPreviewContext() {
  try {
    if (window.self !== window.top) return true;
  } catch {
    return true;
  }
  return /(^|\.)lovableproject\.com$|^id-preview--/.test(window.location.hostname);
}

/** Called once from the root component. Registers /sw.js in production; removes any old worker in development and previews. */
export function registerServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (import.meta.env.DEV || isPreviewContext()) {
    void navigator.serviceWorker
      .getRegistrations()
      .then((rs) => rs.forEach((r) => void r.unregister()));
    return;
  }
  const onLoad = async () => {
    try {
      const reg = await navigator.serviceWorker.register(at("/sw.js"), { scope: at("/") });
      const announce = (worker: ServiceWorker | null) => {
        if (!worker || !navigator.serviceWorker.controller) return; // first install: nothing to update
        toast("A new version of The NSGC Nexus is ready", {
          duration: Infinity,
          action: {
            label: "Reload",
            onClick: () => {
              navigator.serviceWorker.addEventListener(
                "controllerchange",
                () => window.location.reload(),
                { once: true },
              );
              worker.postMessage({ type: "SKIP_WAITING" });
            },
          },
        });
      };
      if (reg.waiting) announce(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const w = reg.installing;
        w?.addEventListener("statechange", () => {
          if (w.state === "installed") announce(w);
        });
      });
      // check for a new version whenever the app comes back to the foreground
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") void reg.update();
      });
    } catch (e) {
      console.warn("Service worker not registered", e);
    }
  };
  if (document.readyState === "complete") void onLoad();
  else window.addEventListener("load", () => void onLoad(), { once: true });
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}
let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    listeners.forEach((l) => l());
    toast.success("The NSGC Nexus is installed");
  });
}

/** Install state for the "Install Nexus" menu entries. */
export function useInstall() {
  const [, tick] = useState(0);
  const [standalone, setStandalone] = useState(false);
  useEffect(() => {
    const l = () => tick((n) => n + 1);
    listeners.add(l);
    setStandalone(
      window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as { standalone?: boolean }).standalone === true,
    );
    return () => {
      listeners.delete(l);
    };
  }, []);
  const install = useCallback(async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    deferred = null;
    tick((n) => n + 1);
  }, []);
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  const iosSafari = /iPad|iPhone|iPod/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  return {
    canInstall: !!deferred && !standalone,
    install,
    iosHint: iosSafari && !standalone,
    standalone,
  };
}
