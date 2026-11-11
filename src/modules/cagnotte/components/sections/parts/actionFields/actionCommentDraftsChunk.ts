import { lazy } from "vite-preload";

/**
 * Commentaires à publier de la modale de création, en import différé comme le fil
 * (`actionCommentThreadChunk`) : le module comment n'est chargé qu'à l'ouverture.
 */
export const ActionCommentDraftsChunk = lazy(() => import("./ActionCommentDrafts"));
