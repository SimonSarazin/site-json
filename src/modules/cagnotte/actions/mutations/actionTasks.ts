/**
 * Sous-tâches d'une action (ajout, coche, libellé et minutes, suppression), écrites par chemin
 * (`action.updateField`), jamais par `/co2/action/editaction`, qui ne contrôle pas l'accès.
 * Chaque opération relit l'action pour situer la sous-tâche par son `taskId` ; la première
 * sous-tâche, une coche ou des minutes modifiées réalignent `timeSpent` sur la somme des
 * sous-tâches cochées.
 *
 * Backend (`UpdatePathValuedAction`, PHP 7.4) : après `setType`, `0 == "true"` devient `true`,
 * donc des minutes nulles ne partent jamais typées (omises à l'ajout, effacées ensuite par
 * `clearField`, la valeur vide : le SDK refuse `null`) ;
 * `checked` passe par `setType: "boolean"`, sinon `"false"` compterait comme cochée.
 */
import type { Action } from "@communecter/cocolight-api-client";
import {
  findTaskIndex,
  generateTaskId,
  pushTask,
  readTasks,
  sumCheckedMinutes,
  toMinutes,
  withTask,
  writeMinutes,
  type ActionTaskOperation,
} from "@/modules/cagnotte/lib/actionTasks";
import { clearField } from "@/modules/cagnotte/lib/clearField";
import { getServerData } from "@/modules/cagnotte/utils/dataTransform";
import { ActionContextError, createActionMutation } from "./action";

export type { ActionTaskOperation };

export interface ActionTaskParams {
  actionId: string;
  /** Utilisateur connecté : auteur de la sous-tâche ajoutée, ou qui la coche. */
  userId: string;
  operation: ActionTaskOperation;
}

async function applyTaskOperation(action: Action, userId: string, operation: ActionTaskOperation) {
  const data = getServerData(action);
  const tasks = readTasks(data.tasks);
  if (tasks === null) throw new ActionContextError("ActionFields.subtasks.unsupported");

  if (operation.kind === "add") {
    await pushTask(
      action,
      { taskId: generateTaskId(), task: operation.label, checked: false, timeSpent: toMinutes(operation.minutes) },
      userId,
    );
    // Première sous-tâche : le temps de l'action devient la somme des cochées, soit 0 (elle ne l'est
    // pas), comme à la création. Sinon la modale l'affiche à 0 en lecture seule pendant que le serveur
    // garde le temps saisi à la main, compté par compact/done, les heures et « À tester » — jusqu'à la
    // première coche, qui le réaligne de toute façon. Pas converti en sous-tâche cochée : le temps de
    // l'action se partage entre ses contributeurs, celui d'une sous-tâche irait à qui l'ajoute.
    // Les suivantes, non cochées, ne changent pas la somme.
    if (tasks.length === 0 && toMinutes(data.timeSpent) > 0) await writeMinutes(action, "timeSpent", 0);
    return;
  }

  const index = findTaskIndex(data.tasks, operation.taskId);
  // Supprimée entre-temps : la relecture qui suit retire la ligne.
  if (index < 0) return;
  const path = `tasks.${index}`;
  const storedMinutes = toMinutes(data.timeSpent);

  if (operation.kind === "toggle") {
    // Déjà dans cet état : rien n'est réécrit (la première coche garde son auteur et sa date).
    if (tasks.find((task) => task.taskId === operation.taskId)?.checked === operation.checked) return;
    // `checked` vrai en dernier, faux en premier : un échec ne laisse jamais une coche sans date.
    if (operation.checked) {
      await action.updateField(`${path}.checkedAt`, new Date());
      await action.updateField(`${path}.checkedUserId`, userId);
      await action.updateField(`${path}.checked`, true, { setType: "boolean" });
    } else {
      await action.updateField(`${path}.checked`, false, { setType: "boolean" });
      await clearField(action, `${path}.checkedAt`);
      await clearField(action, `${path}.checkedUserId`);
    }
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
