/**
 * Ce qui empêche de terminer une action, vérifié avant d'appeler `compact/done`.
 *
 * Le backend ne refuse qu'une action sans temps déclaré (`noTime`) ; une sous-tâche non
 * cochée passerait, et l'action serait close avec du travail encore ouvert. On arrête les
 * deux ici, avec un message qui dit quoi faire, plutôt qu'un refus générique du serveur.
 */
import type { MyTimeAction } from "../types";

export type CompletionBlocker =
  /** Des sous-tâches ne sont pas cochées. */
  | "uncheckedTasks"
  /** Action sans sous-tâche et sans durée. */
  | "noTime"
  /** Sous-tâches toutes cochées, mais aucune ne porte de temps. */
  | "noTaskTime";

export function completionBlocker(action: Pick<MyTimeAction, "minutes" | "tasks">): CompletionBlocker | null {
  if (action.tasks.some((task) => !task.checked)) return "uncheckedTasks";
  // Même règle que le backend : avec des cochées, le temps est leur somme ; sinon celui de l'action.
  if (action.minutes <= 0) return action.tasks.length > 0 ? "noTaskTime" : "noTime";
  return null;
}
