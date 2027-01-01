/** What the first answer of the database means. */
export type Answer = "ok" | "retry" | "sign-in" | "local";

/**
 * A database that is slow or out of reach is asked again; it must never look like an app without a database.
 * Only one that answers "there are no such tables" has not been set up, and then the app works in the browser alone.
 */
export function readAnswer(r: {
  error: { code?: string; message?: string } | null;
  status?: number;
}): Answer {
  if (!r.error) return "ok";
  if (r.error.code === "PGRST205" || r.error.code === "42P01") return "local";
  if (r.status === 401 || /^PGRST30[0-3]$/.test(r.error.code ?? "")) return "sign-in";
  return "retry";
}

/** Seconds to wait before asking again: soon at first, then every 15 seconds. */
export const retryDelay = (tries: number) => Math.min(15, 2 ** Math.min(tries, 4)) * 1000;

/** Gives up waiting after a while; the request itself may still finish. */
export function within<T>(p: PromiseLike<T>, ms: number): Promise<T> {
  return new Promise<T>((done, fail) => {
    const t = setTimeout(() => fail(new Error("timeout")), ms);
    Promise.resolve(p).then(
      (v) => {
        clearTimeout(t);
        done(v);
      },
      (e: unknown) => {
        clearTimeout(t);
        fail(e instanceof Error ? e : new Error(String(e)));
      },
    );
  });
}
