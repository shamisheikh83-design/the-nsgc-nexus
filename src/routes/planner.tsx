import { createFileRoute } from "@tanstack/react-router";
import { CalendarBoard } from "@/components/app/CalendarBoard";
import { PageBody, PageHeader } from "@/components/app/Page";
import { ChecklistBoard } from "@/components/pms/Checklists";
import { GroupTabs } from "@/components/pms/GroupTabs";
import { useHiddenModules } from "@/lib/pms";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/planner")({
  head: () => ({ meta: [{ title: "Planner & Checks — The NSGC Nexus" }] }),
  component: Planner,
});

/** A small calendar and the checklists on one screen. */
function Planner() {
  const { mode } = useSession();
  const hidden = useHiddenModules();
  const lists = mode === "supabase" && !hidden.has("checklists");
  return (
    <>
      <PageHeader title="Planner & Checks" />
      <PageBody>
        <GroupTabs />
        <div
          className={cn(
            "grid items-start gap-4",
            lists && "lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_320px]",
          )}
        >
          <CalendarBoard compact />
          {lists && (
            <div className="min-w-0 lg:sticky lg:top-[calc(var(--dock-t,0px)+4.5rem)] lg:max-h-[calc(100dvh-var(--dock-t,0px)-var(--dock-b,0px)-5.5rem)] lg:overflow-y-auto">
              <ChecklistBoard side />
            </div>
          )}
        </div>
      </PageBody>
    </>
  );
}
