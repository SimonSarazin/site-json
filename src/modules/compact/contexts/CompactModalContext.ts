/**
 * Ouverture des modales d'action et de jalon depuis n'importe quel élément du tableau de
 * bord. `null` hors fournisseur : la section est en lecture seule (`actionEditor` inactif).
 */
import { createContext, useContext } from "react";
import { progressModal } from "../lib/compactActions";
import type { CompactModal } from "../types";

export const CompactModalContext = createContext<((modal: CompactModal) => void) | null>(null);

export function useCompactModal() {
  return useContext(CompactModalContext);
}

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
