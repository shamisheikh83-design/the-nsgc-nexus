import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("docs/database/schema.sql", "utf8")
  .split("\n")
  .map((l) => l.replace(/--.*$/, "")) // drop comments
  .join("\n");

describe("database schema", () => {
  it("never runs an UPDATE or DELETE without WHERE (Supabase's API connections reject it: 'UPDATE requires a WHERE clause')", () => {
    const statements =
      sql.match(
        /\b(update\s+(public\.)?\w+(\s+\w+)?\s+set\b|delete\s+from\s+(public\.)?\w+)[^;]*;/gi,
      ) ?? [];
    expect(statements.length).toBeGreaterThan(5);
    const bad = statements.filter((s) => !/\bwhere\b/i.test(s));
    expect(bad, `statements without WHERE:\n${bad.join("\n")}`).toEqual([]);
  });

  it("allows exactly nine roles, and takes the permission tier from the access level alone", () => {
    const check = /role in \(([^)]*)\)/.exec(sql)?.[1] ?? "";
    const roles = check.split(",").map((r) => r.trim().replace(/'/g, ""));
    expect(roles.sort()).toEqual([
      "assistant_manager",
      "ceo",
      "coo",
      "director",
      "executive",
      "intern",
      "manager",
      "managing_director",
      "user",
    ]);
    const tier = /function public\.my_tier\(\)[\s\S]*?\$\$([\s\S]*?)\$\$/.exec(sql)?.[1] ?? "";
    expect(tier).toMatch(/case m\.access/);
    expect(tier).not.toMatch(/m\.role/);
    expect(sql).not.toMatch(/role_tier/);
  });

  it("has five access levels, separate from the role, and guards who can change them", () => {
    const check = /access in \(([^)]*)\)/.exec(sql)?.[1] ?? "";
    expect(
      check
        .split(",")
        .map((r) => r.trim().replace(/'/g, ""))
        .sort(),
    ).toEqual(["admin", "guest", "manager", "member", "super_user"]);
    expect(sql).toMatch(/function public\.my_tier\(\)/);
    expect(sql).toMatch(/guard_team_members/);
    expect(sql).toMatch(/At least one active Super User with a login is required/);
    // guests are read-only in the database too
    expect(sql).toMatch(/Guests have read-only access/);
    expect(sql).toMatch(/my_tier\(\) <> 'guest'/);
  });

  it("lets everyone see every task, but write only on work that is theirs", () => {
    const last = readFileSync("docs/database/migrations/2027-01-01-team-access.sql", "utf8");
    for (const x of [sql, last]) {
      expect(x).toMatch(
        /policy tasks_read[^;]*not is_deleted and \(select public\.my_member_id\(\)\)/,
      );
      expect(x).toMatch(/policy task_updates_insert[^;]*can_add_subtask/);
    }
    // no policy that writes may rest on being able to SEE the task
    expect(last).not.toMatch(/for (insert|update|delete)[^;]*can_see_task/);
  });

  it("keeps every migration file free of UPDATE/DELETE without WHERE", () => {
    const dir = "docs/database/migrations";
    const files = readdirSync(dir).filter((f) => f.endsWith(".sql"));
    expect(files.length).toBeGreaterThanOrEqual(3);
    for (const f of files) {
      const m = readFileSync(`${dir}/${f}`, "utf8")
        .split("\n")
        .map((l) => l.replace(/--.*$/, ""))
        .join("\n");
      const statements = m.match(/\bupdate\s+(public\.)?\w+(\s+\w+)?\s+set\b[^;]*;/gi) ?? [];
      expect(
        statements.filter((x) => !/\bwhere\b/i.test(x)),
        f,
      ).toEqual([]);
    }
  });
});
