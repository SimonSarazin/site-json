/**
 * Mutation : rendre un commun privé ou public (`Answer.setAacVisibility`, route `AAC_COMMUN_VISIBILITY`).
 * Le serveur exige le déposant ou l'admin du porteur de l'appel de dépôt.
 */
import type { AacCommunVisibility, Api } from "@communecter/cocolight-api-client";
import { useMutationWithToast } from "@/hooks/useMutationWithToast";
import { useT } from "@/hooks/useT";
import { AAC_QUERY_KEYS } from "../constants/queryKeys";
import { COMMUN_ANSWER_PREFIX } from "../prefetch/prefetchCommun";

export function useSaveCommunVisibility(opts: { api: Api | null; answerId: string | null }) {
  const t = useT("modules/aac");

  return useMutationWithToast<AacCommunVisibility, { visibility: AacCommunVisibility }>({
    mutationFn: async ({ visibility }) => {
      if (!opts.api || !opts.answerId) {
        throw new Error(String(t("detail.visibility.toasts.incompleteContext")));
      }
      const answer = await opts.api.answer({ id: opts.answerId });
      return answer.setAacVisibility(visibility);
    },
    successKey: "detail.visibility.toasts.saveSuccess",
    errorKey: "detail.visibility.toasts.saveError",
    // La fiche relit sa réponse ; l'annuaire, son décompte et ses facettes changent de population.
    invalidateQueries: [
      ...(opts.answerId ? [COMMUN_ANSWER_PREFIX(opts.answerId)] : []),
      AAC_QUERY_KEYS.COMMUNS_PREFIX(),
      AAC_QUERY_KEYS.COUNT_PREFIX(),
      AAC_QUERY_KEYS.FACETS_PREFIX(),
    ],
    namespace: "modules/aac",
  });
}
