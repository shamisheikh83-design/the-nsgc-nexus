import { useMemo } from "react";
import { useMySubtasks } from "./hooks";
import { usePms } from "./pms";
import { useLookups, useSession } from "./session";
import { canWorkOn, type Project, type TaskView } from "./types";

/** Projects the signed-in person runs, directs or is in the team of. */
export function useMyProjects(): Project[] {
  const { member } = useSession();
  const lk = useLookups();
  const team = usePms<{ project_id: string; member_id: string }[]>(["project-members"], (sb) =>
    sb.from("project_members").select("*"),
  );
  return useMemo(() => {
    const me = member?.id;
    if (!me) return [];
    const on = new Set(
      (team.data ?? []).filter((t) => t.member_id === me).map((t) => t.project_id),
    );
    return lk.allProjects.filter(
      (p) =>
        p.is_active &&
        (p.assigned_to_id === me ||
          (p as Project & { director_id?: string | null }).director_id === me ||
          on.has(p.id)),
    );
  }, [member?.id, team.data, lk.allProjects]);
}

/** Ids of the tasks on which the signed-in person has a subtask. */
export function useMySubtaskTasks(): string[] {
  const subs = useMySubtasks();
  return useMemo(() => [...new Set((subs.data ?? []).map((s) => s.task_id))].sort(), [subs.data]);
}

/**
 * What the signed-in person may do with a task. Everyone sees every task; `edit` is for its owner, managers and admins,
 * and `help` (notes, files, time) also for people who have a subtask on it. The database applies the same rules.
 */
export function useTaskRights(t: Pick<TaskView, "id" | "assigned_to_id">) {
  const { scope } = useSession();
  const mine = useMySubtaskTasks();
  const edit = canWorkOn(scope, t);
  return { edit, help: edit || (!!scope && scope.role !== "guest" && mine.includes(t.id)) };
}
