/**
 * Query keys du module MyTime (convention en 6 règles : en-tête de `src/lib/queryKeys.ts`).
 *
 * Toutes portent `userId` : MyTime ne lit que les données de l'utilisateur connecté, et même
 * le tableau de bord compact lui est propre (`me.credits`, réservé aux membres). Sans cette
 * dimension, un changement de compte dans la session resservirait le cache du précédent.
 */
import { COMPACT_QUERY_KEYS } from "@/modules/compact/hooks/useCompactDashboard";

export const MYTIME_QUERY_KEYS = {
  // Organisations dont l'utilisateur est membre.
  // Producteur : useMyOrganizations
  ORGANIZATIONS: (userId: string) => ["mytime", "orgs", userId] as const,

  // Tableau de bord compact d'une organisation (ses projets, sa communauté).
  // Producteur : useOrgDashboard
  DASHBOARD: (userId: string, orgId: string | null) => ["mytime", "dashboard", userId, orgId] as const,

  // Actions ouvertes de l'utilisateur, toutes (`all`) ou sa file « Next » (`next`).
  // Producteur : useMyActions
  ACTIONS: (userId: string, filter: "all" | "next") => ["mytime", "actions", userId, filter] as const,

  // Temps déclaré entre deux bornes (secondes) : le jour, 7 ou 30 jours.
  // Producteur : useMyPeriod
  PERIOD: (userId: string, from: number, to: number) => ["mytime", "period", userId, from, to] as const,

  // Jalons non clos d'un projet, lus dans un contexte compact (organisation ou projet).
  // Producteur : useProjectMilestones
  MILESTONES: (userId: string, contextId: string, projectId: string | null) => ["mytime", "milestones", userId, contextId, projectId] as const,

  // Créneaux posés par l'utilisateur entre deux bornes (secondes) : horaire des tâches,
  // points du calendrier et journée du panneau d'horaire.
  // Producteur : useMySlots
  SLOTS: (userId: string, from: number, to: number) => ["mytime", "slots", userId, from, to] as const,

  // Heures validées de l'utilisateur, par projet.
  // Producteur : useMyProjectHours
  HOURS: (userId: string) => ["mytime", "hours", userId] as const,

  // Préfixes par famille : une retouche d'action (durée, sous-tâche, suppression) ne change
  // que les actions, le temps déclaré et les créneaux, pas les organisations ni les jalons.
  // Consommateur invalidant : useActionWrites (TrackScreen).
  ACTIONS_PREFIX: () => ["mytime", "actions"] as const,
  PERIOD_PREFIX: () => ["mytime", "period"] as const,
  SLOTS_PREFIX: () => ["mytime", "slots"] as const,

  // Toutes les données MyTime : terminer une action ou poser un créneau peut changer chacune d'elles.
  // Consommateurs invalidants : useCompleteMyAction, useSetMySlot, NewActionForm (TrackScreen).
  // Observé aussi par la barre de chargement de l'en-tête (MyTimeApp `TopBar`).
  PREFIX: () => ["mytime"] as const,
} as const;

export type MyTimeQueryKeyType = ReturnType<(typeof MYTIME_QUERY_KEYS)[keyof typeof MYTIME_QUERY_KEYS]>;

/**
 * Préfixe des données de compact, qui partage ses endpoints avec MyTime : terminer une action
 * ici doit rafraîchir le tableau de bord compact ouvert dans un autre onglet. compact n'exporte
 * pas encore de `*_PREFIX()` ; on le dérive de sa clé plutôt que de réécrire `"compact"` en dur.
 */
export const COMPACT_PREFIX = () => COMPACT_QUERY_KEYS.DASHBOARD(null).slice(0, 1);
