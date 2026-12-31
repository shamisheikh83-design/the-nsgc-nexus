import type { AccessRole, Member, Scope } from "./types";

const TOP: AccessRole[] = ["super_user", "admin"];

/**
 * Rules for changing a team member's access level or standing. Returns the reason a change is refused, or null.
 * Mirrors the database trigger `guard_team_members`; both must agree.
 *  - Only a Super User gives or changes an access level. A person added by an Admin starts as a Member.
 *  - Only a Super User changes a Super User, or deactivates an Admin.
 *  - There must always be an active Super User who can sign in.
 */
export function checkMemberChange(
  scope: Pick<Scope, "access">,
  before: Member | undefined,
  after: Member,
  all: Member[],
): string | null {
  if (scope.access !== "super_user") {
    if ((before?.access ?? "member") !== after.access)
      return "Only a Super User can change an access level.";
    if (before && TOP.includes(before.access)) {
      if (before.access === "super_user") return "Only a Super User can change a Super User.";
      if (before.is_active !== after.is_active) return "Only a Super User can deactivate an Admin.";
    }
  }
  const next = before ? all.map((m) => (m.id === after.id ? after : m)) : [...all, after];
  if (!next.some((m) => m.access === "super_user" && m.is_active && m.user_id))
    return "At least one active Super User with a login is required.";
  return null;
}

/** Older saved data: the Admin job role became an access level. */
export function migrateMember<T extends { role?: string; access?: string }>(m: T): T {
  const x = m as { role?: string; access?: string };
  if (x.role === "admin") {
    x.role = "director";
    x.access = x.access ?? "super_user";
  }
  x.access = x.access ?? "member";
  return m;
}
