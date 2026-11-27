import type { QueryClient } from "@tanstack/react-query";
import { CAGNOTTE_QUERY_KEYS } from "@/modules/cagnotte/constants/queryKeys";
import { COMPACT_QUERY_KEYS } from "../constants/queryKeys";

/**
 * Relecture après une écriture compact sur une action (créneau posé, déplacé, déclaré ou retiré ;
 * clôture). Tout le module : dates, temps et coches se lisent dans le tableau de bord, les listes,
 * les heures et l'en-tête. Et l'entité `Action` du SDK que lit l'éditeur accosté
 * (`useActionEntity`), hors du préfixe compact : sans elle, une sous-tâche cochée par
 * `declare` ou une action terminée resteraient affichées comme avant jusqu'à son staleTime.
 */
export function invalidateActionWrite(queryClient: QueryClient, actionId: string) {
  void queryClient.invalidateQueries({ queryKey: COMPACT_QUERY_KEYS.ALL_PREFIX() });
  void queryClient.invalidateQueries({ queryKey: CAGNOTTE_QUERY_KEYS.ACTION_ENTITY_PREFIX(actionId) });
}
