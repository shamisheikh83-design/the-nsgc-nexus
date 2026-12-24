import { Outlet, createFileRoute, useNavigate } from "@tanstack/react-router";
import { CategoryIcon } from "@/components/app/bits";
import { PageBody, PageHeader } from "@/components/app/Page";
import { TaskListView } from "@/components/app/TaskList";
import { parseListSearch } from "@/lib/filters";
import { useCategoryStats } from "@/lib/hooks";
import { useLookups } from "@/lib/session";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/app/bits";

export const Route = createFileRoute("/categories/$id")({
  validateSearch: (s: Record<string, unknown>) => parseListSearch(s),
  component: CategoryPage,
});

function CategoryPage() {
  const { id } = Route.useParams();
  const search = Route.useSearch();
  const nav = useNavigate({ from: "/categories/$id" });
  const lk = useLookups();
  const cat = lk.allCategories.find((c) => c.id === id);
  const stats = useCategoryStats(id);
  if (!cat)
    return (
      <>
        <PageHeader title="Category" />
        <PageBody>
          <div className="card-surface">
            <EmptyState text="This category doesn't exist." />
          </div>
        </PageBody>
      </>
    );
  const s = stats.data;
  const set = (patch: Record<string, unknown>) =>
    void nav({
      search: ((p: Record<string, unknown>) => ({ ...p, ...patch, page: undefined })) as never,
      replace: true,
    });
  const Stat = ({
    label,
    value,
    onClick,
    active,
  }: {
    label: string;
    value?: number;
    onClick: () => void;
    active?: boolean;
  }) => (
    <button
      type="button"
      onClick={onClick}
      className={`card-surface min-w-[110px] flex-1 px-3.5 py-2.5 text-left hover:bg-light-grey ${active ? "ring-2 ring-st-blue/40" : ""}`}
    >
      <span className="meta">{label}</span>
      <span className="mt-0.5 block text-[22px] font-semibold leading-none tnum">
        {value ?? <Skeleton className="h-5 w-8" />}
      </span>
    </button>
  );
  return (
    <>
      <PageHeader title={cat.name} defaults={{ categoryId: cat.id, lockCategory: true }} />
      <PageBody>
        <div className="flex items-center gap-3">
          <CategoryIcon name={cat.icon} color={cat.color} size={36} />
          <div className="flex-1">
            <p className="section-title">{cat.name}</p>
            {!cat.is_active && <p className="meta">Inactive — hidden from new-task choices</p>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Stat
            label="Open"
            value={s?.open}
            active={search.state === "open" && !search.flag}
            onClick={() => set({ state: "open", flag: undefined })}
          />
          <Stat
            label="Overdue"
            value={s?.overdue}
            active={search.flag === "Overdue"}
            onClick={() => set({ state: "open", flag: "Overdue" })}
          />
          <Stat
            label="Closed"
            value={s?.closed}
            active={search.state === "closed"}
            onClick={() => set({ state: "closed", flag: undefined })}
          />
        </div>
        <TaskListView
          categoryId={id}
          search={search}
          onSearch={(next) => void nav({ search: next as never, replace: true })}
        />
      </PageBody>
      <Outlet />
    </>
  );
}
