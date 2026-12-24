// Creates a login for a team member, or gives them a new password. Only an active Super User may call it.
// Runs in Supabase, because it needs the service key, which must never be in the website. It checks the caller itself
// (deployed with verify_jwt off) and never logs or stores a password: the new one is returned once.
import { createClient } from "npm:@supabase/supabase-js@2";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-region",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  "Content-Type": "application/json",
};
class Refused extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const key =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ??
  JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default;
const db = createClient(Deno.env.get("SUPABASE_URL")!, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const same = (a: unknown, b: unknown) =>
  String(a ?? "")
    .trim()
    .toLowerCase() === b;

/** 12 characters from 32 that are not easily confused (60 bits), e.g. k7mp-3xqa-w9td */
function newPassword() {
  const set = "abcdefghijkmnpqrstuvwxyz23456789";
  const c = [...crypto.getRandomValues(new Uint8Array(12))].map((n) => set[n % 32]).join("");
  return `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`;
}

async function caller(req: Request) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data } = token ? await db.auth.getUser(token) : { data: { user: null } };
  if (!data.user) throw new Refused(401, "Sign in again.");
  const me = await db
    .from("team_members")
    .select("id")
    .eq("user_id", data.user.id)
    .eq("is_active", true)
    .eq("access", "super_user")
    .maybeSingle();
  if (me.error) throw me.error;
  if (!me.data) throw new Refused(403, "Only a Super User can manage logins.");
  return me.data.id as string;
}

async function findLogin(email: string) {
  for (let page = 1; ; page++) {
    const r = await db.auth.admin.listUsers({ page, perPage: 500 });
    if (r.error) throw r.error;
    const hit = r.data.users.find((u) => same(u.email, email));
    if (hit || r.data.users.length < 500) return hit;
  }
}

async function handle(req: Request) {
  const me = await caller(req);
  const body = await req.json().catch(() => null);
  const memberId = String(body?.member_id ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(memberId)) throw new Refused(400, "Choose a team member.");
  const all = await db.from("team_members").select("id,email,user_id,is_active");
  if (all.error) throw all.error;
  const m = all.data.find((x) => x.id === memberId);
  if (!m) throw new Refused(404, "That team member no longer exists.");
  if (!m.is_active) throw new Refused(400, "Make this person active first.");
  const password = newPassword();
  let email: string;

  if (body.action === "reset") {
    if (m.id === me) throw new Refused(400, "Change your own password in Settings.");
    if (!m.user_id) throw new Refused(400, "This person has no login yet.");
    const r = await db.auth.admin.updateUserById(m.user_id, { password });
    if (r.error) throw r.error;
    email = r.data.user.email ?? "";
  } else if (body.action === "create") {
    if (m.user_id) throw new Refused(409, "This person already has a login.");
    email = String(body.email ?? "")
      .trim()
      .toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      throw new Refused(400, "Enter a valid email address.");
    if (all.data.some((x) => x.id !== m.id && same(x.email, email)))
      throw new Refused(409, "Another team member already uses this email.");
    const r = await db.auth.admin.createUser({ email, password, email_confirm: true });
    let id = r.data.user?.id;
    const made = !!id;
    if (!id) {
      // The email may have a login that nobody uses yet, for example one added in the Supabase dashboard.
      const old = await findLogin(email);
      if (!old) throw r.error;
      if (all.data.some((x) => x.user_id === old.id))
        throw new Refused(409, "Another team member already uses this email.");
      const u = await db.auth.admin.updateUserById(old.id, { password, email_confirm: true });
      if (u.error) throw u.error;
      id = old.id;
    }
    const link = await db
      .from("team_members")
      .update({ user_id: id, email })
      .eq("id", m.id)
      .is("user_id", null)
      .select("id");
    if (link.error || !link.data.length) {
      if (made) await db.auth.admin.deleteUser(id);
      throw link.error ?? new Refused(409, "This person already has a login.");
    }
  } else throw new Refused(400, "Unknown request.");

  const log = await db.from("audit_log").insert({
    entity: "team_member",
    entity_id: m.id,
    action: body.action === "create" ? "login created" : "password reset",
    new_value: { email },
    actor_id: me,
  });
  if (log.error) console.error("audit_log", log.error.message);
  return { email, password };
}

Deno.serve(async (req) => {
  const send = (status: number, o: unknown) => new Response(JSON.stringify(o), { status, headers });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return send(405, { error: "POST only" });
  try {
    return send(200, await handle(req));
  } catch (e) {
    if (e instanceof Refused) return send(e.status, { error: e.message });
    console.error("team-login", e instanceof Error ? e.message : JSON.stringify(e));
    return send(500, { error: "Could not do that. Please try again." });
  }
});
