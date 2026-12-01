import type { CompactFocus } from "../types";

/**
 * Query keys du module compact — centralisées (single source of truth).
 *
 * Convention (cf. `src/lib/queryKeys.ts`) : chaque clé porte `viewerId`,
 * l'utilisateur connecté. Le cache survit à une déconnexion dans l'onglet :
 * sans cette dimension, le compte suivant verrait un instant le tableau de
 * bord, les journées ou les feuilles de virement du précédent. Les vues d'une
 * autre personne (« Ma journée » d'un membre) ajoutent `personId`, la personne
 * consultée.
 *
 * Un préfixe d'invalidation : `ALL_PREFIX` (tout le module), après chaque
 * écriture — dates, temps et coches d'une action se lisent aussi bien dans le
 * tableau de bord et les listes que dans les pastilles et « Ma journée ».
 *
 * Consommateurs invalidants : aucune clé n'est invalidée seule ; chaque
 * écriture passe par ce préfixe, dont la JSDoc liste les appelants.
 */
export const COMPACT_QUERY_KEYS = {
  /**
   * Tout le module.
   *
   * Consommateurs invalidants : `usePledge`, `usePayFinancer`, `useValidateMyPayment`,
   *   `usePayMilestone` (sauf `PAYOUT`), `MilestoneBatchDialog`, et `invalidateActionWrite`
   *   (`useCompleteAction`, `useMoveSlot`, `useRemoveSlot`), qui relit aussi l'éditeur accosté ;
   *   l'éditeur de jalon (`extraInvalidate`) et l'éditeur d'action, une fois à sa fermeture
   *   (`closeInvalidate`), ouverts par `CompactActionDialogs`.
   */
  ALL_PREFIX: () => ["compact"] as const,

  /** Producteur : `useCompactDashboard`. */
  DASHBOARD: (viewerId: string, contextId: string | null) => ["compact", "dashboard", viewerId, contextId] as const,
  /** Producteur : `useCompactActions` (pile de filtres). */
  ACTIONS: (viewerId: string, contextId: string | null, focus: CompactFocus) => ["compact", "actions", viewerId, contextId, focus] as const,
  /** Producteur : `useCompactMilestones`. */
  MILESTONES: (viewerId: string, contextId: string | null, projectId: string | null) =>
    ["compact", "milestones", viewerId, contextId, projectId] as const,
  /** Producteur : `useProjectFinance`. */
  FINANCE: (viewerId: string, projectId: string | null) => ["compact", "finance", viewerId, projectId] as const,
  /** Producteur : `useCompactHours`. */
  HOURS: (viewerId: string, focus: CompactFocus) => ["compact", "hours", viewerId, focus] as const,
  /** Producteur : `useCompactNews`. */
  NEWS: (viewerId: string, contextId: string | null) => ["compact", "news", viewerId, contextId] as const,

  // Pastilles d'en-tête et « Ma journée » (segment `header`).
  /** Producteur : `useCompactHeader` (pastille « Promesses »). */
  PROMISES: (viewerId: string, scopeProjectId: string | null) => ["compact", "header", "promises", viewerId, scopeProjectId] as const,
  /** Producteur : `useCompactHeader` (pastille « À payer »). */
  PAYABLES: (viewerId: string, scopeProjectId: string | null) => ["compact", "header", "payables", viewerId, scopeProjectId] as const,
  /** Producteur : `useCompactHeader` (pastille « À tester »). */
  TO_TEST: (viewerId: string, scopeProjectId: string | null) => ["compact", "header", "totest", viewerId, scopeProjectId] as const,
  /** Producteur : `useCompactHeader` (temps du jour). */
  TODAY: (viewerId: string) => ["compact", "header", "today", viewerId] as const,
  /** Producteur : `useCompactHeader` (rendez-vous). */
  RENDEZ_VOUS: (viewerId: string) => ["compact", "header", "rendezvous", viewerId] as const,
  /** Producteur : `useMyPayments`. */
  MY_PAYMENTS: (viewerId: string) => ["compact", "header", "mypayments", viewerId] as const,
  /** Producteur : `useDay` (journée de `personId`). */
  DAY: (viewerId: string, personId: string, from: number) => ["compact", "header", "day", viewerId, personId, from] as const,
  /** Producteur : `useDaySlots` (créneaux de `personId`). */
  SLOTS: (viewerId: string, personId: string, from: number) => ["compact", "header", "slots", viewerId, personId, from] as const,
  /** Producteur : `useTeamSlots` (calendrier de l'équipe). */
  TEAM_SLOTS: (viewerId: string, from: number, to: number, projectIds: readonly string[]) =>
    ["compact", "header", "teamslots", viewerId, from, to, projectIds] as const,
  /**
   * Producteurs : `useDayQueues` (`tracking`, `next` de `personId`) et
   * `useMyOpenActions` (`all`, celles du connecté).
   */
  QUEUE: (viewerId: string, personId: string, filter: "tracking" | "next" | "all") =>
    ["compact", "header", "queue", viewerId, personId, filter] as const,

  /**
   * Feuille de virement d'un jalon. Producteur : `useMilestonePayout`.
   * Écartée par `usePayMilestone` de son
   * invalidation : les IBAN ne restent pas en cache.
   */
  PAYOUT: (viewerId: string, projectId: string | undefined, milestoneId: string | undefined) =>
    ["compact", "payout", viewerId, projectId, milestoneId] as const,
  PAYOUT_PREFIX: () => ["compact", "payout"] as const,
} as const;

export type CompactQueryKeyType = ReturnType<(typeof COMPACT_QUERY_KEYS)[keyof typeof COMPACT_QUERY_KEYS]>;
