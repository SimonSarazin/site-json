/**
 * Ce qu'un hôte doit savoir d'un projet pour proposer actions et jalons : l'entité
 * `Project`, les droits cagnotte calculés sur elle, et ses jalons.
 */
import { useMemo } from "react";
import { readProjectMilestoneOptions } from "@/modules/cagnotte/lib/projectMilestoneOptions";
import { useCagnottePermissions } from "./useCagnottePermissions";
import { useProjectEntity } from "./useProjectEntity";

export function useProjectActionPermissions(projectId?: string | null) {
  const { data, isLoading } = useProjectEntity(projectId);
  const project = data ?? null;
  const perms = useCagnottePermissions(project);
  const milestones = useMemo(() => readProjectMilestoneOptions(project), [project]);
  return { project, perms, milestones, isLoading };
}
