/**
 * Mutation : publier un commun dans l'annuaire d'autres appels, ou l'en retirer (`Answer.setAacSelection`,
 * route `AAC_COMMUN_SELECTION`). Le serveur exige d'être admin de chaque porteur concerné, tout ou rien.
 */
import type { Api } from "@communecter/cocolight-api-client";
import { useQueryClient } from "@tanstack/react-query";
import { useMutationWithToast } from "@/hooks/useMutationWithToast";
import { useT } from "@/hooks/useT";
import { COFORM_QUERY_KEYS } from "@/modules/coform/constants/queryKeys";
import { AAC_QUERY_KEYS } from "../constants/queryKeys";
import type { OtherDirectoryDecision } from "../lib/otherDirectories";
import { COMMUN_ANSWER_PREFIX } from "../prefetch/prefetchCommun";

export function useSaveOtherDirectories(opts: {
  api: Api | null;
  answerId: string | null;
  /** Formulaire de l'appel courant : la clé de la réponse côté coform l'exige. */
  formId?: string | null;
}) {
  const t = useT("modules/aac");
  const queryClient = useQueryClient();

  return useMutationWithToast<string | null, { selection: Record<string, OtherDirectoryDecision> }>({
    mutationFn: async ({ selection }) => {
      if (!opts.api || !opts.answerId) {
        throw new Error(String(t("detail.otherDirectories.toasts.incompleteContext")));
      }
      const answer = await opts.api.answer({ id: opts.answerId });
      await answer.setAacSelection(selection);
      // Rend le formulaire de dépôt, pour invalider sa lecture coform.
      const formDeDepot = (answer.serverData as { form?: unknown }).form;
      return typeof formDeDepot === "string" && formDeDepot ? formDeDepot : null;
    },
    successKey: "detail.otherDirectories.toasts.saveSuccess",
    errorKey: "detail.otherDirectories.toasts.saveError",
    // La fiche relit sa réponse ; l'annuaire courant suit `updated`, que le serveur réécrit.
    invalidateQueries: [
      ...(opts.answerId ? [COMMUN_ANSWER_PREFIX(opts.answerId)] : []),
      AAC_QUERY_KEYS.COMMUNS_PREFIX(),
      AAC_QUERY_KEYS.COUNT_PREFIX(),
      AAC_QUERY_KEYS.FACETS_PREFIX(),
    ],
    onSuccessCallback: (formDeDepot) => {
      const answerId = opts.answerId;
      if (!answerId) return;
      const formulaires = [opts.formId, formDeDepot].filter(
        (id, i, tous): id is string => typeof id === "string" && id !== "" && tous.indexOf(id) === i
      );
      for (const formId of formulaires) {
        void queryClient.invalidateQueries({ queryKey: COFORM_QUERY_KEYS.FORM_ANSWER_PREFIX(formId, answerId) });
      }
    },
    namespace: "modules/aac",
  });
}
