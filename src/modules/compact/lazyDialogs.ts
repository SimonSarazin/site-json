import { lazy } from "vite-preload";

/**
 * Fenêtres des pastilles d'en-tête (`DashboardHeader`), code-splittées : rien ne s'en télécharge
 * tant qu'on n'en ouvre pas une — le calendrier et « Ma journée » tirent la grille horaire, le
 * glisser-déposer et les éditeurs d'action.
 *
 * Déclarées ici, chargé par `SectionRenderer` (chunk d'entrée), et non dans `DashboardHeader` :
 * un `import()` écrit dans le chunk de la section lui fait perdre sa façade de manifest, donc ses
 * modulepreload SSR (cf. `src/modules/aac/variants/lazyVariants.ts`). Règle tenue par le préflight
 * `lazy-entry-facades`. Chaque entrée est un `lazy(() => import("chemin/statique"))` direct.
 */
export const COMPACT_HEADER_DIALOGS = {
  calendar: lazy(() => import("./components/CalendarDialog")),
  credits: lazy(() => import("./components/CreditsDialog")),
  payables: lazy(() => import("./components/PayablesDialog")),
  promises: lazy(() => import("./components/PromisesDialog")),
  today: lazy(() => import("./components/TodayDialog")),
  toTest: lazy(() => import("./components/ToTestDialog")),
};
