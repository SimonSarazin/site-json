import { useQuery } from "@tanstack/react-query";
import type { AacAdminHost } from "@communecter/cocolight-api-client";
import { useCocolight } from "@/hooks/useCocolight";
import { AAC_QUERY_KEYS } from "../constants/queryKeys";
import { administersOtherHost } from "../lib/otherDirectories";

const AUCUN: AacAdminHost[] = [];

/**
 * Porteurs d'appel (organisations, projets) que l'utilisateur connecté administre, avec leurs appels :
 * les annuaires où il peut publier un commun d'un autre appel. Vide sans session, et sans requête
 * quand ses liens ne portent aucun admin d'un porteur autre que `currentHostId`.
 */
export function useAacAdminHosts(currentHostId?: string | null): { hosts: AacAdminHost[]; isLoading: boolean } {
  const { me } = useCocolight();
  const query = useQuery({
    queryKey: AAC_QUERY_KEYS.ADMIN_HOSTS(me?.id ?? null),
    enabled: Boolean(me) && administersOtherHost(me?.serverData, currentHostId),
    staleTime: 10 * 60 * 1000,
    queryFn: async () => (me ? me.getAacAdminHosts() : AUCUN),
  });
  return { hosts: query.data ?? AUCUN, isLoading: query.isLoading };
}
