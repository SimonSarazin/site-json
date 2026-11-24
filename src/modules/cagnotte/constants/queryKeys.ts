/**
 * Constantes centralisées pour les query keys React Query du module cagnotte.
 * Évite les magic strings et assure la cohérence des invalidations.
 *
 * Convention : `*_PREFIX` matche toutes les variantes d'une query (utile pour
 * invalidateQueries où l'on veut toucher toutes les pages/contextes).
 */
/** Premier segment de `CAGNOTTE_QUERY_KEYS.COMMUN_RAW_DEPENSES*` (valeur historique, conservée). */
export const COMMUN_RAW_DEPENSES_QUERY_KEY = "aac-milestone-list-depenses";

export const CAGNOTTE_QUERY_KEYS = {
  // FundingEnvelope — récupère la "fundingEnvelope" complète d'un projet
  // (milestones, actions, contributors, funders, finance, rawEnvelope).
  // Producteur : useFundingEnvelope
  // Préfixe complet pour les producteurs : ["funding-envelope", entityId, contextType, projectId, profileSlug, userId, formId, formAnswerId]
  //
  // `userId` est inclus car `useFundingEnvelope` enrichit la réponse via `getFormData`
  // côté backend en passant `financerId: me.id` (cf. useFundingEnvelope.ts). Sans cette
  // dimension dans la clé, deux utilisateurs distincts dans la même session pourraient
  // se voir servir les données enrichies du premier depuis le cache.
  // `formId`/`formAnswerId` : formulaire et réponse imposés à `getFormData` (option `form`).
  FUNDING_ENVELOPE: (
    entityId: string | null,
    contextType: string | null,
    projectId: string | null,
    profileSlug: string | null = null,
    userId: string | null = null,
    formId: string | null = null,
    formAnswerId: string | null = null
  ) => ["funding-envelope", entityId, contextType, projectId, profileSlug, userId, formId, formAnswerId] as const,
  // Préfixe minimaliste pour invalidations cross-contexte (matche toutes les fundingEnvelope)
  FUNDING_ENVELOPE_PREFIX: () => ["funding-envelope"] as const,

  // Liste des projets d'une organisation avec leurs réponses CoForm.
  // Producteur : modules/cagnotte/hooks/useOrganizationProjectsWithAnswers
  // Consommateurs invalidants : PaymentConfigPage, CagnotteDialog
  ORGANIZATION_PROJECTS_WITH_ANSWERS: (entityId: string | null) =>
    ["organization-projects-with-answers", entityId] as const,
  ORGANIZATION_PROJECTS_WITH_ANSWERS_PREFIX: () =>
    ["organization-projects-with-answers"] as const,

  // ID du projet sélectionné par défaut pour la modale cagnotte (préférence org).
  // Producteur : useProjectModalCagnotte
  // Stocké côté serveur dans `organization.preferences.projectModalId` + localStorage fallback.
  PROJECT_MODAL_CAGNOTTE: (entityId: string | null, projectModalId: string | null) =>
    ["projectModalCagnotte", entityId, projectModalId] as const,
  PROJECT_MODAL_CAGNOTTE_PREFIX: () => ["projectModalCagnotte"] as const,

  // `answers.<step>.depense` d'une réponse, TEL QUE le document le porte — la
  // seconde entrée de cache par laquelle la fiche commun et `MilestoneListField`
  // relisent les paliers (staleTime 60 s), distincte de l'enveloppe.
  // Producteurs : modules/aac/hooks/useCommunRawDepenses (qui ré-exporte la constante),
  // hooks/useAnswerDepensesDocument (même requête, même cache)
  // Consommateurs invalidants : la réparation des dépenses orphelines
  // (`useOrphanDepenseRepair`), les mutations paliers via `extraInvalidate`
  // (fiche commun), `useGenerateAacProject`, `useAssociateExistingAacProject`.
  // La clé vit ICI parce que c'est cagnotte qui l'invalide : aac dépend de
  // cagnotte, jamais l'inverse.
  COMMUN_RAW_DEPENSES: (answerId: string | null | undefined, step: string) =>
    [COMMUN_RAW_DEPENSES_QUERY_KEY, answerId, step] as const,
  // Préfixe `[clé, answerId]` : React Query invalide par préfixe, l'étape (3ᵉ segment) est couverte.
  COMMUN_RAW_DEPENSES_PREFIX: (answerId: string | null | undefined) =>
    [COMMUN_RAW_DEPENSES_QUERY_KEY, answerId] as const,

  // Factures de la cagnotte (onglet « Paiements ») ; la liste dépend de l'utilisateur, d'où `userId`.
  // Producteur : useCagnotteBills ; consommateur invalidant : CagnottePaymentsPanel (reprise).
  CAGNOTTE_BILLS: (entityId: string | null, userId: string | null, filter: "attention" | "all") =>
    ["cagnotte-bills", entityId, userId, filter] as const,
  CAGNOTTE_BILLS_PREFIX: () => ["cagnotte-bills"] as const,

  // État frais d'une promesse (réservation, facture ouverte), lu à l'ouverture du dialogue de retrait.
  // Producteur : RetractPledgeDialog.
  PLEDGE_STATUS: (answerId: string | null, finkey: string | null) => ["cagnotte-pledge-status", answerId, finkey] as const,
  // Paiements en cours de ces réponses (`pledgesInProgress`), relus pendant l'affichage.
  // Producteur : usePledgesInProgress ; consommateurs invalidants : usePledgeSelectionHold, useRetractPledge.
  PLEDGES_IN_PROGRESS: (answerIds: readonly string[], userId: string | null) =>
    ["cagnotte-pledges-in-progress", userId, answerIds.join(",")] as const,
  PLEDGES_IN_PROGRESS_PREFIX: () => ["cagnotte-pledges-in-progress"] as const,

  // Entité `Project` du SDK lue par id dans le contexte de l'utilisateur (`isAdmin()`,
  // `oceco.milestones`, `project.action()`). Producteur : hooks/useProjectEntity.
  PROJECT_ENTITY: (projectId: string | null, userId: string | null) =>
    ["cagnotte-project-entity", projectId, userId] as const,
  PROJECT_ENTITY_PREFIX: (projectId: string | null) =>
    ["cagnotte-project-entity", projectId] as const,

  // Entité `Action` du SDK lue par id (modale d'édition). Producteur : hooks/useActionEntity ;
  // consommateurs invalidants : les mutations de l'éditeur (ActionEditorDialog), et compact
  // `invalidateActionWrite` (créneaux, clôture) pour l'éditeur accosté.
  ACTION_ENTITY: (actionId: string | null, userId: string | null) =>
    ["cagnotte-action-entity", actionId, userId] as const,
  ACTION_ENTITY_PREFIX: (actionId: string | null) =>
    ["cagnotte-action-entity", actionId] as const,

  // Captures (images) d'une action. Producteur : hooks/useActionCaptures ; invalidée par
  // actions/mutations/actionCaptures.
  ACTION_CAPTURES: (actionId: string | null) => ["cagnotte-action-captures", actionId] as const,
} as const;

export type CagnotteQueryKeyType = ReturnType<
  (typeof CAGNOTTE_QUERY_KEYS)[keyof typeof CAGNOTTE_QUERY_KEYS]
>;
