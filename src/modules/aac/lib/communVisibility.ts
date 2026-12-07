/**
 * Visibilité d'un commun : privé quand `preferences.private` est posé (route `AAC_COMMUN_VISIBILITY`).
 * Le backend filtre l'annuaire et refuse la lecture aux non-ayants droit ; le front ne fait qu'afficher.
 */

/** Raison du refus de `findanswered` pour un commun privé. */
export const PRIVATE_COMMUN_REASON = "private_commun";

const rec = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/** `preferences.private` vrai, booléen ou chaîne. */
export function isPrivateCommun(answer: unknown): boolean {
  const flag = rec(rec(answer).preferences).private;
  return flag === true || flag === "true";
}

/**
 * La lecture du commun a été refusée parce qu'il est privé (HTTP 403, raison `private_commun`).
 * La raison est dans `details` (`ApiClientError`) ou `responseData` (`ApiResponseError`).
 */
export function isCommunAccessDenied(error: unknown): boolean {
  if (!(error instanceof Error) || !("status" in error) || error.status !== 403) return false;
  const { details, responseData } = error as { details?: unknown; responseData?: unknown };
  return (rec(details).reason ?? rec(responseData).reason) === PRIVATE_COMMUN_REASON;
}
