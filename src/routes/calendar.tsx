import { createFileRoute } from "@tanstack/react-router";
import { CalendarBoard } from "@/components/app/CalendarBoard";
import { PageBody, PageHeader } from "@/components/app/Page";
import { GroupTabs } from "@/components/pms/GroupTabs";

export const Route = createFileRoute("/calendar")({
  head: () => ({ meta: [{ title: "Calendar — The NSGC Nexus" }] }),
  component: () => (
    <>
      <PageHeader title="Planner & Checks" />
      <PageBody>
        <GroupTabs />
        <CalendarBoard />
      </PageBody>
    </>
  ),
});
