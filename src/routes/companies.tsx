import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Bar,
  ConfirmDelete,
  FormDialog,
  Listing,
  ModulePage,
  Table,
  usePeople,
} from "@/components/pms/kit";
import { CompanyMark, CompanyMarkUpload } from "@/components/pms/Picture";
import { useViewMode, ViewSwitch, type ViewDef } from "@/components/pms/ViewMode";
import { useAllTasks } from "@/lib/hooks";
import { LayoutGrid, ListTree, Pencil, Plus, Rows3 } from "@/lib/icons";
import { deleteRow, upsertRow, useMayDelete, usePms, useSave, type Row } from "@/lib/pms";
import { PICTURE_ERROR, pictureOk } from "@/lib/picture";
import { useLookups, useSession } from "@/lib/session";
import { buildTree, type TreeCounts } from "@/lib/tree";
import { isAdminTier } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/companies")({
  head: () => ({ meta: [{ title: "Companies — The NSGC Nexus" }] }),
  component: Companies,
});

const VIEWS: ViewDef<"cards" | "details" | "list">[] = [
  { key: "cards", label: "Cards", icon: LayoutGrid },
  { key: "details", label: "With projects", icon: ListTree },
  { key: "list", label: "List", icon: Rows3 },
];
const NONE: TreeCounts & { projects?: undefined } = {
  total: 0,
  open: 0,
  inProgress: 0,
  closed: 0,
  overdue: 0,
  pct: 0,
};
const codeOf = (c: Row) =>
  [c.short_code, c.is_default ? "Default" : null, c.is_active ? null : "Inactive"]
    .filter(Boolean)
    .join(" · ");

const Count = ({ n, one, many, red }: { n: number; one: string; many: string; red?: boolean }) => (
  <span className={cn(red && n > 0 && "font-medium text-st-red")}>
    <b className="tnum font-semibold">{n}</b> {n === 1 ? one : many}
  </span>
);
const Links = ({ id }: { id: string }) => (
  <span className="inline-flex gap-4 align-middle text-[13px] font-medium text-st-blue [&>a:hover]:underline max-md:[&>a]:min-h-11 max-md:[&>a]:content-center">
    <Link to="/projects" search={{ co: id }}>
      Projects
    </Link>
    <Link to="/tasks" search={{ co: id, state: "all" } as never}>
      Tasks
    </Link>
    <Link to="/tree" search={{ co: id }}>
      Tree
    </Link>
  </span>
);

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
  const projectsOf = (id: string) => lk.allProjects.filter((p) => p.company_id === id);
  const [view, setView] = useViewMode("companies", VIEWS);
  const rows = companies.data ?? [];
  const tools = (c: Row) => (
    <span className="inline-flex shrink-0 align-middle">
      {admin && (
        <Button
          variant="ghost"
          size="icon"
          className="size-8 max-md:size-11"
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
    </span>
  );
  // a new company goes to the end of every list
  const last = Math.max(0, ...(companies.data ?? []).map((c) => Number(c.sort_order)));
  return (
    <ModulePage
      title="Companies"
      module="companies"
      actions={
        admin && (
          <Button variant="outline" onClick={() => setCo("new")}>
            <Plus />
            Company
          </Button>
        )
      }
    >
      <ViewSwitch views={VIEWS} value={view} onChange={setView} />
      <Listing q={companies} empty="No companies yet.">
        {view === "list" ? (
          <Table
            head={["Company", "Head", "Projects", "Open", "Closed", "Overdue", "Progress", ""]}
          >
            {rows.map((c) => {
              const n = treeOf(c.id) ?? NONE;
              return (
                <tr key={c.id} data-company={String(c.name)}>
                  <td>
                    <span className="flex items-center gap-2">
                      <CompanyMark c={c} />
                      <span className="min-w-0">
                        <b className="block truncate font-medium">{String(c.name)}</b>
                        <span className="meta">{codeOf(c)}</span>
                      </span>
                    </span>
                  </td>
                  <td>{people.name(c.head_id)}</td>
                  <td className="tnum">{projectsOf(c.id).length}</td>
                  <td className="tnum">{n.open + n.inProgress}</td>
                  <td className="tnum">{n.closed}</td>
                  <td className={cn("tnum", n.overdue > 0 && "font-medium text-st-red")}>
                    {n.overdue}
                  </td>
                  <td className="min-w-28">
                    <Bar value={n.pct} color={String(c.color)} />
                  </td>
                  <td className="whitespace-nowrap text-right">
                    <Links id={c.id} />
                    {tools(c)}
                  </td>
                </tr>
              );
            })}
          </Table>
        ) : (
          <ul
            className={cn(
              "grid grid-cols-1 gap-2.5",
              view === "cards" ? "sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4" : "lg:grid-cols-2",
            )}
          >
            {rows.map((c) => {
              const n = treeOf(c.id) ?? NONE;
              const mine = projectsOf(c.id);
              return (
                <li
                  key={c.id}
                  data-company={String(c.name)}
                  className="card-surface p-3"
                  style={{ borderLeft: `3px solid ${String(c.color)}` }}
                >
                  <div className="flex items-center gap-2.5">
                    {admin ? (
                      <CompanyMarkUpload
                        c={c}
                        name={String(c.name)}
                        onPick={(logo_url) =>
                          run(upsertRow("companies", { logo_url }, c.id), "Picture saved")
                        }
                      />
                    ) : (
                      <CompanyMark c={c} className="size-11" />
                    )}
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-[14px] font-semibold leading-tight">
                        {String(c.name)}
                      </h2>
                      <p className="meta truncate">
                        {[codeOf(c), c.head_id ? people.name(c.head_id) : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    {tools(c)}
                  </div>
                  <p className="mt-2 flex flex-wrap gap-x-3 text-[12.5px] text-slate">
                    <Count n={mine.length} one="project" many="projects" />
                    <Count n={n.open + n.inProgress} one="open" many="open" />
                    <Count n={n.closed} one="closed" many="closed" />
                    <Count n={n.overdue} one="overdue" many="overdue" red />
                  </p>
                  {view === "details" && (
                    <>
                      {!!c.description && (
                        <p className="mt-2 line-clamp-2 text-[13px] text-slate">
                          {String(c.description)}
                        </p>
                      )}
                      <ul className="mt-2 divide-y border-t">
                        {!mine.length && <li className="meta py-2">No projects yet.</li>}
                        {mine.map((p) => {
                          const x = n.projects?.find((j) => j.id === p.id) ?? NONE;
                          return (
                            <li key={p.id} className="flex items-center gap-3 py-1.5 text-[13px]">
                              <Link
                                to="/tree"
                                search={{ co: c.id, proj: p.id }}
                                className="min-w-0 flex-1 truncate hover:underline max-md:min-h-11 max-md:content-center"
                              >
                                {p.name}
                              </Link>
                              {x.overdue > 0 && (
                                <span className="text-[12px] text-st-red">{x.overdue} overdue</span>
                              )}
                              <span className="meta tnum">
                                {x.closed}/{x.total}
                              </span>
                              <span className="w-20">
                                <Bar value={x.pct} />
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </>
                  )}
                  <div className="mt-2 border-t pt-2">
                    <Links id={c.id} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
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
          { key: "logo_url", label: "Picture", type: "picture" },
          { key: "description", label: "Description", type: "textarea" },
        ]}
        initial={
          co && co !== "new"
            ? co
            : { head_role: "Managing Director", color: "#344b68", is_active: true }
        }
        onSave={(v) => {
          if (!pictureOk(v.logo_url)) {
            toast.error(PICTURE_ERROR);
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
