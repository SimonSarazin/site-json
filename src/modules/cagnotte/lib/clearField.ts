import type { Action } from "@communecter/cocolight-api-client";

/**
 * Efface un champ par chemin (`$unset`) avec une valeur vide. Le SDK documente
 * `updateField(path, null)`, mais retire les `null` avant de valider la requête : `value` manque
 * et l'appel est refusé (« UPDATE_PATH_VALUE - Request validation failed »). Le backend
 * (`Element::updatePathValue`) efface aussi le champ sur une valeur vide.
 */
export function clearField(action: Pick<Action, "updateField">, path: string): Promise<unknown> {
  return action.updateField(path, "");
}
