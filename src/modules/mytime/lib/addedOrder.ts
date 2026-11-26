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

/** Copie triée : les plus récentes d'abord (`newest`) ou les plus anciennes (`oldest`). */
export function sortByAdded<T extends Pick<MyTimeAction, "actionId">>(actions: readonly T[], order: AddedOrder): T[] {
  const sign = order === "newest" ? -1 : 1;
  return [...actions].sort((a, b) => sign * (addedAt(a.actionId) - addedAt(b.actionId)));
}
