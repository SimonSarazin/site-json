/**
 * Texte du scrum du jour, généré depuis le temps déclaré (comme la maquette) :
 * une liste numérotée des actions, leurs sous-tâches en retrait.
 */
import type { PeriodAction } from "./period";
import { minutesPerProject, splitByDay } from "./period";
import { dayKey, formatDuration } from "./format";

/**
 * Puce d'une sous-tâche, toujours sur sa propre ligne sous sa tâche. Retrait de
 * 4 espaces : collé dans une messagerie Markdown, un retrait plus court est lu
 * comme la suite de la ligne de la tâche et la sous-tâche s'y accole.
 */
const SUB = "    - ";
/** Un libellé sur une seule ligne, pour ne jamais casser la liste. */
const oneLine = (s: string) => s.replace(/\s*\n\s*/g, " ").trim();

const withTime = (label: string, minutes: number) => (minutes > 0 ? `${label} — ${formatDuration(minutes)}` : label);
const withParent = (name: string, parent: string) => (parent ? `${name} (${parent})` : name);

/**
 * « Fait » du jour `day` (YYYY-MM-DD) : chaque action travaillée ce jour-là
 * (« 1. Action (Projet) — 30m », ✓ si close), puis les sous-tâches cochées ce
 * jour-là. Ordre : projets du plus chargé au moins chargé, puis actions par durée.
 */
export function doneText(actions: readonly PeriodAction[], day: string): string {
  const items = actions.flatMap((a) => {
    const entry = splitByDay(a).find((e) => e.key === day);
    if (!entry) return [];
    const subtasks = a.subtasks.filter((t) => t.checkedAt !== null && dayKey(new Date(t.checkedAt * 1000)) === day);
    return [{ ...entry, subtasks }];
  });
  const order = minutesPerProject(items).map((p) => p.projectId);
  items.sort((a, b) => order.indexOf(a.projectId) - order.indexOf(b.projectId) || b.minutes - a.minutes);
  return items
    .map((it, i) =>
      [
        `${i + 1}. ${withTime(withParent(oneLine(it.name), it.projectName) + (it.done ? " ✓" : ""), it.minutes)}`,
        ...it.subtasks.map((t) => SUB + withTime(oneLine(t.label), t.minutes)),
      ].join("\n"),
    )
    .join("\n");
}

/** « Demain » : la file « Next » numérotée, avec ses sous-tâches encore à cocher. */
export function nextText(actions: readonly { name: string; parentName: string; tasks?: readonly { name: string; checked: boolean }[] }[]): string {
  return actions
    .map((a, i) => [`${i + 1}. ${withParent(oneLine(a.name), a.parentName)}`, ...(a.tasks ?? []).filter((t) => !t.checked).map((t) => SUB + oneLine(t.name))].join("\n"))
    .join("\n");
}

export interface ScrumLabels {
  title: string;
  done: string;
  next: string;
  blockers: string;
}

/** Le scrum à copier, sections vides remplacées par « — ». */
export function scrumMessage(labels: ScrumLabels, parts: { done: string; next: string; blockers: string }): string {
  const or = (s: string) => s.trim() || "—";
  return `📅 ${labels.title}\n\n✅ ${labels.done}\n${or(parts.done)}\n\n➡️ ${labels.next}\n${or(parts.next)}\n\n🚧 ${labels.blockers}\n${or(parts.blockers)}`;
}
