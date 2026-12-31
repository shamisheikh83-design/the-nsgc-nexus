import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, Segmented } from "@/components/app/bits";
import { ConfirmDelete, FormDialog, Listing, ModulePage, usePeople } from "@/components/pms/kit";
import { byRole } from "@/components/pms/Members";
import { Pencil, Plus } from "@/lib/icons";
import { deleteRow, upsertRow, usePms, useSave, type Row } from "@/lib/pms";
import { useSession } from "@/lib/session";
import { accessLabel, isAdminTier, roleLabel, type Member } from "@/lib/types";

export const Route = createFileRoute("/people")({
  head: () => ({ meta: [{ title: "Team — The NSGC Nexus" }] }),
  component: People,
});

function People() {
  const { scope } = useSession();
  const people = usePeople();
  const { run, busy } = useSave();
  const [tab, setTab] = useState<"team" | "departments" | "groups">("team");
  const [dep, setDep] = useState<Row | "new" | null>(null);
  const [grp, setGrp] = useState<Row | "new" | null>(null);
  const admin = isAdminTier(scope);
  const team = usePms(["team"], (sb) =>
    sb.from("team_members").select("*").eq("is_active", true).order("full_name"),
  );
  const deps = usePms(["departments"], (sb) =>
    sb.from("departments").select("*").order("sort_order").order("name"),
  );
  const groups = usePms(["groups"], (sb) => sb.from("member_groups").select("*").order("name"));
  const depOf = (id: unknown) => deps.data?.find((d) => d.id === id);
  const cards = [...(team.data ?? [])].sort((a, b) =>
    byRole(a as unknown as Member, b as unknown as Member),
  );
  return (
    <ModulePage
      title="Team"
      actions={
        tab === "team" && admin ? (
          <Button variant="outline" asChild>
            <Link to="/settings" search={{ member: "new" }}>
              <Plus />
              Team member
            </Link>
          </Button>
        ) : tab === "departments" && admin ? (
          <Button variant="outline" onClick={() => setDep("new")}>
            <Plus />
            Department
          </Button>
        ) : tab === "groups" ? (
          <Button variant="outline" onClick={() => setGrp("new")}>
            <Plus />
            Group
          </Button>
        ) : undefined
      }
    >
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "team", label: "People" },
          { value: "departments", label: "Departments" },
          { value: "groups", label: "My groups" },
        ]}
        className="whitespace-nowrap max-md:flex max-md:[&>button]:flex-auto max-md:[&>button]:px-1"
      />
      {tab === "team" && (
        <Listing q={team} empty="No team members yet. Add them in Settings.">
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {cards.map((m) => (
              <li
                key={m.id}
                className="card-surface space-y-2.5 p-4"
                style={{
                  borderLeft: `3px solid ${String(depOf(m.department_id)?.color ?? "transparent")}`,
                }}
              >
                <div className="flex items-center gap-3">
                  <Avatar name={String(m.full_name)} size={38} />
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-[14.5px] font-semibold">{String(m.full_name)}</h2>
                    <p className="meta truncate">{roleLabel(String(m.role))}</p>
                  </div>
                  {admin && (
                    <Button variant="ghost" size="icon" asChild>
                      <Link
                        to="/settings"
                        search={{ member: m.id }}
                        aria-label={`Edit ${m.full_name}`}
                        title="Edit in Settings"
                      >
                        <Pencil />
                      </Link>
                    </Button>
                  )}
                </div>
                <dl className="grid grid-cols-2 gap-1.5 text-[13px]">
                  {(
                    [
                      ["Department", String(depOf(m.department_id)?.name ?? "—")],
                      ["Access level", accessLabel(String(m.access))],
                      ["Responsible to", people.name(m.responsible_to_id)],
                      ["Evaluator", people.name(m.evaluator_id)],
                      ["Phone", String(m.phone ?? "—")],
                      ...(admin ? ([["Email", String(m.email ?? "—")]] as const) : []),
                    ] as const
                  ).map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <dt className="meta">{label}</dt>
                      <dd className="truncate" title={value}>
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
                {!!m.skills && <p className="meta">{String(m.skills)}</p>}
                {admin && !m.user_id && <p className="meta">No login yet</p>}
              </li>
            ))}
          </ul>
        </Listing>
      )}
      {tab === "departments" && (
        <Listing q={deps} empty="No departments yet.">
          <ul className="card-surface divide-y">
            {(deps.data ?? []).map((d) => (
              <li key={d.id} className="flex items-center gap-3 px-4 py-3">
                <span
                  className="size-3 rounded-full"
                  style={{ backgroundColor: String(d.color) }}
                />
                <span className="min-w-0 flex-1">
                  <b className="text-[14px]">{String(d.name)}</b>{" "}
                  <span className="meta">
                    {String(d.description ?? "")}
                    {d.is_active ? "" : " (inactive)"}
                  </span>
                </span>
                <span className="meta tnum">
                  {(team.data ?? []).filter((m) => m.department_id === d.id).length} people
                </span>
                {admin && (
                  <>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit ${d.name}`}
                      onClick={() => setDep(d)}
                    >
                      <Pencil />
                    </Button>
                    <ConfirmDelete
                      what={String(d.name)}
                      onConfirm={() =>
                        void run(deleteRow("departments", d.id), "Department deleted")
                      }
                    />
                  </>
                )}
              </li>
            ))}
          </ul>
        </Listing>
      )}
      {tab === "groups" && (
        <Listing q={groups} empty="Groups are private to you. Use them to filter attendance.">
          <ul className="card-surface divide-y">
            {(groups.data ?? []).map((g) => (
              <li key={g.id} className="flex items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <b className="text-[14px]">{String(g.name)}</b>
                  <span className="meta block truncate">
                    {(g.member_ids as string[]).map(people.name).join(", ") || "Nobody yet"}
                  </span>
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit ${g.name}`}
                  onClick={() => setGrp(g)}
                >
                  <Pencil />
                </Button>
                <ConfirmDelete
                  what={String(g.name)}
                  onConfirm={() => void run(deleteRow("member_groups", g.id), "Group deleted")}
                />
              </li>
            ))}
          </ul>
        </Listing>
      )}
      <FormDialog
        open={!!dep}
        onClose={() => setDep(null)}
        title="Department"
        busy={busy}
        fields={[
          { key: "name", label: "Name", required: true },
          { key: "color", label: "Colour", type: "color", required: true },
          { key: "description", label: "Description", type: "textarea" },
          { key: "is_active", label: "Active", type: "bool" },
        ]}
        initial={dep && dep !== "new" ? dep : { color: "#4388d6", is_active: true }}
        onSave={(v) =>
          run(
            upsertRow("departments", v, dep && dep !== "new" ? dep.id : undefined),
            "Department saved",
          )
        }
      />
      <FormDialog
        open={!!grp}
        onClose={() => setGrp(null)}
        title="Group"
        busy={busy}
        fields={[
          { key: "name", label: "Name", required: true, wide: true },
          { key: "member_ids", label: "People", type: "members" },
        ]}
        initial={grp && grp !== "new" ? grp : {}}
        onSave={(v) =>
          run(
            upsertRow("member_groups", v, grp && grp !== "new" ? grp.id : undefined),
            "Group saved",
          )
        }
      />
    </ModulePage>
  );
}
