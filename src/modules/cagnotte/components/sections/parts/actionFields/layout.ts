/** Mise en page et saisie en ligne partagées par les modales d'action. */
import { cn } from "@/lib/utils";

/**
 * Zones qui gardent Échap pour elles au lieu de fermer la modale : saisie en ligne d'un bloc,
 * éditeur et mentions du fil de commentaires.
 */
const KEEP_ESCAPE_SELECTOR = "[data-inline-edit], [data-comment-escape]";

/** `onEscapeKeyDown` des modales : Échap dans une zone qui le garde ne ferme pas la modale. */
export function preventCloseOnInlineEscape(event: KeyboardEvent): void {
  if (event.target instanceof Element && event.target.closest(KEEP_ESCAPE_SELECTOR)) event.preventDefault();
}

/** Marque la zone du fil de commentaires : un collage d'image y va au message, pas aux captures. */
export const COMMENTS_ZONE_ATTRIBUTE = "data-action-comments";

const GRID_COLUMNS = ["", "", "sm:grid-cols-2", "sm:grid-cols-3"] as const;

/** Grille des réglages d'une section : une colonne sur mobile, jusqu'à trois au-delà. */
export function sectionGridClass(count: number): string {
  return cn("grid grid-cols-1 gap-3", GRID_COLUMNS[Math.min(Math.max(count, 1), 3)]);
}
