/**
 * Publier un commun dans l'annuaire d'autres appels : `answers.aapStep2.choose.<porteur> = selected`, `<porteur>`
 * étant le 1er parent du formulaire de l'appel. Étape en dur côté serveur, à l'écriture comme dans
 * `directoryproposal` : ici aussi, hors `fields.choose`.
 */
import { getOtherSelections, isSelectedIn, NOT_SELECTED, SELECTED, type ChooseProposalValue } from "@/modules/coform/utils/chooseProposal";

export const OTHER_DIRECTORIES_STEP = "aapStep2";

export type OtherDirectoryDecision = typeof SELECTED | typeof NOT_SELECTED;

/** La table `choose` lue par les annuaires des autres appels, ou `undefined`. */
export function readOtherDirectoriesChoose(answer: unknown): ChooseProposalValue | undefined {
  const etape = (answer as { answers?: Record<string, unknown> } | null | undefined)?.answers?.[OTHER_DIRECTORIES_STEP];
  const choose = (etape as { choose?: unknown } | null | undefined)?.choose;
  return choose && typeof choose === "object" && !Array.isArray(choose) ? (choose as ChooseProposalValue) : undefined;
}

/** Les porteurs, parmi `hostIds`, dont l'annuaire publie déjà le commun. */
export function selectedHostIds(choose: ChooseProposalValue | undefined, hostIds: readonly string[]): string[] {
  return hostIds.filter((id) => isSelectedIn(choose, id));
}

/**
 * Ce qui change entre l'état lu et l'état coché : une case cochée publie, une case décochée retire
 * (`notselected`, comme le legacy). Rien pour une case inchangée.
 */
export function selectionChanges(
  initial: ReadonlySet<string>,
  current: ReadonlySet<string>
): Record<string, OtherDirectoryDecision> {
  const changes: Record<string, OtherDirectoryDecision> = {};
  for (const id of current) if (!initial.has(id)) changes[id] = SELECTED;
  for (const id of initial) if (!current.has(id)) changes[id] = NOT_SELECTED;
  return changes;
}

/** Noms des AUTRES annuaires qui publient le commun (le contexte courant exclu). */
export function alsoListedIn(answer: unknown, currentContextId: string | null | undefined): string[] {
  return getOtherSelections(readOtherDirectoriesChoose(answer), currentContextId).map((s) => s.name);
}
