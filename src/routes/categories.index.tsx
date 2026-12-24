import { Navigate, createFileRoute } from "@tanstack/react-router";
import { useLookups } from "@/lib/session";

export const Route = createFileRoute("/categories/")({ component: First });
function First() {
  const lk = useLookups();
  const first = lk.categories[0];
  return first ? <Navigate to="/categories/$id" params={{ id: first.id }} replace /> : null;
}
