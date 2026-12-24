import { FunctionRegion } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { at } from "@/lib/base";
import { pmsClient, type Row } from "@/lib/pms";
import { useSession } from "@/lib/session";

/** Super Users only: create a person's login, or give them a new password. The password is shown once. */
export function LoginDialog({ m, onClose }: { m: Row; onClose: () => void }) {
  const qc = useQueryClient();
  const reset = !!m.user_id;
  const [email, setEmail] = useState(String(m.email ?? ""));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [made, setMade] = useState<{ email: string; password: string } | null>(null);
  const link = window.location.origin + at("/");

  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const { data, error } = await (
        await pmsClient()
      ).functions.invoke("team-login", {
        region: FunctionRegion.ApSoutheast1, // Singapore, like the database; otherwise the nearest place runs it
        body: { action: reset ? "reset" : "create", member_id: m.id, email: email.trim() },
      });
      if (error) {
        const said = await (error.context as Response | undefined)?.json?.().catch(() => null);
        throw new Error(said?.error ?? "Could not reach the login service. Please try again.");
      }
      setMade(data);
      void qc.invalidateQueries({ queryKey: ["pms"] });
      void qc.invalidateQueries({ queryKey: ["data"] });
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Could not do that. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        `The NSGC Nexus\n${link}\nEmail: ${made!.email}\nPassword: ${made!.password}\nPlease change the password in Settings, Appearance after you sign in.`,
      );
      toast.success("Copied");
    } catch {
      toast.error("Could not copy. Please write it down.");
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent onInteractOutside={(e) => made && e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>
            {String(m.full_name)}: {reset ? "new password" : "create login"}
          </DialogTitle>
          <DialogDescription>
            {made
              ? "Pass these on privately. The password is shown only now."
              : reset
                ? "Their old password stops working and you get a new one to pass on."
                : "They sign in with this email and the password you get next."}
          </DialogDescription>
        </DialogHeader>
        {made ? (
          <>
            <dl className="space-y-2 rounded-lg border bg-light-grey p-4 text-[14px]">
              <div>
                <dt className="meta">Email</dt>
                <dd className="break-all">{made.email}</dd>
              </div>
              <div>
                <dt className="meta">Temporary password</dt>
                <dd className="select-all font-mono text-[17px] font-semibold">{made.password}</dd>
              </div>
            </dl>
            <DialogFooter>
              <Button variant="outline" onClick={onClose}>
                Done
              </Button>
              <Button onClick={() => void copy()}>Copy sign-in details</Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={go} className="space-y-4">
            {!reset && (
              <div className="space-y-1.5">
                <label htmlFor="login-email" className="text-[13px] font-medium text-slate">
                  Email
                </label>
                <Input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="off"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="max-md:min-h-11"
                />
              </div>
            )}
            {err && (
              <p role="alert" className="text-[13px] text-st-red">
                {err}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Please wait…" : reset ? "Reset password" : "Create login"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Everyone: change your own password. */
export function PasswordPanel() {
  const { mode, authEmail } = useSession();
  const [now, setNow] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (mode !== "supabase" || !authEmail) return null;

  const change = async (): Promise<string | null> => {
    if (next !== again) return "The two new passwords are not the same.";
    if (next === now) return "Choose a password different from the current one.";
    const { auth } = await pmsClient();
    const check = await auth.signInWithPassword({ email: authEmail, password: now });
    if (check.error)
      return /invalid/i.test(check.error.message)
        ? "The current password is not right."
        : check.error.message;
    const r = await auth.updateUser({ password: next });
    return r.error?.message ?? null;
  };
  const field = (
    id: string,
    label: string,
    v: string,
    set: (s: string) => void,
    fresh: boolean,
  ) => (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-slate">
        {label}
      </label>
      <Input
        id={id}
        type="password"
        required
        minLength={fresh ? 8 : undefined}
        autoComplete={fresh ? "new-password" : "current-password"}
        value={v}
        onChange={(e) => set(e.target.value)}
        className="max-md:min-h-11"
      />
    </div>
  );
  return (
    <form
      className="card-surface max-w-md space-y-3 p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const said = await change().catch(() => "Could not change it. Please try again.");
        setErr(said);
        setBusy(false);
        if (said) return;
        setNow("");
        setNext("");
        setAgain("");
        toast.success("Password changed");
      }}
    >
      <h2 className="text-[15px] font-semibold">Change password</h2>
      <p className="meta">For {authEmail}. At least 8 characters.</p>
      {field("pw-now", "Current password", now, setNow, false)}
      {field("pw-new", "New password", next, setNext, true)}
      {field("pw-again", "New password again", again, setAgain, true)}
      {err && (
        <p role="alert" className="text-[13px] text-st-red">
          {err}
        </p>
      )}
      <Button type="submit" disabled={busy}>
        {busy ? "Please wait…" : "Change password"}
      </Button>
    </form>
  );
}
