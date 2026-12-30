import { Link, Outlet, createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageBody, PageHeader } from "@/components/app/Page";
import { TaskListView } from "@/components/app/TaskList";
import { Button } from "@/components/ui/button";
import { parseListSearch } from "@/lib/filters";
import { Megaphone, RotateCcw } from "@/lib/icons";
import { useHiddenModules } from "@/lib/pms";
import { useSession } from "@/lib/session";
import { canCreateTasks } from "@/lib/types";

export const Route = createFileRoute("/tasks")({
  validateSearch: (s: Record<string, unknown>) => parseListSearch(s),
  head: () => ({ meta: [{ title: "All Tasks — The NSGC Nexus" }] }),
  component: AllTasks,
});

function AllTasks() {
  const search = Route.useSearch();
  const nav = useNavigate({ from: "/tasks" });
  const { scope, mode } = useSession();
  const hidden = useHiddenModules();
  return (
    <>
      <PageHeader
        title="All Tasks"
        actions={
          mode === "supabase" && (
            <>
              {canCreateTasks(scope) && (
                <Button variant="outline" asChild>
                  <Link to="/repeating">
                    <RotateCcw />
                    Repeating
                  </Link>
                </Button>
              )}
              {!hidden.has("voice") && (
                <Button variant="outline" asChild>
                  <Link to="/voice">
                    <Megaphone />
                    Voice
                  </Link>
                </Button>
              )}
            </>
          )
        }
      />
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
