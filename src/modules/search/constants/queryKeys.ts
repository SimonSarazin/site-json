/**
 * Query keys du module search — centralisées (single source of truth).
 *
 * Producteurs : `useSearchQuery`, `prefetchSearchResults`
 * Consommateurs invalidants (tous par `RESULTS_PREFIX`) : `SearchProStatic` et
 *   `PreviewCoformAnswer` (écriture d'une answer CoForm — listes statiques ET listes
 *   gérées du compte, `MANAGED_ANSWERS_PREFIX`), `useAnswerCreated` (création depuis une
 *   liste), `addStandard` (création/édition d'entité), `PreviewPoiAmenities` (suppression
 *   de POI), `ManagedStructureItem` (créneau ajouté depuis l'onglet profil « Structures »).
 *   Sinon refetch via `refetch()` ou changement des params (qui change la
 *   queryKey naturellement).
 *
 * `variant` est inclus dans la clé pour isoler les caches de variants SDK
 * (`default` vs `navigator-tl`) — sans cette dimension, un consommateur
 * `navigator-tl` pourrait se voir servir un cache `default` aux champs
 * différents.
 *
 * Le `queryKeyPrefix` est passé par le call-site car le module search est
 * utilisé par plusieurs sections (annuaire, carte, graph, etc.) avec des
 * préfixes différents — il ne peut pas être figé comme pour `ampli`.
 */
/**
 * Préfixes des deux queries d'une section `searchProStatic` (liste / carte).
 * Partagés entre les queries elles-mêmes (`SearchProStatic`) et les
 * invalidations post-écriture d'answer (`SearchProStatic`,
 * `PreviewCoformAnswer`) — un littéral divergent invaliderait dans le vide.
 *
 * ⚠️ Les MÊMES littéraux vivent encore ailleurs (prefetch SSR `buildRoutes`,
 * `addStandard`, `PreviewPoiAmenities`) : les rallier ici est une dette ouverte,
 * hors périmètre de ce lot.
 */
export const SEARCH_STATIC_LIST_PREFIX = "searchCostumStatic";
export const SEARCH_STATIC_MAP_PREFIX = "searchCostumStaticMapAll";

/**
 * Préfixe de la recherche de DOUBLONS à la création d'une entité (slot `slot:entityDuplicates`).
 * Producteur : `useEntityDuplicates` (module profil). Invalidation : `SEARCH_LISTS_INVALIDATION`
 * (formulaires standard), `invalidate:standard` via `mutation.invalidateFn.params.searchKeys`
 * (formulaires costum) — une entité tout juste créée doit apparaître à la saisie suivante du même nom.
 */
export const SEARCH_DUPLICATES_PREFIX = "entityDuplicates";

/**
 * Préfixe COMMUN des chiffres comptés des tuiles de stat (source `searchCount`). Producteur :
 * `useSearchCountState`. La clé porte déjà le périmètre (type + baseParams) : deux tuiles qui comptent
 * le même périmètre partagent une requête. Invalidation : `SEARCH_LISTS_INVALIDATION` (création /
 * suppression d'entité), `publicSurfaceKeys` (actions d'admin), `invalidate:standard` (formulaires
 * costum), `useAnswerCreated` et `PreviewCoformAnswer` (réponses CoForm) — une fiche ajoutée compte aussitôt.
 */
export const SEARCH_STAT_COUNT_PREFIX = "stat-search-count";

export interface SearchQueryKeyParams {
  queryKeyPrefix: string;
  searchText: string;
  searchTags: Record<string, string[]>;
  searchType: Record<string, string[]> | null;
  mapUsed: boolean;
  graphUsed?: boolean;
  baseParams: Record<string, unknown>;
  /**
   * Variant SDK (`default` ou `navigator-tl`). Inclus dans la queryKey pour
   * éviter qu'un cache de variant `default` ne contamine un consommateur
   * `navigator-tl` (les résultats ont des champs différents).
   */
  variant?: string;
}

