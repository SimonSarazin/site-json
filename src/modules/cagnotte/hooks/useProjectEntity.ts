/**
 * L'entité `Project` du SDK, lue par id. Via `me.project` quand l'utilisateur est
 * connecté : c'est son contexte qui fait remonter la membership, donc `isAdmin()`.
 * `null` si le projet ne se résout pas.
 */
import { useQuery } from "@tanstack/react-query";
import type { Project } from "@communecter/cocolight-api-client";
import { useCocolight } from "@/hooks/useCocolight";
import { CAGNOTTE_QUERY_KEYS } from "@/modules/cagnotte/constants/queryKeys";

export function useProjectEntity(projectId?: string | null) {
  const { api, me } = useCocolight();
  const id = String(projectId ?? "").trim();

  return useQuery({
    queryKey: CAGNOTTE_QUERY_KEYS.PROJECT_ENTITY(id || null, me?.id ?? null),
    enabled: !!id && (!!me || !!api),
    // Un échec (`null`) est relu à la prochaine ouverture au lieu de rester en cache.
    staleTime: (query) => (query.state.data ? 2 * 60 * 1000 : 0),
    queryFn: async (): Promise<Project | null> => {
      try {
        return (me ? await me.project({ id }) : await api!.project({ id })) as Project;
      } catch (error) {
        console.warn("[useProjectEntity] projet non résolu", error);
        return null;
      }
    },
  });
}
