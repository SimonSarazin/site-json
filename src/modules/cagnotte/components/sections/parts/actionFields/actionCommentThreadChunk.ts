import { lazy } from "vite-preload";

/**
 * Fil de commentaires de la modale d'action, en import différé : le module comment (fil, composer,
 * rendu markdown) n'est chargé qu'à l'ouverture d'une action qui affiche la section.
 */
export const ActionCommentThreadChunk = lazy(() => import("./ActionCommentThread"));
