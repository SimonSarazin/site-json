/**
 * Fiche d'une action personnelle (son parent : soi). La fiche d'action de cagnotte la charge
 * par son projet parent, qu'elle n'a pas : compact l'ouvrait donc nulle part. Elle se lit et
 * s'écrit par `me.action({ id })`, et se termine dans le contexte personnel, comme dans MyTime.
 */
import type { ActionUpdateFields } from "@/modules/cagnotte/lib/actionDiffCalculator";
import { readTasks, sumCheckedMinutes, toMinutes } from "@/modules/cagnotte/lib/actionTasks";
import { getServerData } from "@/modules/cagnotte/utils/dataTransform";

export interface PersonalActionView {
  name: string;
  /** Temps déclaré ; avec des sous-tâches, la somme des cochées (le serveur l'impose). */
  minutes: number;
  done: boolean;
  /** Le temps vient des sous-tâches : il ne se saisit pas ici. */
  fromTasks: boolean;
}

export interface PersonalActionDraft {
  name: string;
  minutes: number;
}

/** Entité `Action` du SDK → ce que la fiche affiche. */
export function toPersonalAction(action: unknown): PersonalActionView {
  const data = getServerData(action);
  const tasks = readTasks(data.tasks) ?? [];
  const fromTasks = tasks.length > 0;
  return {
    name: typeof data.name === "string" ? data.name : "",
    minutes: fromTasks ? sumCheckedMinutes(tasks) : toMinutes(data.timeSpent),
    done: data.status === "done",
    fromTasks,
  };
}

/**
 * Ce qui change, seulement : un nom vide garde l'ancien (le serveur refuse une action sans
 * nom), et le temps tiré des sous-tâches ne s'écrit pas.
 */
export function personalActionUpdates(before: PersonalActionView, draft: PersonalActionDraft): ActionUpdateFields {
  const name = draft.name.trim();
  const minutes = Math.max(0, Math.round(draft.minutes));
  return {
    ...(name && name !== before.name ? { name } : {}),
    ...(!before.fromTasks && minutes !== before.minutes ? { timeSpent: minutes } : {}),
  };
}
