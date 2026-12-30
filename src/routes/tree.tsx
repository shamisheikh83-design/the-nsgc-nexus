import { createFileRoute } from "@tanstack/react-router";
import { WorkTree } from "@/components/app/WorkTree";

export interface TreeSearch {
  co?: string;
  proj?: string;
  who?: string;
  q?: string;
}
const str = (v: unknown) => (v === undefined || v === null || v === "" ? undefined : String(v));

export const Route = createFileRoute("/tree")({
  validateSearch: (s: Record<string, unknown>): TreeSearch => ({
    co: str(s.co),
    proj: str(s.proj),
    who: str(s.who),
    q: str(s.q),
  }),
  head: () => ({ meta: [{ title: "Work Tree — The NSGC Nexus" }] }),
  component: Tree,
});

function Tree() {
  const search = Route.useSearch();
  const nav = Route.useNavigate();
  return (
    <WorkTree
      search={search}
      onSearch={(p) => void nav({ search: { ...search, ...p }, replace: true })}
    />
  );
}
