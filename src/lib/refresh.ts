/** The refresh times a Super User can choose from; 0 is off. */
export const REFRESH_TIMES: { seconds: number; label: string; hint: string }[] = [
  { seconds: 0, label: "Off", hint: "Only when someone changes page, comes back or refreshes" },
  { seconds: 15, label: "15 seconds", hint: "Several people working on the same tasks" },
  { seconds: 30, label: "30 seconds", hint: "Normal daily work" },
  { seconds: 60, label: "1 minute", hint: "Mostly phones on mobile data" },
  { seconds: 300, label: "5 minutes", hint: "Slow internet" },
];
export const refreshLabel = (s: number) =>
  REFRESH_TIMES.find((t) => t.seconds === s)?.label ?? `${s} seconds`;

/** How long someone must have been still before the page may change under their finger. */
export const QUIET_MS = 3000;

/**
 * May the page refresh now? Not while someone types, has a form, menu or list open, or has just tapped or scrolled.
 * Windows that only show things carry `data-live` and do refresh.
 */
export function isBusy(doc: Document, lastTouch: number, now: number): boolean {
  if (now - lastTouch < QUIET_MS) return true;
  const at = doc.activeElement;
  if (
    at?.matches(
      'input:not([type="checkbox"]):not([type="radio"]),textarea,select,[contenteditable="true"]',
    )
  )
    return true;
  return !!doc.querySelector(
    '[role="dialog"]:not([data-live]),[role="alertdialog"],[role="menu"],[role="listbox"]',
  );
}
