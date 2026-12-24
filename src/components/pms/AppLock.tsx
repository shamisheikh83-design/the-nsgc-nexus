import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NexusMark } from "@/components/app/bits";
import { checkPin, clearPin, hasPin, setPin, validPin } from "@/lib/appLock";
import { useSession } from "@/lib/session";

const AWAY_MS = 5 * 60 * 1000;

/** Covers the app until the PIN is typed: when it opens, and after five minutes in the background. */
export function LockGate({ children }: { children: ReactNode }) {
  const { member, signOut } = useSession();
  const id = member?.id ?? "";
  const [locked, setLocked] = useState(() => !!id && hasPin(id));
  const [pin, setPinText] = useState("");
  const [tries, setTries] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let left = 0;
    const l = () => {
      if (document.hidden) left = Date.now();
      else if (left && Date.now() - left > AWAY_MS && hasPin(id)) setLocked(true);
    };
    document.addEventListener("visibilitychange", l);
    return () => document.removeEventListener("visibilitychange", l);
  }, [id]);
  if (!locked) return <>{children}</>;
  const leave = () => {
    clearPin(id);
    signOut();
  };
  const open = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const ok = await checkPin(id, pin);
    setBusy(false);
    setPinText("");
    if (ok) {
      setTries(0);
      setLocked(false);
    } else if (tries >= 4) leave();
    else setTries(tries + 1);
  };
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4">
      <NexusMark size={44} />
      <h1 className="page-title">Enter your PIN</h1>
      <form onSubmit={open} className="flex w-full max-w-60 flex-col gap-3">
        <Input
          autoFocus
          type="password"
          inputMode="numeric"
          autoComplete="off"
          maxLength={6}
          aria-label="PIN"
          value={pin}
          onChange={(e) => setPinText(e.target.value)}
          className="h-11 text-center text-lg tracking-[0.4em]"
        />
        {tries > 0 && (
          <p role="alert" className="text-center text-[13px] text-st-red">
            Wrong PIN. {5 - tries} tries left, then you sign in again.
          </p>
        )}
        <Button type="submit" disabled={busy || !validPin(pin)}>
          Unlock
        </Button>
        <Button type="button" variant="ghost" onClick={leave}>
          Forgot PIN: sign in again
        </Button>
      </form>
    </main>
  );
}

/** Settings card: set, change or remove the PIN on this device. */
export function AppLockPanel() {
  const { member } = useSession();
  const id = member?.id ?? "";
  const [on, setOn] = useState(() => !!id && hasPin(id));
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!validPin(a)) return void toast.error("Use 4 to 6 digits.");
    if (a !== b) return void toast.error("The two PINs are not the same.");
    await setPin(id, a);
    setOn(true);
    setA("");
    setB("");
    toast.success("App lock is on for this device");
  };
  const field = (label: string, v: string, set: (s: string) => void) => (
    <Input
      type="password"
      inputMode="numeric"
      autoComplete="off"
      maxLength={6}
      aria-label={label}
      placeholder={label}
      value={v}
      onChange={(e) => set(e.target.value)}
      className="w-40 max-md:min-h-11"
    />
  );
  return (
    <section aria-label="App lock" className="card-surface space-y-3 p-4">
      <div>
        <h2 className="section-title">App lock {on ? "(on)" : "(off)"}</h2>
        <p className="meta">
          Asks for a PIN when the app opens on this device, and after five minutes away. The PIN is
          never sent anywhere.
        </p>
      </div>
      <form onSubmit={save} className="flex flex-wrap gap-2">
        {field("New PIN", a, setA)}
        {field("Repeat PIN", b, setB)}
        <Button type="submit" variant="outline">
          {on ? "Change PIN" : "Turn on"}
        </Button>
        {on && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              clearPin(id);
              setOn(false);
              toast.success("App lock is off");
            }}
          >
            Turn off
          </Button>
        )}
      </form>
    </section>
  );
}
