import { Outlet, createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageBody, PageHeader } from "@/components/app/Page";
import { TaskListView } from "@/components/app/TaskList";
import { parseListSearch } from "@/lib/filters";

export const Route = createFileRoute("/tasks")({
  validateSearch: (s: Record<string, unknown>) => parseListSearch(s),
  head: () => ({ meta: [{ title: "All Tasks — The NSGC Nexus" }] }),
  component: AllTasks,
});

function AllTasks() {
  const search = Route.useSearch();
  const nav = useNavigate({ from: "/tasks" });
  return (
    <>
      <PageHeader title="All Tasks" />
      <PageBody>
        <TaskListView
          search={search}
          onSearch={(s) => void nav({ search: s as never, replace: true })}
        />
      </PageBody>
      <Outlet />
    </>
  );
}
