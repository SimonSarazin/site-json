/**
 * Captures d'une action (`action.addCaptures` / `deleteCapture`, endpoints costum `add_image_media` /
 * `delete_media`), sur l'entité déjà chargée par la modale ; seules les captures sont relues.
 */
import type { Action, ActionCaptureInput } from "@communecter/cocolight-api-client";
import { useMutationWithToast } from "@/hooks/useMutationWithToast";
import { CAGNOTTE_QUERY_KEYS } from "@/modules/cagnotte/constants/queryKeys";

/** Envoie une capture ; le succès s'annonce dans la section, une erreur par toast. */
export function useAddActionCapture(action: Action) {
  return useMutationWithToast<void, ActionCaptureInput>({
    mutationFn: (image) => action.addCaptures([image]),
    namespace: "modules/cagnotte",
    successKey: "ActionFields.captures.toasts.added",
    errorKey: "ActionFields.captures.toasts.addFailed",
    silentSuccess: true,
    invalidateQueries: [CAGNOTTE_QUERY_KEYS.ACTION_CAPTURES(action.id ?? null)],
  });
}

export function useDeleteActionCapture(action: Action) {
  return useMutationWithToast<void, string>({
    mutationFn: (docId) => action.deleteCapture(docId),
    namespace: "modules/cagnotte",
    successKey: "ActionFields.captures.toasts.removed",
    errorKey: "ActionFields.captures.toasts.removeFailed",
    invalidateQueries: [CAGNOTTE_QUERY_KEYS.ACTION_CAPTURES(action.id ?? null)],
  });
}
