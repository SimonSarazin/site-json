/**
 * Retouches locales de la liste des actions, appliquées dès le geste (durée, sous-tâche,
 * suppression) : l'écran change tout de suite au lieu d'attendre la relecture, puis la
 * relecture du serveur remplace ce brouillon. Copies : la liste reçue n'est jamais modifiée.
 */
import type { MyTimeAction, MyTimeTask } from "../types";

/** Temps de l'action après un changement de sous-tâches : la somme des cochées s'il y en a. */
function recount(action: MyTimeAction, tasks: MyTimeTask[]): MyTimeAction {
  const checked = tasks.filter((task) => task.checked);
  // Aucune cochée : le temps est celui de l'action elle-même, que la liste ne porte pas à
  // part ; on garde l'affiché, la relecture le corrige.
  const minutes = checked.length > 0 ? checked.reduce((sum, task) => sum + task.minutes, 0) : action.minutes;
  return { ...action, tasks, minutes };
}

/** Durée déclarée d'une action sans sous-tâche. */
export function withActionMinutes(actions: readonly MyTimeAction[], actionId: string, minutes: number): MyTimeAction[] {
  return actions.map((action) => (action.actionId === actionId ? { ...action, minutes } : action));
}

/** Durée ou coche d'une sous-tâche. */
export function withTask(
  actions: readonly MyTimeAction[],
  actionId: string,
  taskId: string,
  patch: Partial<Pick<MyTimeTask, "minutes" | "checked">>,
): MyTimeAction[] {
  return actions.map((action) =>
    action.actionId === actionId ? recount(action, action.tasks.map((task) => (task.taskId === taskId ? { ...task, ...patch } : task))) : action,
  );
}

/** Sous-tâche retirée. */
export function withoutTask(actions: readonly MyTimeAction[], actionId: string, taskId: string): MyTimeAction[] {
  return actions.map((action) => (action.actionId === actionId ? recount(action, action.tasks.filter((task) => task.taskId !== taskId)) : action));
}

/** Action retirée. */
export function withoutAction(actions: readonly MyTimeAction[], actionId: string): MyTimeAction[] {
  return actions.filter((action) => action.actionId !== actionId);
}
