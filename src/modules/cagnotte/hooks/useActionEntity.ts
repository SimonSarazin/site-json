/**
 * L'entité `Action` du SDK, lue par id via son projet parent (`project.action({ id })`,
 * qui charge le document complet : sous-tâches, contributeurs, `max`, auteur…).
 */
import { useQuery } from "@tanstack/react-query";
import type { Action, Project } from "@communecter/cocolight-api-client";
import { useCocolight } from "@/hooks/useCocolight";
import { CAGNOTTE_QUERY_KEYS } from "@/modules/cagnotte/constants/queryKeys";

export function useActionEntity(project: Project | null, actionId?: string | null) {
  const { me } = useCocolight();
  const id = String(actionId ?? "").trim();

  return useQuery({
    queryKey: CAGNOTTE_QUERY_KEYS.ACTION_ENTITY(id || null, me?.id ?? null),
    enabled: !!project && !!id,
    queryFn: async (): Promise<Action> => (await project!.action({ id })) as Action,
  });
}
