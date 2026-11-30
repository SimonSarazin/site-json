import { useQuery } from "@tanstack/react-query";
import type { AacAdminHost } from "@communecter/cocolight-api-client";
import { useCocolight } from "@/hooks/useCocolight";
import { AAC_QUERY_KEYS } from "../constants/queryKeys";

const AUCUN: AacAdminHost[] = [];

/**
 * Porteurs d'appel (organisations, projets) que l'utilisateur connecté administre, avec leurs appels :
 * les annuaires où il peut publier un commun d'un autre appel. Vide sans session.
 */
export function useAacAdminHosts(): { hosts: AacAdminHost[]; isLoading: boolean } {
  const { me } = useCocolight();
  const query = useQuery({
    queryKey: AAC_QUERY_KEYS.ADMIN_HOSTS(me?.id ?? null),
    enabled: Boolean(me),
    staleTime: 10 * 60 * 1000,
    queryFn: async () => (me ? me.getAacAdminHosts() : AUCUN),
  });
  return { hosts: query.data ?? AUCUN, isLoading: query.isLoading };
}
