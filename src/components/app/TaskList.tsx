import { useCallback, useEffect, useState } from "react";
import { Plus } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { filtersToSearch, searchToFilters, type ListSearch } from "@/lib/filters";
import { useTasks } from "@/lib/hooks";
import { usePrefs, useSession } from "@/lib/session";
import { canCreateTasks, type SortKey, type TaskFilters } from "@/lib/types";
import { useActions } from "./actions";
import { FilterBar } from "./FilterBar";
import { QuickAddRow } from "./QuickAdd";
import { BulkBar } from "./BulkBar";
import { Pager, TaskTable, type Selection } from "./TaskTable";

export function TaskListView({
  search,
  onSearch,
  categoryId,
  extraAbove,
}: {
  search: ListSearch;
  onSearch: (s: ListSearch) => void;
  categoryId?: string;
  extraAbove?: React.ReactNode;
}) {
  const [prefs, setPrefs] = usePrefs();
  const { scope } = useSession();
  const act = useActions();
  const filters: TaskFilters = {
    ...searchToFilters(search),
    ...(categoryId ? { categoryId } : {}),
  };
  const sort = ((search.sort as SortKey) ?? "default") as SortKey;
  const dir = (search.dir === "desc" ? "desc" : "asc") as "asc" | "desc";
  const page = search.page ?? 1;
  const q = useTasks(filters, sort, dir, page);
  const canCreate = canCreateTasks(scope);
  // tasks ticked for a bulk action (kept while paging; cleared when the filters change)
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const filterKey = JSON.stringify(filtersToSearch(filters));
  useEffect(() => setPicked(new Set()), [filterKey]);
  const toggle = useCallback(
    (id: string) =>
      setPicked((p) => {
        const n = new Set(p);
        if (!n.delete(id)) n.add(id);
        return n;
      }),
    [],
  );
  const toggleMany = useCallback(
    (ids: string[], on: boolean) =>
      setPicked((p) => {
        const n = new Set(p);
        ids.forEach((id) => (on ? n.add(id) : n.delete(id)));
        return n;
      }),
    [],
  );
  const selection: Selection | undefined = canCreate
    ? { ids: picked, onToggle: toggle, onToggleMany: toggleMany }
    : undefined;

  const push = (s: ListSearch) => onSearch(categoryId ? { ...s, cat: undefined } : s);
  const change = (patch: Partial<TaskFilters>) =>
    push({ ...filtersToSearch({ ...filters, ...patch }), sort: search.sort, dir: search.dir });
  const onSort = (k: SortKey) =>
    push({
      ...search,
      sort: k,
      dir: sort === k && dir === "asc" ? "desc" : "asc",
      page: undefined,
    });
  const hasFilters = Object.entries(filtersToSearch(filters)).some(
    ([k]) => k !== "state" && !(categoryId && k === "cat"),
  );

  return (
    <div className="space-y-3">
      {canCreate && <QuickAddRow categoryId={categoryId} />}
      {extraAbove}
      <FilterBar
        f={filters}
        onChange={change}
        prefs={prefs}
        onPrefs={setPrefs}
        opts={{ hideCategory: !!categoryId }}
      />
      {selection && picked.size > 0 && (
        <BulkBar ids={[...picked]} rows={q.data?.rows ?? []} onClear={() => setPicked(new Set())} />
      )}
      <TaskTable
        selection={selection}
        rows={q.data?.rows}
        loading={q.isLoading}
        sort={sort}
        dir={dir}
        onSort={onSort}
        prefs={prefs}
        emptyText={
          hasFilters
            ? "No tasks match these filters."
            : filters.state === "closed"
              ? "No closed tasks yet."
              : filters.state === "all"
                ? "No tasks yet."
                : "No open tasks."
        }
        emptyAction={
          hasFilters ? (
            <Button variant="outline" onClick={() => push({ state: filters.state })}>
              Clear filters
            </Button>
          ) : canCreate ? (
            <Button
              onClick={() =>
                act.newTask(categoryId ? { categoryId, lockCategory: true } : undefined)
              }
            >
              <Plus />
              New Task
            </Button>
          ) : undefined
        }
      />
      <Pager
        page={q.data?.page ?? page}
        pageSize={q.data?.pageSize ?? 50}
        total={q.data?.total ?? 0}
        onPage={(p) => push({ ...search, page: p })}
      />
    </div>
  );
}
