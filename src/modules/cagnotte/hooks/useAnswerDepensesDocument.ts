/**
 * `answers.<step>.depense` d'une réponse, tel que le document le porte (sans coercion) :
 * le repli `docs.depenses` des mutations de jalon. Même clé et même lecture que
 * `useCommunRawDepensesDocument` (module AAC) : les deux partagent le cache.
 */
import { useQuery } from "@tanstack/react-query";
import { useCocolight } from "@/hooks/useCocolight";
import { CAGNOTTE_QUERY_KEYS } from "@/modules/cagnotte/constants/queryKeys";
import { asRecord, DEFAULT_AAC_STEP } from "@/modules/cagnotte/utils/dataTransform";

export function useAnswerDepensesDocument(answerId?: string | null, step: string = DEFAULT_AAC_STEP) {
  const { api } = useCocolight();
  const id = String(answerId ?? "").trim();

  return useQuery({
    queryKey: CAGNOTTE_QUERY_KEYS.COMMUN_RAW_DEPENSES(id || undefined, step),
    enabled: !!api && !!id,
    queryFn: async (): Promise<unknown> => {
      const answer = await api!.answer({ id });
      return asRecord(asRecord(asRecord(answer.serverData).answers)[step]).depense ?? null;
    },
  });
}
