/**
 * L'entité `Action` du SDK, lue par id via son parent (`project.action({ id })`, ou
 * `me.action({ id })` pour une action personnelle), qui charge le document complet :
 * sous-tâches, contributeurs, `max`, auteur…
 */
import { useQuery } from "@tanstack/react-query";
import type { Action } from "@communecter/cocolight-api-client";
import { useCocolight } from "@/hooks/useCocolight";
import type { ActionParent } from "@/modules/cagnotte/actions/mutations/action";
import { CAGNOTTE_QUERY_KEYS } from "@/modules/cagnotte/constants/queryKeys";

export function useActionEntity(project: ActionParent | null, actionId?: string | null) {
  const { me } = useCocolight();
  const id = String(actionId ?? "").trim();

  return useQuery({
    queryKey: CAGNOTTE_QUERY_KEYS.ACTION_ENTITY(id || null, me?.id ?? null),
    enabled: !!project && !!id,
    queryFn: async (): Promise<Action> => (await project!.action({ id })) as Action,
  });
}
