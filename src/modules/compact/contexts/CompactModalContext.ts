/**
 * Ouverture des modales d'action et de jalon depuis n'importe quel élément du tableau de
 * bord. `null` hors fournisseur : la section est en lecture seule (`actionEditor` inactif).
 */
import { createContext, useContext } from "react";
import type { CompactModal } from "../types";

export const CompactModalContext = createContext<((modal: CompactModal) => void) | null>(null);

export function useCompactModal() {
  return useContext(CompactModalContext);
}
