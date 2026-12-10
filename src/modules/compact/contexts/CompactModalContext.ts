/**
 * Ouverture des modales d'action et de jalon depuis n'importe quel élément du tableau de
 * bord. `null` hors fournisseur : la section est en lecture seule (`actionEditor` inactif).
 */
import { createContext, useContext } from "react";
import { opensInEditor, progressModal } from "../lib/compactActions";
import type { CompactModal, CompactSlot } from "../types";

/** Ouvre une modale, ou ferme celle qui est ouverte (`null`). */
export const CompactModalContext = createContext<((modal: CompactModal | null) => void) | null>(null);

/** Modale ouverte : une fenêtre qui en a ouvert une à côté d'elle suit celle-ci. */
export const CompactCurrentModalContext = createContext<CompactModal | null>(null);

export function useCompactModal() {
  return useContext(CompactModalContext);
}

export function useCurrentCompactModal() {
  return useContext(CompactCurrentModalContext);
}

/** Où poser la modale d'action : à droite de la fenêtre qui l'ouvre (cf. lib/dockedDialogs). */
type Dock = "list" | "day" | "calendar" | "finance";

/** Action à ouvrir dans sa fiche : une action de projet ou personnelle (cf. `progressModal`). */
export interface ProgressTarget {
  projectId: string;
  parentType: string;
  actionId: string;
}

/**
 * Ouvre la vue « Avancement » d'une action, à droite de la fenêtre `dock` s'il est donné ;
 * `null` en lecture seule.
 */
export function useOpenProgress(dock?: Dock): ((target: ProgressTarget) => void) | null {
  const openModal = useCompactModal();
  if (!openModal) return null;
  return (target) => {
    const next = progressModal(target);
    if (next) openModal(dock && (next.kind === "editAction" || next.kind === "personalAction") ? { ...next, dock } : next);
  };
}

/**
 * Clic sur un créneau d'un calendrier : la fiche de son action (vue « Avancement », ou fiche
 * personnelle) s'ouvre à droite du calendrier (la modale dit elle-même si elle est en lecture
 * seule). `undefined` sans éditeur d'action.
 */
export function useOpenSlotAction(dock: "day" | "calendar", beforeOpen?: () => void) {
  const openProgress = useOpenProgress(dock);
  if (!openProgress) return undefined;
  return (slot: Pick<CompactSlot, "actionId" | "projectId" | "parentType">) => {
    if (!opensInEditor(slot)) return;
    beforeOpen?.();
    openProgress({ projectId: slot.projectId, parentType: slot.parentType, actionId: slot.actionId });
  };
}

/**
 * Modale d'action ouverte à droite de ce calendrier (`docked`) : il se décale ; en édition,
 * `actionId` est l'action ouverte, qu'il surligne.
 */
export function useCalendarDock(dock: "day" | "calendar") {
  const current = useCurrentCompactModal();
  const docked = (current?.kind === "editAction" || current?.kind === "createAction" || current?.kind === "personalAction") && current.dock === dock;
  return { docked, actionId: docked && current.kind !== "createAction" ? current.actionId : null };
}

/**
 * Ferme la fiche ouverte à droite d'un calendrier quand un geste de la grille réécrit son action
 * (créneau déplacé, étiré, déposé ou retiré) : son formulaire partait des dates et du temps
 * d'avant le geste, et les aurait réécrits à l'enregistrement. Rouverte, elle relit l'action.
 */
export function useCloseEditorOf(dock: "day" | "calendar") {
  const setModal = useCompactModal();
  const { actionId } = useCalendarDock(dock);
  return (target: string) => {
    if (setModal && actionId && actionId === target) setModal(null);
  };
}
