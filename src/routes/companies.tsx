import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDelete, FormDialog, Listing, ModulePage, usePeople } from "@/components/pms/kit";
import { useAllTasks } from "@/lib/hooks";
import { Pencil, Plus } from "@/lib/icons";
import { deleteRow, upsertRow, useMayDelete, usePms, useSave, type Row } from "@/lib/pms";
import { useLookups, useSession } from "@/lib/session";
import { buildTree } from "@/lib/tree";
import { isAdminTier } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/companies")({
  head: () => ({ meta: [{ title: "Companies — The NSGC Nexus" }] }),
  component: Companies,
});

function Companies() {
  const { scope } = useSession();
  const people = usePeople();
  const lk = useLookups();
  const { run, busy } = useSave();
  const admin = isAdminTier(scope);
  const mayDelete = useMayDelete();
  const [co, setCo] = useState<Row | "new" | null>(null);
  const companies = usePms(["companies"], (sb) =>
    sb.from("companies").select("*").order("sort_order").order("name"),
  );
  const all = useAllTasks();
  const tree = useMemo(() => (all.data ? buildTree(all.data.views, all.data.d) : []), [all.data]);
  const treeOf = (id: string) => tree.find((c) => c.id === id);
  const projectsOf = (id: string) => lk.allProjects.filter((p) => p.company_id === id).length;
  // a new company goes to the end of every list
  const last = Math.max(0, ...(companies.data ?? []).map((c) => Number(c.sort_order)));
  return (
    <ModulePage
      title="Companies"
      actions={
        admin && (
          <Button variant="outline" onClick={() => setCo("new")}>
            <Plus />
            Company
          </Button>
        )
      }
    >
      <Listing q={companies} empty="No companies yet.">
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {(companies.data ?? []).map((c) => (
            <li
              key={c.id}
              className="card-surface space-y-2 p-4"
              style={{ borderLeft: `3px solid ${String(c.color)}` }}
            >
              <div className="flex items-start gap-3">
                {!!c.logo_url && (
                  <img src={String(c.logo_url)} alt="" className="size-10 rounded object-contain" />
                )}
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-[14.5px] font-semibold">{String(c.name)}</h2>
                  <p className="meta">
                    {[
                      c.short_code,
                      c.is_default ? "Default" : null,
                      c.is_active ? null : "Inactive",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                {admin && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Edit ${c.name}`}
                    onClick={() => setCo(c)}
                  >
                    <Pencil />
                  </Button>
                )}
                {(admin || mayDelete("companies")) && (
                  <ConfirmDelete
                    what={String(c.name)}
                    onConfirm={() => void run(deleteRow("companies", c.id), "Company deleted")}
                  />
                )}
              </div>
              <p className="text-[13px]">
                <span className="meta">{String(c.head_role)}</span> {people.name(c.head_id)}
              </p>
              {(() => {
                const n = treeOf(c.id);
                return (
                  <dl className="grid grid-cols-4 gap-1.5 text-center">
                    {(
                      [
                        ["Projects", projectsOf(c.id)],
                        ["Open", (n?.open ?? 0) + (n?.inProgress ?? 0)],
                        ["Closed", n?.closed ?? 0],
                        ["Overdue", n?.overdue ?? 0],
                      ] as const
                    ).map(([label, v]) => (
                      <div key={label} className="rounded-lg border py-1.5">
                        <dd
                          className={cn(
                            "tnum text-[15px] font-semibold",
                            label === "Overdue" && v > 0 && "text-st-red",
                          )}
                        >
                          {v}
                        </dd>
                        <dt className="meta">{label}</dt>
                      </div>
                    ))}
                  </dl>
                );
              })()}
              {!!c.description && <p className="text-[13px] text-slate">{String(c.description)}</p>}
              <div className="flex gap-4 border-t pt-2.5 text-[13px] font-medium text-st-blue">
                <Link
                  to="/projects"
                  search={{ co: c.id }}
                  className="hover:underline max-md:min-h-11 max-md:content-center"
                >
                  Projects
                </Link>
                <Link
                  to="/tasks"
                  search={{ co: c.id, state: "all" } as never}
                  className="hover:underline max-md:min-h-11 max-md:content-center"
                >
                  Tasks
                </Link>
                <Link
                  to="/tree"
                  search={{ co: c.id }}
                  className="hover:underline max-md:min-h-11 max-md:content-center"
                >
                  Tree
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </Listing>
      <FormDialog
        open={!!co}
        onClose={() => setCo(null)}
        title="Company"
        busy={busy}
        fields={[
          { key: "name", label: "Name", required: true },
          { key: "short_code", label: "Short code" },
          {
            key: "head_role",
            label: "Head's title",
            type: "select",
            required: true,
            options: ["Managing Director", "Chief Executive Officer"],
          },
          { key: "head_id", label: "Head", type: "member" },
          { key: "color", label: "Colour", type: "color", required: true },
          { key: "is_active", label: "Active", type: "bool" },
          { key: "logo_url", label: "Logo web address (https)", wide: true },
          { key: "description", label: "Description", type: "textarea" },
        ]}
        initial={
          co && co !== "new"
            ? co
            : { head_role: "Managing Director", color: "#344b68", is_active: true }
        }
        onSave={(v) => {
          if (v.logo_url && !/^https:\/\//.test(String(v.logo_url))) {
            toast.error("The logo address must start with https://");
            return Promise.resolve(false);
          }
          return run(
            co && co !== "new"
              ? upsertRow("companies", v, co.id)
              : upsertRow("companies", { ...v, sort_order: last + 1 }),
            "Company saved",
          );
        }}
      />
    </ModulePage>
  );
}
