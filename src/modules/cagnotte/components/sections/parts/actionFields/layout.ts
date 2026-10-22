/** Mise en page partagée par les champs de la modale d'action. */
import { cn } from "@/lib/utils";

/** Saisie en ligne d'un bloc de la modale : Échap l'annule au lieu de fermer la modale. */
export const INLINE_EDIT_SELECTOR = "[data-inline-edit]";

const GRID_COLUMNS = ["", "", "sm:grid-cols-2", "sm:grid-cols-3"] as const;

/** Grille des réglages d'une section : une colonne sur mobile, jusqu'à trois au-delà. */
export function sectionGridClass(count: number): string {
  return cn("grid grid-cols-1 gap-3", GRID_COLUMNS[Math.min(Math.max(count, 1), 3)]);
}
