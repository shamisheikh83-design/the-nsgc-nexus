import { createFileRoute } from "@tanstack/react-router";
import { TaskDetailSheet } from "@/components/app/TaskDetail";

export const Route = createFileRoute("/tasks/$code")({
  head: ({ params }) => ({ meta: [{ title: `${params.code} — The NSGC Nexus` }] }),
  component: Detail,
});
function Detail() {
  const { code } = Route.useParams();
  return <TaskDetailSheet code={code} />;
}