export const SEARCH_QUERY_KEYS = {
  /**
   * Résultats de recherche paginés.
   *
   * Producteurs : `useSearchQuery`, `prefetchSearchResults`
   * Consommateurs invalidants : `SearchProStatic` et `PreviewCoformAnswer` (création /
   *   édition d'une answer CoForm — ex. créneau), `addStandard`, `PreviewPoiAmenities`,
   *   `ManagedStructureItem` (`MANAGED_ANSWERS_PREFIX`, par utilisateur) — tous par `RESULTS_PREFIX`.
   */
  RESULTS: (params: SearchQueryKeyParams) =>
    [
      params.queryKeyPrefix,
      params.searchText,
      JSON.stringify(params.searchTags),
      JSON.stringify(params.searchType),
      params.mapUsed,
      params.graphUsed ?? false,
      JSON.stringify(params.baseParams),
      params.variant ?? "default",
    ] as const,
  /**
   * Préfixe minimal pour invalidation cross-recherche (toutes les variations
   * de filtres pour un préfixe donné).
   */
  RESULTS_PREFIX: (queryKeyPrefix: string) => [queryKeyPrefix] as const,
  /**
   * `queryKeyPrefix` des listes de réponses CoForm GÉRÉES par un compte (onglet profil « Structures » :
   * les créneaux de chaque structure qu'il administre, et ceux qu'il a déposés ailleurs). Une CHAÎNE,
   * partagée par toutes ces listes, qui se distinguent par leurs `baseParams` (dans la clé) :
   * l'invalidation compare la clé élément par élément, un préfixe par structure serait inatteignable
   * d'un seul appel. Le compte est DANS le préfixe : le serveur montre à chacun des réponses non
   * validées différentes. Défini ici et non dans profil pour que `PreviewCoformAnswer` l'invalide
   * après une modification sans importer profil (cf. `SEARCH_DUPLICATES_PREFIX`).
   * Producteur : `useManagedAnswers` (`ManagedStructureItem`, `SubmittedSlotsItem`).
   * Consommateurs invalidants (par `RESULTS_PREFIX`) : `PreviewCoformAnswer` (après une
   * modification), `ManagedStructureItem` (après un ajout depuis l'onglet), `useAnswerCreated`
   * (après un ajout depuis une liste, ex. /creneaux).
   */
  MANAGED_ANSWERS_PREFIX: (userId: string): string => `managed-answers:${userId}`,
  /**
   * Réservations CoForm d'une ressource (section réservations du preview
   * `poi-amenities`).
   *
   * Producteurs : `useReservationsQuery`, et `resourcesReservations` (contrôles
   * d'un ajout ou d'une modification d'horaire, qui la lisent ou la relisent).
   * Données PUBLIQUES (endpoint answerslist public → pas de dimension userId).
   * Invalidation par `RESERVATIONS_PREFIX`, après tout ajout de créneaux
   * (`useBookingChecks`) et toute modification d'horaire (`useUpdateSlotHours`)
   * — sinon staleTime + refetch au remontage suffisent.
   */
  RESERVATIONS: (formId: string, resourceId: string) =>
    ["search-reservations", formId, resourceId] as const,
  /** Toutes les réservations-par-ressource d'un formulaire — invalidées ensemble après un ajout de créneaux
   *  (`useBookingChecks`) ou une modification d'horaire (`useUpdateSlotHours`), qui ne savent pas quelles fiches
   *  sont en cache. */
  RESERVATIONS_PREFIX: (formId: string) => ["search-reservations", formId] as const,
  /**
   * Réservations d'une ORGANISATION : answers dont le finder `userOrga` pointe
   * ce club (section « équipements réservés » du preview `structure`).
   *
   * Producteur : `useOrgaReservationsQuery`. Clé distincte de `RESERVATIONS`
   * (qui part d'une RESSOURCE) : les deux interrogent le même formulaire par
   * des chemins de finder différents, leurs caches ne doivent pas se croiser.
   */
  ORGA_RESERVATIONS: (formId: string, orgaId: string) =>
    ["search-orga-reservations", formId, orgaId] as const,
  /** Les réservations de toutes les organisations d'un formulaire — même usage que `RESERVATIONS_PREFIX`. */
  ORGA_RESERVATIONS_PREFIX: (formId: string) => ["search-orga-reservations", formId] as const,
  /**
   * Périmètre « organisations usagères » d'une liste (`searchProStatic.reservationUsers`) :
   * organisations retenues + équipements du site réservés.
   *
   * Producteurs : `useReservationUsersQuery` ET le prefetch SSR (`prefetchReservationUsers`) — la
   * MÊME clé, sinon la liste préchargée ne serait pas celle du client. Données PUBLIQUES
   * (answerslist et recherche publics → pas de dimension userId). Invalidation : par le préfixe
   * `search-reservation-users`, que le formulaire costum qui crée une organisation rattachée déclare
   * dans `invalidateFn.params.searchKeys` (avec `includeCostumOrganizations`, ex. ESS974) ; sinon
   * staleTime + refetch au remontage. Écriture directe : `useAddCostumOrganization` y insère aussitôt
   * l'organisation créée par le bouton « Ajouter » de la section, sans attendre la relecture.
   */
  RESERVATION_USERS: (formId: string, perimeter: Record<string, unknown>) =>
    ["search-reservation-users", formId, perimeter] as const,
  /**
   * Parmi des équipements, ceux d'un périmètre (`preview.bookedResources.poiFilters`).
   *
   * Producteur : `useResourcesInPerimeterQuery`. Données publiques. Identifiants TRIÉS par
   * l'appelant : même ensemble, même clé.
   */
  RESOURCES_IN_PERIMETER: (ids: readonly string[], perimeter: Record<string, unknown>) =>
    ["search-resources-in-perimeter", ids, perimeter] as const,
  /**
   * Libellé des équipements réservés — nom et établissement de leur fiche — pour les options du filtre
   * « Équipement » d'un annuaire (`searchHeader.reservationFilters`).
   *
   * Producteur : `useResourceLabelsQuery`. Données publiques. Identifiants TRIÉS par l'appelant.
   */
  RESOURCE_LABELS: (ids: readonly string[]) => ["search-resource-labels", ids] as const,
  /**
   * Type de la fiche de chaque organisation usagère (`reservations.usage.schoolOrgTypes`).
   *
   * Producteur : `useUsagerTypesQuery`. Données publiques. Identifiants TRIÉS par l'appelant : même
   * ensemble, même clé.
   */
  USAGER_TYPES: (ids: readonly string[]) => ["search-usager-types", ids] as const,
  /**
   * Réservations d'un FORMULAIRE qui pointent une ressource, d'où le filtre créneau du bandeau
   * (`searchHeader.slotFilter`) déduit les ressources occupées.
   *
   * Producteur : `useSlotReservationsQuery`. Données publiques (answerslist public → pas de dimension
   * userId). Invalidation par `RESERVATION_SLOTS_PREFIX`, comme `RESERVATIONS` — sinon staleTime + refetch
   * au remontage suffisent.
   */
  RESERVATION_SLOTS: (formId: string, scope: Record<string, unknown>) =>
    ["search-reservation-slots", formId, scope] as const,
  /** Toutes les portées d'un formulaire (filtre créneau, KPI d'heures) — même usage que `RESERVATIONS_PREFIX`. */
  RESERVATION_SLOTS_PREFIX: (formId: string) => ["search-reservation-slots", formId] as const,
  /**
   * Entité chargée par IDENTIFIANT pour ouvrir sa fiche depuis l'URL
   * (`list.previewFetch`), quand la liste affichée ne la porte pas.
   *
   * Producteur : `useEntityByIdQuery`. Données publiques (mêmes fiches que la
   * recherche) — pas d'invalidation, staleTime suffit.
   */
  ENTITY_BY_ID: (kind: string, id: string) =>
    ["search-entity-by-id", kind, id] as const,
} as const;

export type SearchQueryKeyType = ReturnType<
  (typeof SEARCH_QUERY_KEYS)[keyof typeof SEARCH_QUERY_KEYS]
>;
