import { createFileRoute } from "@tanstack/react-router";
import { ChecklistBoard } from "@/components/pms/Checklists";
import { ModulePage } from "@/components/pms/kit";

export const Route = createFileRoute("/checklists")({
  head: () => ({ meta: [{ title: "My checklists — The NSGC Nexus" }] }),
  component: () => (
    <ModulePage title="Planner & Checks" module="checklists">
      <ChecklistBoard />
    </ModulePage>
  ),
});
