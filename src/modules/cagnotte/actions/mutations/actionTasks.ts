/**
 * Sous-tâches d'une action (ajout, coche, libellé et minutes, suppression), écrites par chemin
 * (`action.updateField`), jamais par `/co2/action/editaction`, qui ne contrôle pas l'accès.
 * Chaque opération relit l'action pour situer la sous-tâche par son `taskId` ; une coche ou des
 * minutes modifiées réalignent `timeSpent` sur la somme des sous-tâches cochées.
 *
 * Backend (`UpdatePathValuedAction`, PHP 7.4) : après `setType`, `0 == "true"` devient `true`,
 * donc des minutes nulles ne partent jamais typées (omises à l'ajout, effacées ensuite) ;
 * `checked` passe par `setType: "boolean"`, sinon `"false"` compterait comme cochée.
 */
import type { Action } from "@communecter/cocolight-api-client";
import {
  findTaskIndex,
  generateTaskId,
  readTasks,
  sumCheckedMinutes,
  toMinutes,
  type ActionTask,
} from "@/modules/cagnotte/lib/actionTasks";
import { getServerData } from "@/modules/cagnotte/utils/dataTransform";
import { ActionContextError, createActionMutation } from "./action";

export type ActionTaskOperation =
  | { kind: "add"; label: string; minutes?: number }
  | { kind: "toggle"; taskId: string; checked: boolean }
  | { kind: "edit"; taskId: string; label?: string; minutes?: number }
  | { kind: "remove"; taskId: string };

export interface ActionTaskParams {
  actionId: string;
  /** Utilisateur connecté : auteur de la sous-tâche ajoutée, ou qui la coche. */
  userId: string;
  operation: ActionTaskOperation;
}

/** Minutes d'un chemin : entier typé, ou effacement pour zéro (l'absence vaut 0 partout). */
function writeMinutes(action: Action, path: string, minutes: number) {
  return minutes > 0
    ? action.updateField(path, minutes, { setType: "int" })
    : action.updateField(path, null);
}

function withTask(tasks: readonly ActionTask[], taskId: string, patch: Partial<ActionTask>): ActionTask[] {
  return tasks.map((task) => (task.taskId === taskId ? { ...task, ...patch } : task));
}

async function applyTaskOperation(action: Action, userId: string, operation: ActionTaskOperation) {
  const data = getServerData(action);
  const tasks = readTasks(data.tasks);
  if (tasks === null) throw new ActionContextError("ActionFields.subtasks.unsupported");

  if (operation.kind === "add") {
    const minutes = toMinutes(operation.minutes);
    await action.updateField(
      "tasks",
      {
        taskId: generateTaskId(),
        task: operation.label.trim(),
        createdAt: new Date().toISOString(),
        userId,
        checked: false,
        ...(minutes > 0 ? { timeSpent: minutes } : {}),
      },
      {
        arrayForm: true,
        setType: [
          { path: "checked", type: "boolean" },
          { path: "createdAt", type: "isoDate" },
          ...(minutes > 0 ? [{ path: "timeSpent", type: "int" as const }] : []),
        ],
      },
    );
    // Non cochée : le temps de l'action ne bouge pas.
    return;
  }

  const index = findTaskIndex(data.tasks, operation.taskId);
  // Supprimée entre-temps : la relecture qui suit retire la ligne.
  if (index < 0) return;
  const path = `tasks.${index}`;
  const storedMinutes = toMinutes(data.timeSpent);

  if (operation.kind === "toggle") {
    await action.updateField(`${path}.checked`, operation.checked, { setType: "boolean" });
    await action.updateField(`${path}.checkedAt`, operation.checked ? new Date() : null);
    await action.updateField(`${path}.checkedUserId`, operation.checked ? userId : null);
    const total = sumCheckedMinutes(withTask(tasks, operation.taskId, { checked: operation.checked }));
    if (total !== storedMinutes) await writeMinutes(action, "timeSpent", total);
    return;
  }

  if (operation.kind === "edit") {
    const label = operation.label?.trim();
    if (label) await action.updateField(`${path}.task`, label);
    if (operation.minutes === undefined) return;
    const minutes = toMinutes(operation.minutes);
    await writeMinutes(action, `${path}.timeSpent`, minutes);
    const total = sumCheckedMinutes(withTask(tasks, operation.taskId, { timeSpent: minutes }));
    if (total !== storedMinutes) await writeMinutes(action, "timeSpent", total);
    return;
  }

  await action.updateField(path, null, { pull: "tasks" });
  // Seule une sous-tâche cochée comptait : en retirer une autre garde un temps saisi à la main.
  const before = sumCheckedMinutes(tasks);
  const after = sumCheckedMinutes(tasks.filter((task) => task.taskId !== operation.taskId));
  if (after !== before) await writeMinutes(action, "timeSpent", after);
}

/** Hook : une opération sur les sous-tâches d'une action ; pas de toast de succès. */
export const useActionTasks = createActionMutation<ActionTaskParams>({
  action: async (ctx, params) => {
    if (!ctx.project) {
      throw new ActionContextError("milestone.errors.projectMissing");
    }
    const action = await ctx.project.action({ id: params.actionId });
    await applyTaskOperation(action, params.userId, params.operation);
  },
  i18n: {
    successKey: "ActionFields.subtasks.toasts.saved",
    errorKey: "ActionFields.subtasks.toasts.failed",
  },
  silentSuccess: true,
});
