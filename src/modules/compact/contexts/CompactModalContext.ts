/**
 * Ouverture des modales d'action et de jalon depuis n'importe quel élément du tableau de
 * bord. `null` hors fournisseur : la section est en lecture seule (`actionEditor` inactif).
 */
import { createContext, useContext } from "react";
<<<<<<< HEAD
import type { CompactModal, CompactSlot } from "../types";
=======
import { progressModal } from "../lib/compactActions";
import type { CompactModal } from "../types";
>>>>>>> origin/compact-dev

export const CompactModalContext = createContext<((modal: CompactModal) => void) | null>(null);

/** Modale ouverte : une fenêtre qui en a ouvert une à côté d'elle suit celle-ci. */
export const CompactCurrentModalContext = createContext<CompactModal | null>(null);

export function useCompactModal() {
  return useContext(CompactModalContext);
}

<<<<<<< HEAD
export function useCurrentCompactModal() {
  return useContext(CompactCurrentModalContext);
}

/**
 * Clic sur un créneau d'un calendrier : son action s'ouvre en édition, à droite du
 * calendrier (la modale dit elle-même si elle est en lecture seule). `undefined` sans
 * éditeur d'action.
 */
export function useOpenSlotAction(dock: "day" | "calendar", beforeOpen?: () => void) {
  const openModal = useCompactModal();
  if (!openModal) return undefined;
  return (slot: Pick<CompactSlot, "actionId" | "projectId">) => {
    if (!slot.projectId) return;
    beforeOpen?.();
    openModal({ kind: "editAction", projectId: slot.projectId, actionId: slot.actionId, dock });
  };
}

/**
 * Modale d'action ouverte à droite de ce calendrier (`docked`) : il se décale ; en édition,
 * `actionId` est l'action ouverte, qu'il surligne.
 */
export function useCalendarDock(dock: "day" | "calendar") {
  const current = useCurrentCompactModal();
  const docked = (current?.kind === "editAction" || current?.kind === "createAction") && current.dock === dock;
  return { docked, actionId: docked && current.kind === "editAction" ? current.actionId : null };
}
=======
/** Action à ouvrir dans sa vue « Avancement » : seule une action de projet s'ouvre. */
export interface ProgressTarget {
  projectId: string;
  parentType: string;
  actionId: string;
}

/** Ouvre la vue « Avancement » d'une action ; `null` en lecture seule. */
export function useOpenProgress(): ((target: ProgressTarget) => void) | null {
  const openModal = useCompactModal();
  if (!openModal) return null;
  return (target) => {
    const next = progressModal(target);
    if (next) openModal(next);
  };
}
>>>>>>> origin/compact-dev
