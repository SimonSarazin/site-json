import type { CompactFocus } from "../types";

export const NO_FOCUS: CompactFocus = { projectId: null, milestoneId: null, personId: null };

export function isEmptyFocus(focus: CompactFocus): boolean {
  return !focus.projectId && !focus.personId;
}

/** Projet choisi, ou retiré s'il l'était déjà ; changer de projet oublie le jalon. */
export function toggleProject(focus: CompactFocus, projectId: string): CompactFocus {
  return focus.projectId === projectId
    ? { ...focus, projectId: null, milestoneId: null }
    : { ...focus, projectId, milestoneId: null };
}

/** Jalon du projet courant, ou retiré s'il l'était déjà. Sans projet : inchangé. */
export function toggleMilestone(focus: CompactFocus, milestoneId: string): CompactFocus {
  if (!focus.projectId) return focus;
  return { ...focus, milestoneId: focus.milestoneId === milestoneId ? null : milestoneId };
}

/** Personne choisie, ou retirée si elle l'était déjà ; le projet est conservé. */
export function togglePerson(focus: CompactFocus, personId: string): CompactFocus {
  return { ...focus, personId: focus.personId === personId ? null : personId };
}

/** Critères envoyés à `/costum/compact/actions` : seulement ceux qui sont posés. */
export function actionsCriteria(focus: CompactFocus): { parentId?: string; milestoneId?: string; userId?: string } {
  return {
    ...(focus.projectId ? { parentId: focus.projectId } : {}),
    ...(focus.projectId && focus.milestoneId ? { milestoneId: focus.milestoneId } : {}),
    ...(focus.personId ? { userId: focus.personId } : {}),
  };
}
