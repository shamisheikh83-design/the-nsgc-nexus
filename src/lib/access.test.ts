import { describe, expect, it } from "vitest";
import { checkMemberChange, migrateMember } from "./access";
import {
  ACCESS_ROLES,
  MEMBER_ROLES,
  canCreateTasks,
  effectiveTier,
  type AccessRole,
  type Member,
  type MemberRole,
} from "./types";

const mem = (
  id: string,
  access: AccessRole,
  role: MemberRole = "user",
  over: Partial<Member> = {},
): Member => ({
  id,
  full_name: id,
  short_code: id.toUpperCase(),
  email: null,
  user_id: "u-" + id,
  role,
  access,
  responsible_to_id: null,
  is_active: true,
  ...over,
});

describe("App Control role + functional role", () => {
  it("has the four App Control roles and no Admin among the functional roles", () => {
    expect(ACCESS_ROLES.map((r) => r.value)).toEqual(["super_user", "admin", "member", "guest"]);
    const roles = MEMBER_ROLES.map((r) => r.value);
    expect(roles).toContain("director");
    expect(roles).not.toContain("admin" as never);
  });

  it("combines both into one permission tier", () => {
    expect(effectiveTier("super_user", "intern")).toBe("admin");
    expect(effectiveTier("admin", "user")).toBe("admin");
    expect(effectiveTier("guest", "director")).toBe("guest");
    for (const r of ["ceo", "coo", "managing_director", "director"] as const)
      expect(effectiveTier("member", r)).toBe("manager");
    expect(effectiveTier("member", "manager")).toBe("manager");
    expect(effectiveTier("member", "executive")).toBe("manager");
    expect(effectiveTier("member", "assistant_manager")).toBe("manager");
    expect(effectiveTier("member", "intern")).toBe("user");
    expect(effectiveTier("member", "user")).toBe("user");
  });

  it("only admins and managers create tasks (guests and users never do)", () => {
    const s = (role: "admin" | "manager" | "user" | "guest") => ({
      role,
      access: "member" as const,
      memberId: "x",
    });
    expect(canCreateTasks(s("admin"))).toBe(true);
    expect(canCreateTasks(s("manager"))).toBe(true);
    expect(canCreateTasks(s("user"))).toBe(false);
    expect(canCreateTasks(s("guest"))).toBe(false);
    expect(canCreateTasks(null)).toBe(false);
  });

  it("migrates old data: the Admin job role becomes Director + Super User", () => {
    expect(migrateMember({ role: "admin" })).toEqual({ role: "director", access: "super_user" });
    expect(migrateMember({ role: "intern" })).toEqual({ role: "intern", access: "member" });
    expect(migrateMember({ role: "manager", access: "guest" })).toEqual({
      role: "manager",
      access: "guest",
    });
  });
});

describe("who may change App Control roles", () => {
  const su = mem("su", "super_user", "director");
  const ad = mem("ad", "admin", "manager");
  const me = mem("me", "member");
  const all = [su, ad, me];
  it("a Super User may appoint Admins and Super Users", () => {
    expect(
      checkMemberChange({ access: "super_user" }, me, { ...me, access: "admin" }, all),
    ).toBeNull();
    expect(
      checkMemberChange({ access: "super_user" }, me, { ...me, access: "super_user" }, all),
    ).toBeNull();
  });
  it("an Admin may set Member and Guest, but not appoint Admins or Super Users", () => {
    expect(checkMemberChange({ access: "admin" }, me, { ...me, access: "guest" }, all)).toBeNull();
    expect(checkMemberChange({ access: "admin" }, me, { ...me, access: "admin" }, all)).toMatch(
      /Super User/,
    );
    expect(checkMemberChange({ access: "admin" }, undefined, mem("n", "super_user"), all)).toMatch(
      /Super User/,
    );
  });
  it("an Admin cannot touch a Super User, or demote or deactivate another Admin", () => {
    expect(checkMemberChange({ access: "admin" }, su, { ...su, role: "manager" }, all)).toMatch(
      /Super User/,
    );
    expect(checkMemberChange({ access: "admin" }, ad, { ...ad, access: "member" }, all)).toMatch(
      /Super User/,
    );
    expect(checkMemberChange({ access: "admin" }, ad, { ...ad, is_active: false }, all)).toMatch(
      /deactivate/,
    );
    expect(checkMemberChange({ access: "admin" }, ad, { ...ad, role: "director" }, all)).toBeNull();
  });
  it("there is always an active Super User who can sign in", () => {
    expect(
      checkMemberChange({ access: "super_user" }, su, { ...su, access: "admin" }, all),
    ).toMatch(/At least one/);
    expect(
      checkMemberChange({ access: "super_user" }, su, { ...su, is_active: false }, all),
    ).toMatch(/At least one/);
    expect(checkMemberChange({ access: "super_user" }, su, { ...su, user_id: null }, all)).toMatch(
      /At least one/,
    );
    const two = [...all, mem("su2", "super_user")];
    expect(
      checkMemberChange({ access: "super_user" }, su, { ...su, access: "admin" }, two),
    ).toBeNull();
  });
});
