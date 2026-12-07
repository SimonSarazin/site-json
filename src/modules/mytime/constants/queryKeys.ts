/**
 * Query keys du module MyTime — centralisées (single source of truth).
 *
 * Convention (cf. `src/lib/queryKeys.ts`, et `COMPACT_QUERY_KEYS` dont MyTime partage les
 * endpoints) : chaque clé porte `viewerId`, l'utilisateur connecté. MyTime ne lit que ses
 * données, et même le tableau de bord compact lui est propre (`me.credits`, réservé aux
 * membres) : sans cette dimension, un changement de compte dans l'onglet resservirait un
 * instant le cache du précédent.
 *
 * Préfixes d'invalidation :
 * - `ALL_PREFIX` (tout le module) : terminer une action, poser un créneau ou créer une action
 *   peut changer chacune des données ;
 * - `ACTIONS_PREFIX`, `PERIOD_PREFIX`, `SLOTS_PREFIX` : une retouche d'action (durée,
 *   sous-tâche, suppression) ne change que celles-là, pas les organisations ni les jalons.
 */
export const MYTIME_QUERY_KEYS = {
  /**
   * Tout le module.
   *
   * Consommateurs invalidants : `useCompleteMyAction`, `useSetMySlot`, `NewActionForm`
   *   (TrackScreen). Observé aussi par la barre de chargement de l'en-tête (`TopBar`).
   */
  ALL_PREFIX: () => ["mytime"] as const,

  /** Producteur : `useMyOrganizations` (organisations dont l'utilisateur est membre). */
  ORGANIZATIONS: (viewerId: string) => ["mytime", "orgs", viewerId] as const,
  /** Producteur : `useContextDashboard` (projets et communauté d'une organisation, ou d'un projet). Les ids ne se recoupent pas entre types. */
  DASHBOARD: (viewerId: string, contextId: string | null) => ["mytime", "dashboard", viewerId, contextId] as const,
  /** Producteur : `useMyActions` (actions ouvertes : toutes, ou la file « Next »). */
  ACTIONS: (viewerId: string, filter: "all" | "next") => ["mytime", "actions", viewerId, filter] as const,
  /** Producteur : `useMyPeriod` (temps déclaré entre deux bornes, en secondes). */
  PERIOD: (viewerId: string, from: number, to: number) => ["mytime", "period", viewerId, from, to] as const,
  /** Producteur : `useProjectMilestones` (jalons non clos, lus dans un contexte compact). */
  MILESTONES: (viewerId: string, contextId: string, projectId: string | null) => ["mytime", "milestones", viewerId, contextId, projectId] as const,
  /** Producteur : `useMySlots` (créneaux posés entre deux bornes, en secondes : Track, panneau d'horaire, Agenda). */
  SLOTS: (viewerId: string, from: number, to: number) => ["mytime", "slots", viewerId, from, to] as const,
  /** Producteur : `useMyProjectHours` (heures validées, par projet). */
  HOURS: (viewerId: string) => ["mytime", "hours", viewerId] as const,

  /** Consommateur invalidant : `useActionWrites` (TrackScreen). */
  ACTIONS_PREFIX: () => ["mytime", "actions"] as const,
  /** Consommateur invalidant : `useActionWrites` (TrackScreen). */
  PERIOD_PREFIX: () => ["mytime", "period"] as const,
  /** Consommateur invalidant : `useActionWrites` (TrackScreen). */
  SLOTS_PREFIX: () => ["mytime", "slots"] as const,
} as const;

export type MyTimeQueryKeyType = ReturnType<(typeof MYTIME_QUERY_KEYS)[keyof typeof MYTIME_QUERY_KEYS]>;
