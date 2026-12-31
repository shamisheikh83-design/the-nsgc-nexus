import { describe, expect, it } from "vitest";
import { checkMemberChange, migrateMember } from "./access";
import {
  ACCESS_ROLES,
  MEMBER_ROLES,
  canCreateTasks,
  canWorkOn,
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

describe("access level and role", () => {
  it("has five access levels, and the role gives no rights", () => {
    expect(ACCESS_ROLES.map((r) => r.value)).toEqual([
      "super_user",
      "admin",
      "manager",
      "member",
      "guest",
    ]);
    expect(MEMBER_ROLES).toHaveLength(9);
    expect(MEMBER_ROLES.map((r) => r.value)).not.toContain("admin" as never);
  });

  it("maps the access level alone to a permission tier", () => {
    expect(effectiveTier("super_user")).toBe("admin");
    expect(effectiveTier("admin")).toBe("admin");
    expect(effectiveTier("manager")).toBe("manager");
    expect(effectiveTier("member")).toBe("user");
    expect(effectiveTier("guest")).toBe("guest");
    expect(effectiveTier(undefined)).toBe("user");
  });

  it("lets a person change only their own task, unless they are a manager or admin", () => {
    const s = (role: "admin" | "manager" | "user" | "guest") => ({
      role,
      access: "member" as const,
      memberId: "me",
    });
    const mine = { assigned_to_id: "me" };
    const theirs = { assigned_to_id: "you" };
    expect([canWorkOn(s("user"), mine), canWorkOn(s("user"), theirs)]).toEqual([true, false]);
    expect([canWorkOn(s("manager"), theirs), canWorkOn(s("admin"), theirs)]).toEqual([true, true]);
    expect([canWorkOn(s("guest"), mine), canWorkOn(null, mine)]).toEqual([false, false]);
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
  it("an Admin adds people as Members but never gives or changes an access level", () => {
    expect(checkMemberChange({ access: "admin" }, undefined, mem("n", "member"), all)).toBeNull();
    expect(checkMemberChange({ access: "admin" }, me, { ...me, role: "ceo" }, all)).toBeNull();
    for (const access of ["guest", "manager"] as const)
      expect(checkMemberChange({ access: "admin" }, me, { ...me, access }, all)).toMatch(
        /Super User/,
      );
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
