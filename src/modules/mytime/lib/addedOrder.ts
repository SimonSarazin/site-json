/**
 * Tri des actions par date d'ajout. `getMyInProgressActions` ne renvoie pas la date de
 * création, mais l'identifiant d'une action est un ObjectId MongoDB : ses 8 premiers
 * caractères hexadécimaux sont l'instant de sa création, en secondes. Pas d'appel de plus.
 */
import type { MyTimeAction } from "../types";

export type AddedOrder = "newest" | "oldest";

const OBJECT_ID = /^[0-9a-f]{24}$/i;

/** Instant de création (secondes) lu dans l'ObjectId ; 0 pour un identifiant d'une autre forme. */
export function addedAt(actionId: string): number {
  return OBJECT_ID.test(actionId) ? parseInt(actionId.slice(0, 8), 16) : 0;
}

/**
 * Copie triée : les plus récentes d'abord (`newest`) ou les plus anciennes (`oldest`).
 *
 * À la même seconde (actions créées d'un coup), l'identifiant entier départage : sans ça,
 * l'égalité retombait sur l'ordre du backend (dernière modification d'abord) et l'action
 * qu'on venait de modifier changeait de place. Un ObjectId se compare comme une chaîne :
 * hexadécimal de longueur fixe, compteur croissant après l'instant.
 */
export function sortByAdded<T extends Pick<MyTimeAction, "actionId">>(actions: readonly T[], order: AddedOrder): T[] {
  const sign = order === "newest" ? -1 : 1;
  return [...actions].sort((a, b) => {
    const byTime = addedAt(a.actionId) - addedAt(b.actionId);
    if (byTime !== 0) return sign * byTime;
    const byId = a.actionId < b.actionId ? -1 : a.actionId > b.actionId ? 1 : 0;
    return sign * byId;
  });
}
