[← Retour à l'index](README.md)

# Module Cagnotte

**Sommaire**

- [Vue d'ensemble](#vue-densemble)
- [Architecture interne](#architecture-interne)
- [Modèle de données](#modèle-de-données)
  - [Sync croisé `projects.oceco.milestones[]` ↔ `answers.aapStep1.depense[]`](#sync-croisé-projectsocecomilestones--answersaapstep1depense)
  - [Types canoniques (`types.ts`)](#types-canoniques-typests)
  - [Entity Cocolight et `serverData`](#entity-cocolight-et-serverdata)
- [Surface API publique (`index.ts`)](#surface-api-publique-indexts)
- [Hooks](#hooks)
- [Mutations & factories](#mutations--factories)
- [Forms : Zod + React Hook Form](#forms--zod--react-hook-form)
- [Composants et rendu](#composants-et-rendu)
  - [Sections JSON](#sections-json)
  - [Dialogs autonomes RHF](#dialogs-autonomes-rhf)
  - [Parts présentationnels](#parts-présentationnels)
- [Permissions](#permissions)
- [Services de paiement](#services-de-paiement)
- [React Query](#react-query)
- [SSR / Prefetch](#ssr--prefetch)
- [i18n](#i18n)
- [Pièges connus](#pièges-connus)
- [Décisions design en attente](#décisions-design-en-attente)
- [Voir aussi](#voir-aussi)

---

## Vue d'ensemble

Le **module Cagnotte** (`src/modules/cagnotte/`) gère le **financement collaboratif de projets par jalons (milestones)**. Il expose des sections JSON, un dialog de contribution, des dialogs CRUD pour milestones/actions, et le paiement Stripe + HelloAsso, enregistré par le serveur (cf. [Services de paiement](#services-de-paiement)).

**Particularité centrale** : un même jalon existe en double dans deux collections backend distinctes (`projects.oceco.milestones[]` et `answers.aapStep1.depense[]`). Chaque mutation doit synchroniser les deux côtés. Comprendre ce point est le prérequis avant de toucher au code.

**Type module** : `core` (`module.config.ts`) — chargé en eager pour éviter le flash de chargement sur les pages publiques où une carte cagnotte peut apparaître.

**Modules dépendants** : `profil` (pages projets avec onglets cagnotte, utilisation de `useOptionalProfileEntity`).

---

## Architecture interne

```
src/modules/cagnotte/
├── module.config.ts                    # name: "cagnotte", type: "core", enabled: true
├── index.ts                            # API publique du module
├── i18n.ts                             # Enregistre le namespace "modules/cagnotte" (side-effect)
├── i18n/
│   ├── fr.json
│   └── en.json
├── schema.ts                           # 5 schémas Zod des sections JSON site-config (+ props étendues)
├── schemaForm.ts                       # Schémas Zod pour forms RHF (milestone + action + contribution)
├── types.ts                            # Types canoniques (FundingMilestone, FundingAction, …)
│
├── actions/mutations/
│   ├── milestone.ts                    # Factory createMilestoneMutation + 5 mutations (Create/Edit/Close/Restore/Delete)
│   ├── action.ts                       # Factory createActionMutation<TParams, TData> + 6 mutations (incl. useCreateAction, useLeaveAction)
│   ├── action.test.tsx                 # Ordre des écritures (useEditAction), création sans jalon, extraInvalidate, onWritten
│   └── index.ts
│
├── components/
│   ├── CagnotteDialog.tsx              # Modal principal de contribution
│   ├── PaymentConfigPage.tsx           # Paiement d'une contribution : Stripe, HelloAsso ou promesse
│   ├── PledgePaymentPage.tsx           # Règlement des promesses : Stripe ou HelloAsso
│   ├── StripePaymentForm.tsx           # Formulaire carte Stripe Elements (crée le PaymentMethod)
│   ├── PiggyBankHeaderButton.tsx       # Bouton piggy-bank header (montant live + dialog)
│   │                                   #   ⚠️ jamais importé directement par un header : cf. le
│   │                                   #   wrapper lazy src/components/layout/header/CagnotteHeaderButtons.tsx
│   ├── PledgeHeaderButton.tsx          # Bouton « promesses » header (même wrapper lazy) → PromessesDialog
│   ├── PromessesDialog.tsx             # « Mes promesses de financement » : promesses à régler, paiements
│   ├── ProjectsFinancingDisplay.tsx    # @deprecated PLACEHOLDER vide
│   ├── editors/                        # Modales autonomes par identifiants (cf. § Éditeurs autonomes)
│   │   ├── index.ts                    # Point d'entrée léger (sans les effets de bord de index.ts)
│   │   ├── ActionEditorDialog.tsx      # Création / édition d'une action par projectId + actionId
│   │   ├── MilestoneEditorDialog.tsx   # Création / édition d'un jalon (lié à une réponse AAP ou projet seul)
│   │   ├── EditorStatusDialog.tsx      # Chargement, élément introuvable, droit manquant
│   │   └── *.test.tsx
│   ├── parts/                          # Sous-composants de CagnotteDialog et des pages de paiement
│   │   ├── CagnotteAmountPicker.tsx
│   │   ├── CagnotteContributeButton.tsx
│   │   ├── CagnotteItemList.tsx
│   │   ├── CagnotteOrganizationPicker.tsx # Organisation qui contribue : choisie, ou créée sur place
│   │   ├── CagnotteResourceProgressCard.tsx
│   │   ├── CagnotteResourceSelector.tsx
│   │   ├── CagnotteSuccessScreen.tsx
│   │   ├── ContributorOrganizationModal.tsx # Formulaire de création de cette organisation, chargé à l'ouverture
│   │   ├── PaymentMethodPicker.tsx     # Choix du moyen parmi ceux de l'entité
│   │   ├── CagnottePaymentsPanel.tsx   # Onglet « Paiements » : à rapprocher, historique, reprise
│   │   ├── RetractPledgeDialog.tsx     # Confirmation du retrait d'une promesse (fiche commun, « Mes promesses »)
│   │   ├── HelloAssoWaitingScreen.tsx  # Attente du checkout HelloAsso
│   │   ├── HelloAssoInfo.tsx           # Rappel du déroulé HelloAsso
│   │   └── PaymentRecordingScreen.tsx  # Paiement sans issue confirmée : reprise de l'enregistrement ou rejeu du débit
│   └── sections/
│       ├── ActionsSection.tsx          # Section JSON `actions` (orchestrateur)
│       ├── FinanceSection.tsx          # Section JSON `finance`
│       ├── ActionsSummarySection.tsx   # Section JSON `actions-summary` (sidebar)
│       ├── FinanceSummarySection.tsx   # Section JSON `finance-summary` (sidebar)
│       ├── CagnotteLayoutSection.tsx   # Section JSON `cagnotte-layout` (wrapper + provider)
│       ├── CreateMilestoneDialog.tsx   # Dialog autonome RHF de création
│       ├── MilestoneCreateTrigger.tsx
│       ├── MilestoneManageActions.tsx  # UI boutons edit/close/restore/delete
│       ├── SummaryMilestoneCreateCard.tsx
│       ├── projectMilestonesSummary.ts # @deprecated NON UTILISÉ — helpers summary (non branchés)
│       └── parts/
│           ├── MilestoneCard.tsx              # Rendu d'une carte milestone open
│           ├── ClosedMilestonesSection.tsx    # Section repliable jalons clôturés
│           ├── ActionCreateDialog.tsx         # Dialog autonome RHF (sections selon la liste des champs, sous-tâches locales)
│           ├── ActionEditDialog.tsx           # Dialog autonome RHF (mêmes sections ; sous-tâches et candidatures enregistrées aussitôt)
│           ├── MilestoneEditDialog.tsx        # Dialog autonome RHF
│           ├── Action{Create,Edit}Dialog.features.test.tsx  # Sections et envoi selon la liste des champs
│           ├── actionFields/                  # Sections et champs des modales d'action (ActionSection, jalon,
│           │                                  #   dates avec heure, statut, priorité, temps passé, sous-tâches,
│           │                                  #   candidatures, ligne de contexte) ; ActionFormSections : titre,
│           │                                  #   Suivi, Quand et pour combien, max, contributeurs, alertes,
│           │                                  #   communs à la création et à l'édition
│           └── badges.tsx                     # MilestoneStatusBadge, ActionStatusBadge, ContributorsAvatars
│
├── constants/
│   └── queryKeys.ts                    # CAGNOTTE_QUERY_KEYS (15 keys dont 7 préfixes)
│
├── contexts/
│   ├── CagnotteContext.tsx             # Type CagnotteContextValue
│   ├── CagnotteProvider.tsx            # Event-bus typé (request edit/delete/scroll milestone)
│   └── index.ts
│
├── hooks/
│   ├── useFundingEnvelope.ts           # Query React Query principale (envelope normalisée) + exports normalizeFundingEnvelope, extractFormIdFromEnvelope, mergeEnvelopePayloads
│   ├── useSiteEnvelopeForm.ts          # Formulaire de l'enveloppe du site : `config.aac.formId` en type aac, sinon aucun
│   ├── useCagnottePermissions.ts       # Wrapper typé sur usePermissions
│   ├── useCagnotteContext.ts           # Accès au CagnotteProvider (safe + strict)
│   ├── useActionGuards.ts              # requireConnected + requireApiContext
│   ├── useProjectEntity.ts             # Query : entité Project du SDK par id (me.project → isAdmin())
│   ├── useProjectActionPermissions.ts  # { project, perms, milestones } d'un projet, pour un hôte
│   ├── useActionEntity.ts              # Query : entité Action du SDK par id (project.action)
│   ├── useActionEditorFields.ts        # Champs de la modale d'action de l'AAC et des sections (`cagnotteModuleConfig.actionFields`)
│   ├── useAnswerDepensesDocument.ts    # Query : depense[] brut d'une réponse (cache partagé avec l'AAC)
│   ├── useOrganizationProjectsWithAnswers.ts  # Liste projets org + réponses CoForm
│   ├── useProjectModalCagnotte.ts      # Query : projet par défaut d'une org
│   ├── useResourceModalPreference.ts    # Mutation : persiste la préférence côté DB (entity.updateField)
│   ├── useFundingEnvelopeAction.ts     # Envoi d'une action de paiement `fundingEnvelope`
│   ├── useHelloAssoCheckout.ts         # Checkout HelloAsso : popup + suivi jusqu'à l'enregistrement serveur
│   ├── usePaymentSettlement.ts         # Issue de l'enregistrement serveur + reprise (`cagnotteSettle`)
│   ├── useStripeCharge.ts              # Débit Stripe (`stripePay`) avec clé de tentative, rejeu sans double débit
│   ├── useCagnotteBills.ts             # Query : factures de la cagnotte (`cagnotteBills`), toutes ou les siennes
│   ├── usePaymentChoice.ts             # Moyen de paiement retenu (choix ou moyen unique)
│   ├── useSaveCagnotteContribution.ts  # Promesse (`answer.addFinancer`)
│   ├── useRetractPledge.ts             # Retrait d'une promesse (`answer.deleteFinancer`)
│   ├── usePledgeSelectionHold.ts       # Réservation des promesses cochées (`pledgeSelection`), au nom de l'onglet
│   ├── usePledgesInProgress.ts         # Query : paiements en cours de réponses (`pledgesInProgress`), relus toutes les 60 s page visible
│   ├── usePledgeRetractionEnabled.ts   # Clé `cagnotteModuleConfig.pledgeRetraction`
│   └── useUserAdminOrganizations.ts    # Query : orgs admin du user (filtre MongoDB)
│
├── lib/
│   ├── milestoneSyncContext.ts         # resolveMilestoneSyncContext, getEnvelopeProjects, getEntityIdFromUnknown (alias)
│   ├── milestoneMutationHandlers.ts    # edit/close/restore/deleteMilestoneWithSync + getApiErrorMessage
│   ├── actionMilestonePathUpdates.ts   # Wrappers entity-oriented (appendProjectMilestone, appendAnswerDepense, updateProjectMilestoneFields, updateAnswerDepenseFields, deleteProjectMilestoneAtIndex, deleteAnswerDepenseAtIndex, deleteActionById)
│   ├── actionIdResolvers.ts            # @unused — resolveActionEntityId, resolveCreatedActionId (workaround remplacé par action.id SDK)
│   ├── contributorOrganizationConfig.ts # Organisation créée depuis le paiement : formulaire standard (homonymes vérifiés), créateur admin, hors du costum du site
│   ├── actionDiffCalculator.ts         # calculateActionDiff (helper pur), types DiffActionPrevious/Next, ActionUpdateFields
│   ├── actionDiffCalculator.test.ts    # Tests unitaires calculateActionDiff
│   ├── actionIdResolvers.test.ts       # Tests unitaires resolveActionEntityId / resolveCreatedActionId
│   ├── actionStatus.ts                 # readVisibleStatus (statut visible : todo/totest/tracking/next/discuter/done), tags d'état
│   ├── actionStatus.test.ts
│   ├── actionTasks.ts                  # Sous-tâches : lecture, recherche par taskId, progression, gestes sur une liste locale, ajout (`pushTask`)
│   ├── actionCommentDrafts.ts          # Commentaires saisis à la création (type `ActionCommentDraft`), fusion des non publiés (`mergeDrafts`)
│   ├── actionCandidatures.ts           # candidatureState : ouvert / complet / fermé
│   ├── actionEntityAdapter.ts          # actionEntityToEditingContext (entité Action du SDK → EditingActionContext)
│   ├── projectMilestoneOptions.ts      # readProjectMilestoneOptions, findMilestoneName (jalons d'un projet)
│   └── actionEntityAdapter.test.ts
│
├── pages/
│   └── FinancingPages.tsx              # @deprecated PLACEHOLDER vide
│
├── planning/                           # Frise de période des paliers, montée par la fiche AAC (doc/34, « Frise des paliers »)
│   ├── lib/planningText.ts             # formatSpan : libellé d'une période (« 2 nov. → 20 nov. 2026 »)
│   └── components/MilestoneSpanStrip.tsx # Frise d'un palier : sa période sur l'échelle commune, dates en infobulle
│
├── permissions/
│   ├── calculators/cagnotte.ts         # 14 permissions calculées (calculateCagnottePermissions)
│   ├── defaults.ts                     # DEFAULT_CAGNOTTE_PERMISSIONS
│   ├── register.ts                     # registerPermissions(namespace: "cagnotte")
│   ├── types.ts                        # CagnottePermissions, CagnottePermissionData, CagnotteMilestoneLike, CagnotteActionLike
│   └── index.ts
│
├── prefetch/
│   ├── prefetchFundingEnvelope.ts      # Helper SSR (exporté, voir §SSR)
│   └── index.ts                        # prefetchFundingEnvelope ; ré-exporte hasCagnotteSection + CAGNOTTE_SECTION_TYPES (lib/cagnotteSections.ts)
│
├── services/
│   ├── fundingEnvelopeResponse.ts      # Réponse d'une action de paiement, erreur serveur levée, issue inconnue
│   ├── cagnotteBills.ts                # Lecture des factures et de leur portée (`cagnotteBills`), factures à rapprocher
│   ├── helloAssoCheckoutIntent.ts      # Lecture du checkout (`helloassoPay`) + ouverture de la popup
│   ├── helloAssoVerification.ts        # Lecture du statut (`helloassoStatus`)
│   ├── helloAssoService.ts             # validateHelloAssoConfig
│   └── stripeService.ts                # Clés i18n des erreurs de carte Stripe
│
└── utils/
    ├── coerce.ts                       # SOCLE sans dépendance : asRecord, toNumber, toString, toId, toArrayOrValues (ré-exportés par dataTransform)
    ├── commande.ts                     # Lignes de commande : cibleDepense, cleDepense, montantARegler, promessesReglables, totalARegler, ligneReglement
    ├── commande.test.ts                # Tests unitaires commande
    ├── dataTransform.ts                # getServerData, getEntityId, toArray, toSafeInt, normalizeIdOrNull, getNonEmptyRecord, readEntityPreferences, normalizeEntityType (+ ré-exports de coerce)
    ├── dataTransform.test.ts           # Tests unitaires de tous les helpers dataTransform
    ├── financerPayment.ts              # readFinancerPaymentState, unpaidAmountOf, dueAmountOf, toDisplayPaymentStatus — LA lecture du bloc `payment`
    ├── financerPayment.test.ts         # Tests unitaires financerPayment
    ├── pledgeRetraction.ts             # isRetractablePledgeLine, isOwnPledgeLine, findPledgeLine, readPledgesInProgress, readPledgesLockedForSelection, readDepensesInProgress, hasPaymentInProgress, retractErrorKind — retrait d'une promesse, paiements en cours
    ├── pledgeRetraction.test.ts        # Tests unitaires pledgeRetraction
    ├── pledgeChanges.ts                # notifyPledgeChange, onPledgeChange — un onglet prévient les autres d'un changement (`BroadcastChannel`)
    ├── pledgeChanges.test.ts           # Tests unitaires pledgeChanges
    ├── pledgeHolder.ts                 # getPledgeHolder — identifiant de l'onglet qui réserve (`sessionStorage`, onglet dupliqué détecté par `BroadcastChannel`)
    ├── pledgeHolder.test.ts            # Tests unitaires pledgeHolder
    ├── depenseKey.ts                   # resolveDepenseKey — la CLÉ d'une dépense, ≠ sa position
    ├── depenseKey.test.ts              # Tests unitaires depenseKey
    ├── format.ts                       # formatCurrency (Intl.NumberFormat), formatNumber, roundToCents, formatDate, formatTime, initials
    ├── format.test.ts                  # Tests unitaires format
    ├── paymentMethods.ts               # availablePaymentChoices — moyens proposés au contributeur
    ├── actionDateHelpers.ts            # parseActionDate, toIsoOrNull, timestampToIso (ISO 8601 du mode date + heure)
    ├── actionDateHelpers.test.ts       # Tests unitaires actionDateHelpers
    ├── idGeneration.ts                 # generateMilestoneId (24-char hex Mongo-like)
    └── idGeneration.test.ts            # Tests unitaires generateMilestoneId
```

---

## Modèle de données

### Sync croisé `projects.oceco.milestones[]` ↔ `answers.aapStep1.depense[]`

Chaque jalon cagnotte existe en **double** dans deux collections backend distinctes :

| Collection | Chemin | Rôle |
|---|---|---|
| **`projects`** | `oceco.milestones[]` | Définition du jalon : `{ milestoneId, name, description, status: open\|done\|close }` |
| **`answers`** (CoForm) | `answers.aapStep1.depense[]` | Miroir financier : `{ poste, price, description, milestone, financer[], include }` |
| **`answers`** (CoForm) | `…depense[].financer[]` | Une ligne de financement, **écrite par le serveur** : `{ line, amount, user, date, name, id, type, status, finkey, payment{logs[], paidAmount, pendingAmount, status} }`. En lecture, passer par `utils/financerPayment.ts` — jamais d'accès direct à `payment`. Cf. `doc/34` §2 |

→ Toute mutation milestone doit être **propagée des deux côtés** :

| Action | Côté project | Côté answer |
|---|---|---|
| Création | `appendProjectMilestone({ milestoneId, name, description, status })` — seulement si un projet est lié | `appendAnswerDepense({ poste, description, price, date, user, milestone, financer: [] })` — `description` est écrite **dès la création**, comme à l'édition et pour la même raison |
| Édition | `updateProjectMilestoneFields({ name, description, status })` | `updateAnswerDepenseFields({ poste, price, description })` — `description` tenue en double comme `poste`/`name` : c'est `depense.description` que relisent la fiche et la modale (`useCagnotteAdapter`, `buildItemsFromRawDepenses`, `fundableItemToMilestone`), projet lié ou non |
| Clôture | `status: "close"` | `include: false` |
| Restauration | `status: "open"` | `include: true` |
| Suppression | `deleteProjectMilestoneAtIndex` | `deleteAnswerDepenseAtIndex` + suppression des actions liées |

⚠️ **La propagation « des deux côtés » n'est pas la même exigence selon le geste.**

- **Édition et clôture** écrivent des deux côtés : elles exigent donc les deux, et lèvent
  `incompleteForEdit.*` / `incompleteForClose.*` à défaut.
- **Suppression : chaque côté se supprime INDÉPENDAMMENT.** Un seul suffit, et le refus
  (`noIndexForDelete`) ne tombe que s'il n'y en a **aucun**. Exiger les deux rendait indéracinable un
  jalon présent d'un seul côté : `useCreateMilestone` écrit le projet **puis** la réponse, sans
  compensation — si la seconde écriture échoue, `oceco.milestones[]` garde un jalon sans dépense
  miroir et, comme éditer ou clore exige le côté réponse, plus aucun geste ne l'atteignait (M38). Le
  cas symétrique (dépense dont le jalon projet a disparu) se supprime de même, côté réponse seul.
  Les messages `incompleteForDelete.missingProjectSide` / `.missingAnswerSide` **ne sont plus émis**.
  Restent en place les deux refus qui, eux, protègent la donnée : `cannotDeleteIfFunded`, et
  `cannotDeleteWithoutEnvelope` quand les actions du palier sont invisibles (cf. Pièges § 6).
- **Restauration : aucune condition sur les actions.** `cannotCloseWithOpenActions` n'est levée que
  par la **clôture**. Le cas typique est précisément l'inverse : un palier clos alors que son action
  était `done`, l'action repassée en `todo`, et le palier qu'il faut rouvrir — conditionner la
  réouverture à `canClose` la refusait là où elle était le plus nécessaire (M39).

Cette orchestration est centralisée dans :
- `lib/milestoneMutationHandlers.ts` — `editMilestoneWithSync`, `closeMilestoneWithSync`, `restoreMilestoneWithSync`, `deleteMilestoneWithSync`, `editProjectMilestone` (mode projet seul)
- `lib/milestoneSyncContext.ts` — `resolveMilestoneSyncContext({ rawEnvelope, projectId, answerId, milestoneId })` retourne `{ projectMilestoneIndex, answerDepenseIndex }` ou `null`

Un palier **answer-only** (`milestoneId` vide — commun sans projet lié, dont `buildItemsFromRawDepenses`
produit `{ milestoneId: "", depenseIndex }`) est désigné par `answerDepenseIndex` : les handlers
court-circuitent la résolution (qui rend `null` sur un id vide) et n'écrivent que côté answer, à cet
index. Un id vide SANS index reste refusé (`syncContextMissing`).

Le symétrique, le mode **projet seul** (`MilestoneMutationContext.projectOnly: true`), sert un
projet sans réponse AAP (`project.serverData.answer` absent) : sans plan de financement, le jalon
reste purement opérationnel — c'est aussi ce que fait le legacy (`createMilestoneDepense`,
`costum/.../ProjectAction.php`). `answerId` n'est alors pas requis, mais `projectId` l'est.
`useCreateMilestone` n'écrit que `appendProjectMilestone`, et `useEditMilestone` passe par
`editProjectMilestone` (index relu sur le projet, `name`/`description`/`status`, pas de montant).
Clôture, restauration et suppression écrivent les deux côtés : elles sont refusées dans ce mode
(`milestone.errors.projectOnlyUnsupported`). Le mode est toujours **explicite** : un `answerId` vide
sans `projectOnly` reste refusé (`answerIdMissing`).

Avec projet lié, un id vide + index n'est PAS conclu answer-only d'emblée : les handlers relisent
d'abord `depense[index].milestone` (ligne de la ressource dans l'enveloppe, puis `docs`) et, s'il
existe, traitent le palier des deux côtés (`withRecoveredMilestoneId`). C'est le cas d'une dépense
legacy que la réparation des dépenses orphelines vient de doter d'un id (écrit sur le projet ET la
dépense, puis invalidation de l'enveloppe et du cache brut `useCommunRawDepenses`) alors que l'écran
tient encore l'item d'avant. Sans id nulle part, le côté projet manque vraiment (`missingProjectSide`).

#### Réparation des dépenses orphelines — qui écrit, et quand

**`useCagnotteAdapter` n'écrit plus** (M40) : il est PUR. Les dépenses sans palier projet qu'il
détecte sont **rendues** (`pendingMilestoneRepairs`), et c'est
**`useOrphanDepenseRepair({ resource, repairs, enabled })`** qui écrit — seules les **surfaces
d'édition** le montent, et seulement avec un droit :

| Monté par | Droit exigé |
|---|---|
| `useAacFundingResource` (fiche commun, `MilestoneListField`) | `canCreateMilestone` calculé sur l'entité du **projet lié** + `ownerIds` (le déposant) |
| `FinanceSection` | idem, sur la ressource affichée |

Le hook ne répare que les dépenses de **la ressource affichée** (`answerId` + `projectId`), et une
garde d'identité stable (`milestoneRepairKey`, jamais l'identifiant généré) empêche la boucle
infinie : `generateMilestoneId` repose sur `Date.now()`/`Math.random()`, une clé qui le contiendrait
serait neuve à chaque recalcul du memo.

⚠️ Le **header** (`PiggyBankHeaderButton`) et **`CagnotteDialog`** ne réparent plus rien. Tout passage
disant que la réparation part « au rendu » ou « à l'ouverture de la modale » est faux.

**Une dépense ↔ un jalon.** Le sens inverse (jalon du projet sans dépense) est réparé par le legacy
`budgetmilestoneV2.js` (compact, fiche projet, budget ocecoform). Il ajoutait des dépenses sans
`milestone`, de façon asynchrone ; `Aap::generateMilestones` les rattachait plus tard par nom.
Chaque affichage intermédiaire en ajoutait une de plus, d'où des dépenses en double sur un même
jalon, qui portent les mêmes actions.

Depuis le correctif :
- le legacy appelle `coremuoperation` `generateDepenses` (`Aap::ensureMilestoneDepenses`), qui
  ajoute des dépenses déjà liées, sous un filtre atomique ;
- `generateMilestones` ne rattache plus par nom un jalon déjà pris ;
- les doublons existants se retirent avec `/co2/admin/aapduplicates` (`op=report|apply`,
  super-admin), une fois ce correctif déployé.

Côté site-json, `uniqueActionRows` (`aac/lib/objectiveHelpers.ts`) ne compte chaque action qu'une
fois, même sur des données encore en double : liste `CommunActionsFeed` et avancement des actions de
`CommunFinancingCard`.

> Le nom `aapStep1` vient de « Appel À Projet, étape 1 ». Le module suppose que le CoForm cible contient cette structure. **Non généralisé** pour d'autres structures.

### Types canoniques (`types.ts`)

Source unique de vérité pour tous les types data du module :

```
FundingEnvelopeNormalizedData
├─ projects[] : FundingProject[]
│  ├─ id, slug, name, description, tags
│  ├─ totalCouts, totalFinancement, userFinancement
│  ├─ paymentMethods?: FundingPaymentMethods
│  └─ milestones[] : FundingMilestone[]
│     ├─ id, title, description, status (open|done|close)
│     ├─ date_start?, date_end?, targetAmount
│     ├─ transactions[] : FundingTransaction[]
│     │  ├─ id, financerName, financerId?, amount, date
│     │  └─ paymentStatus (pending|paid|failed|refunded)
│     └─ actions[] : FundingAction[]
│        ├─ id, name, credits, status (todo|done)
│        ├─ date_start?, date_end?, tags[]
│        └─ contributors[] : FundingContributor[]
│
├─ selectedProject : FundingProject | null   # résolu via projectId ou profileSlug
├─ paymentMethods : FundingPaymentMethods | null
├─ milestones : FundingMilestone[]           # raccourci → selectedProject?.milestones
├─ contributors : FundingContributor[]       # agrégation projet → actions → contributors
├─ funders : Array<{ id, name, amount, avatar? }>
├─ finance : { totalCost, totalFunding, userFunding, remaining, totalSpent }
└─ rawEnvelope : unknown                     # conservé pour les handlers de sync
```

Types supplémentaires définis dans `types.ts` pour l'orchestration :
- `EditActionContext` — bag passé du parent à `ActionEditDialog` (`{ milestoneId, action, actionEntityId }`)
- `EditingActionContext` — baseline du diff que reçoit `ActionEditDialog` (ré-exporté par le dialogue). Ses champs facultatifs (`importance`, `max`, `timeSpent`, `timeSharing`, `authorId`, `createdAt`) ne sont remplis que par `actionEntityToEditingContext` ; `milestoneId: ""` = action sans jalon
- `ACTION_VISIBLE_STATUSES` / `ActionVisibleStatus` — les six statuts d'une modale d'action (`todo`, `totest`, `tracking`, `next`, `discuter`, `done`) ; les droits, eux, restent calculés sur `normalizeActionStatus`
- `ActionTimeSharing` — `split` (temps divisé entre contributeurs) ou `each` (chacun a passé ce temps)
- `PendingDeleteActionContext` — bag pour les confirmations de suppression (`{ milestoneId, action }`)

Tous les types sont exportés depuis `@/modules/cagnotte/types`. Le hook `useFundingEnvelope` les ré-exporte pour compat ascendante.

### Entity Cocolight et `serverData`

Les méthodes du SDK qui retournent des entités linkées (cf. `BaseEntity.fundingEnvelope` → `_linkEntity`) rangent les données du document Mongo sous `entity.serverData` (getter sur `_serverData`), **pas à la racine de l'instance**.

`useFundingEnvelope` post-traite via `getServerData(entity)` (`utils/dataTransform.ts`) qui résout cette indirection :

```ts
export function getServerData(value: unknown): UnknownRecord {
  const record = asRecord(value);
  return (
    getNonEmptyRecord(record._serverData) ||
    getNonEmptyRecord(record.serverData) ||
    getNonEmptyRecord(record) ||
    {}
  );
}
```

`utils/dataTransform.ts` exporte également d'autres helpers utilisés à travers le module :

| Fonction | Description |
|---|---|
| `asRecord(value)` | Coerce en `Record<string, unknown>`, retourne `{}` pour les non-objets |
| `getNonEmptyRecord(value)` | Retourne l'objet si non-vide, sinon `null` |
| `toArrayOrValues<T>(value)` | Tableaux pass-through, objets → `Object.values`, sinon `[]` |
| `toArray<T>(value)` | `null/undefined → []`, tableau pass-through, scalaire → `[value]` |
| `toNumber(value)` | Coerce en number fini, retourne `0` pour NaN/Infinity |
| `toString(value)` | Retourne la string identique, `''` pour tout non-string |
| `normalizeIdOrNull(value)` | Trim + retourne `null` si vide ou non-string |
| `toSafeInt(value)` | `Math.trunc` + parse string FR (`"1 234,5"` → `1234`) — **le lecteur UNIQUE des montants** sur un document |
| `toTimestampMs(value)` | Date d'un document (`Date` du SDK, ISO, secondes ou ms, `{ sec, usec }`, `{ $date }`) → timestamp ms, `undefined` si illisible |
| `getEntityId(value)` | Extrait un id depuis string, `{ id }`, `{ _id.$id }`, `{ _id._str }`, `{ $id }` |
| `resolveActionAuthorId(actionLike)` | Auteur d'une action : `creator` → `idUserAuthor` → `authorId` (ce dernier couvre une action **déjà normalisée**, `FundingAction` ne transportant plus `creator`), `""` à défaut |
| `normalizeActionStatus(value)` | Statut ramené aux deux valeurs du domaine (`todo` \| `done`, casse ignorée) — tout ce qui n'est pas `done` vaut `todo` |
| `readEntityPreferences(entity, source)` | Lit `entity.data.preferences` ou `entity.serverData.preferences` |

> **`normalizeActionStatus` n'est plus une fonction privée de `useFundingEnvelope`.** Elle vit ici,
> exportée, à côté de `resolveActionAuthorId`, et sert **trois** lectures : l'enveloppe, l'adaptateur
> (`normalizeRawAction`, d'où viennent les actions de la fiche AAC, de `CagnotteDialog` et de
> `MilestoneListField`) **et** la fiche commun du module AAC (`normalizeActionForEdit`). Un statut lu différemment selon l'écran
> donnerait des droits différents sur la même action — les gardes de permission testent des égalités
> strictes (`status === "done"`, `status !== "todo"`).

**Lecture du montant d'une dépense** : `readDepensePrice` (`useCagnotteAdapter`) fait
`toSafeInt(depense.priceInt || depense.price)` — **sur les deux branches** de l'adaptateur (`project`
et `proposition`). `||` et non `??` : un `priceInt` à 0 est aussi ce que `$convert` rend d'une chaîne
non numérique (« 1 500 »), que `toSafeInt` sait lire. `priceInt` n'est **jamais stocké** sur un
document : c'est un champ calculé par l'enveloppe, où il fait autorité quand il est là.

Cas piège : accéder à `entity.oceco.milestones` retourne `undefined` car `oceco` est sous `entity.serverData.oceco`. Ce bug a été corrigé dans `milestoneSyncContext.ts` et `useFundingEnvelope.ts` (cf. [Pièges connus](#pièges-connus)).

---

## Surface API publique (`index.ts`)

Exports principaux consommés hors du module :

| Export | Type | Consommateurs externes |
|---|---|---|
| `moduleConfig` | `ModuleConfigSchema` | `discoverModules()` |
| `CagnotteDialog` | Composant | `PiggyBankHeaderButton`, `FinanceSection`, `FinanceSummarySection` |
| `PaymentConfigPage` | Composant | Interne (rendu par `CagnotteDialog`) |
| `StripePaymentForm` | Composant | `PaymentConfigPage`, `PledgePaymentPage` |
| `useFundingEnvelope` | Hook | Sections cagnotte, `PiggyBankHeaderButton` |
| `useCagnottePermissions` | Hook | Sections cagnotte (gates UI) |
| `useCagnotteContext`, `useCagnotteContextSafe` | Hooks | Composants dans un `CagnotteLayout` |
| `useUserAdminOrganizations` | Hook | `PaymentConfigPage` |
| `useSaveCagnotteContribution` | Hook | `PaymentConfigPage` |
| `useProjectModalCagnotte` | Hook | `PiggyBankHeaderButton` (les headers ne le consomment pas) |
| `CagnotteProvider`, `CagnotteContext` | Context | Usage avancé externe |
| `createMilestoneMutation` + 5 hooks mutation milestone | Hooks | `FinanceSection`, `ActionsSection` |
| `createActionMutation` + 6 hooks mutation action (incl. `useCreateAction`) | Hooks | `ActionsSection` |
| Helpers lib (`editMilestoneWithSync`, `appendProjectMilestone`, `getApiErrorMessage`, …) | Fonctions | Composants qui veulent appeler directement (rare) |
| Types : `FundingMilestone`, `FundingAction`, `FundingProject`, `CagnottePermissions`, `MilestoneSyncContext`, … | Types | DTO publics |
| `CAGNOTTE_QUERY_KEYS` | Constants | Invalidations cross-modules |
| `prefetchFundingEnvelope`, `hasCagnotteSection`, `CAGNOTTE_SECTION_TYPES` | Helpers SSR | Loader / entry-server (cf. §SSR) ; `hasCagnotteSection` : onglets du profil (`isTabAvailable`) |
| `calculateCagnottePermissions`, `DEFAULT_CAGNOTTE_PERMISSIONS` | Fonctions | Système de permissions central |

Les modales autonomes d'action et de jalon ont leur propre point d'entrée, **`components/editors/index.ts`** :
`ActionEditorDialog`, `MilestoneEditorDialog`, `useProjectActionPermissions`, `featuresFromFields`,
`ACTION_EDITOR_FIELDS` et les types associés. Il évite à un consommateur (aujourd'hui le module
`compact`) les effets de bord et le poids de `index.ts` (dialogue de contribution, paiements).

Les **sections JSON** (`ActionsSection`, `FinanceSection`, etc.) ne sont **pas** exposées via `index.ts` — elles sont chargées en lazy par `SectionRenderer` via import dynamique pour préserver le code-splitting `vite-preload`.

`index.ts` charge également deux **side-effects** au montage :
- `import "./i18n"` — enregistre le namespace `modules/cagnotte` auprès d'i18next
- `import "./permissions/register"` — enregistre le calculateur `cagnotte` auprès du registre central des permissions

---

## Hooks

### Query

| Hook | Signature | Rôle |
|---|---|---|
| `useFundingEnvelope(idProjet?, opts?)` | `(idProjet?: string, opts?: { enabled?: boolean }) => UseQueryResult<FundingEnvelopeNormalizedData>` | **Hook central** — appelle `entity.fundingEnvelope()` 2x (`getEnvelopeData` puis `getFormData` si user connecté), normalise et expose milestones/actions/contributors/finance. Enabled uniquement côté client (`typeof window !== 'undefined'`) et si `me?.id` est défini |
| `useOrganizationProjectsWithAnswers(entityId?)` | `() => UseQueryResult<{ projects, answers }>` | Liste projets de l'org + réponses CoForm — utilisé par `PaymentConfigPage` et `CagnotteDialog` |
| `useProjectModalCagnotte(entityId, projectModalId)` | `() => UseQueryResult<ProjectModalCagnotteData>` | Stats financières du projet "principal" sélectionné (header) |
| `useUserAdminOrganizations(currentUser, params?)` | `() => UseQueryResult<AdminOrganization[]>` | Orgs où l'user est admin (filtre serveur strict) |
| `usePledgesInProgress(answerIds, { enabled?, subscribeOnly? })` | `() => PledgesInProgressData \| undefined` | Paiements en cours de ces réponses (`pledgesInProgress`), clé `pledgeRetraction` ; `undefined` sans réponse ou relecture coupée (repli sur l'enveloppe) ; cf. [Permissions](#permissions) |

`useFundingEnvelope.ts` exporte également trois fonctions utilitaires consommées par `prefetchFundingEnvelope` :
- `normalizeFundingEnvelope(rawEnvelope, _contextEntityId?, _contextType?, forcedProjectId?, forcedProfileSlug?)` — normalisation pure, appelable côté SSR
- `extractFormIdFromEnvelope(rawEnvelope)` — extrait le `formId` depuis l'enveloppe `getEnvelopeData`
- `mergeEnvelopePayloads(envelopeData, formData)` — merge minimal des deux réponses backend

### Mutation

| Hook | Rôle |
|---|---|
| `useSaveCagnotteContribution()` | Enregistre une **promesse** : un `answer.addFinancer` par dépense allouée (`/co2/aap/coremuoperation/`, `finkey` générée par le serveur), sans versement. Les versements payés ne passent jamais par ce hook (cf. [Services de paiement](#services-de-paiement)). Les helpers purs de commande vivent dans `utils/commande.ts` : `cibleDepense`, `montantARegler` (solde au centime : `computePledgesFromResources` le calcule avec `dueAmountOf`, hors versements en attente de validation, déjà faits), `promessesReglables`, `totalARegler` (total à régler, affiché par le bouton d'en-tête, le toast et la liste des promesses comme par la page de règlement), `ligneReglement`, `cleDepense` (clé de la dépense d'une promesse, à défaut sa position) |
| `useRetractPledge({ extraInvalidate, onRetracted })` | `retract({ answerId, depenseKey, financerId, finkey })` retire une **promesse** par `answer.deleteFinancer` (`/co2/aap/coremuoperation/`), ligne visée par sa `finkey` et la clé de sa dépense, jamais par `finIndex`. Un second retrait de la même `finkey` en vol est ignoré. Les caches du financement (enveloppe, projets de l'organisation, projet par défaut, dépenses brutes du commun) et ceux de l'hôte (`extraInvalidate`) sont relus après chaque tentative, refus compris. Refus traduits par statut (`retractErrorKind`) : 409 versement enregistré ou en cours, 404 promesse introuvable, 403 droits, session expirée |
| `useResourceModalPreference(entity)` | Persiste le `projectModalId` côté DB via `entity.updateField("preferences", merged)` + appel non-bloquant `entity.get()` pour resynchroniser. Retourne `{ save(projectId): Promise<boolean>, isSaving }` |

### Paiement

| Hook | Rôle |
|---|---|
| `useFundingEnvelopeAction()` | Rend `submit(action, payload)` : envoie une action de paiement `fundingEnvelope` (`FundingEnvelopeAction` : `stripePay`, `helloassoPay`, `helloassoStatus`, `cagnotteSettle`, `cagnotteBills`, `cagnotteCancel`, `pledgeSelection`, `pledgeStatus`, `pledgesInProgress`) depuis l'entité du site et rend la réponse, ou lève l'erreur serveur avec son statut HTTP (`readFundingEnvelopeResponse`, `readFundingEnvelopeError`). Le SDK impose le contexte de cette entité (cf. [Piège 2bis](#2bis-lenveloppe-est-scopée-à-lentité-appelante--pas-au-corps-de-la-requête)) : c'est son compte qui encaisse ; le payload n'en porte aucun |
| `useHelloAssoCheckout({ submit, onSettled })` | `start(amount, order, snapshot)` ouvre la popup pendant le clic, crée le checkout avec la commande, puis interroge `helloassoStatus` jusqu'à l'enregistrement serveur : toutes les 5 s pendant 2 min, puis toutes les 15 s, aucun minuteur page masquée (`useDocumentHidden`) ; le retour sur la page et le message de la popup vérifient aussitôt. Phases `idle → opening → waiting → checking` ; tout arrêt (« Annuler », échec signalé par la popup, attente max 20 min) passe par une dernière vérification (`checking`), bornée à 150 s et qu'on peut cesser d'attendre (« Ne plus attendre ») : l'arrêt affiche alors la référence du checkout, le serveur enregistrera le paiement s'il a eu lieu. Une vérification sans réponse en 15 s compte comme une erreur sans bloquer les suivantes. Un `start` pendant un suivi est ignoré |
| `usePaymentSettlement({ submit, onRecorded })` | `settled(résultat, snapshot)` : succès (`onRecorded`) si le serveur a enregistré, échec sinon ; `retry()` rejoue `cagnotteSettle` sur la même facture, jamais un nouveau paiement ; un enregistrement déjà en cours est signalé (`inProgress`), la référence du paiement conservée |
| `useStripeCharge({ submit, stripe, storageKey, onSettled })` | `charge(payload, snapshot)` envoie `stripePay` avec une clé de tentative (`key`, 32 caractères hexadécimaux) ; sans réponse ou sur un 5xx, phase `unconfirmed` : plus de formulaire, `verify()` rejoue la même requête à l'identique et le serveur ne débite pas deux fois sous la même clé. Une authentification forte (`requires_action`) est menée par `stripe.handleNextAction` (`stripe` = le Stripe.js de l'entité), puis la même requête règle le paiement ; un refus d'authentification est un refus, une erreur de Stripe.js une issue inconnue. Un refus (4xx, ou erreur rendue par le serveur) rend la main ; la tentative suivante a une nouvelle clé. Débit confirmé : `onSettled(résultat, snapshot)`. Avec `storageKey` (par utilisateur et par ressource), une tentative sans issue connue est gardée dans `localStorage` 24 h (fenêtre d'idempotence Stripe) et revient en « non confirmé » à la réouverture |
| `useCagnotteBills(filter)` | Factures de la cagnotte de l'entité du site (`cagnotteBills`, `filter` `attention` ou `all`) et leur portée (`scope`) : toutes pour un admin de l'entité, celles de l'utilisateur sinon ; onglet « Paiements » de `PromessesDialog`. Clé par utilisateur |
| `usePaymentChoice(choices)` | Moyen retenu : le choix de l'utilisateur s'il est encore proposé, sinon le moyen unique (état dérivé, sans effet) |

### Context/Permissions/Guards

| Hook | Rôle |
|---|---|
| `useCagnotteContext()` / `useCagnotteContextSafe()` | Accès à l'event-bus typé du `CagnotteProvider` (`requestEditMilestone`, `requestDeleteMilestone`, `requestScrollToMilestone`, + 3 `on*` listeners avec `Unsubscribe`) |
| `useCagnottePermissions(entity, data?)` | Wrapper sur `usePermissions(["cagnotte"], entity, ...)` avec mémoisation |
| `useActionGuards({ isConnected, apiClient, projectId, answerId, project? })` | Retourne `{ requireConnected(suffix), requireApiContext(ns), requireApiAacContext(ns), requireProjectEntity(ns) }` — centralise les gardes répétés dans 6+ handlers. Chacun rend `true` si le garde passe, `false` après avoir affiché son toast |

**Trois gardes, trois questions distinctes** :

1. **`requireConnected(suffix)`** — l'utilisateur est-il connecté (toast
   `ActionsSection.toasts.loginRequired.{suffix}`) ;
2. **`requireApiContext(ns)`** — `apiClient` + `projectId` + `answerId` ; sa variante
   **`requireApiAacContext(ns)`** ne teste que `apiClient` + `answerId`, un commun sans projet lié
   restant manipulable côté réponse ;
3. **`requireProjectEntity(ns)`** — l'entité `Project` du SDK est-elle en main **dès qu'un projet est
   lié** (sans projet lié : rien à exiger, le garde passe). Le contexte porte pour cela un champ
   **optionnel `project`**. Les mutations d'action (`useMarkActionDone`, `useDeleteAction`,
   `useCandidateAction`) lèvent `milestone.errors.projectMissing` sans elle ; or les droits d'action
   (auteur, contributeur) ne dépendent pas de l'entité, et sur la fiche commun elle est résolue de
   façon **asynchrone** et reste `null` quand la résolution échoue. La fiche commun appelle donc ce
   garde avant **terminer / supprimer / candidater** : le motif est dit AVANT `mutate()`, au lieu
   d'une mutation vouée à l'échec.

---

## Mutations & factories

### Pattern factory

`milestone.ts` et `action.ts` exposent chacune une factory `create*Mutation` qui wrappe `useMutationWithToast`. Exemple pour la factory action :

```ts
export function createActionMutation<TParams = void, TData = void>(
  config: ActionMutationConfig<TParams, TData>,
) {
  return function useActionMutation(ctx: ActionMutationContext) {
    const queryClient = useQueryClient();
    return useMutationWithToast<TData, TParams>({
      mutationFn: async (params) => {
        const resolved = resolveContextOrThrow(ctx, queryClient);
        return await config.action(resolved, params);
      },
      namespace: "modules/cagnotte",
      successKey: config.i18n.successKey,
      errorKey: config.i18n.errorKey,
      getSuccessParams: config.getSuccessParams
        ? (data, variables) => config.getSuccessParams!(variables, data)
        : undefined,
      invalidateQueries: config.invalidate
        ? config.invalidate(ctx)
        : [CAGNOTTE_QUERY_KEYS.FUNDING_ENVELOPE_PREFIX()],
    });
  };
}
```

Avantages :
- **Toast auto** (succès + erreur via clés i18n)
- **Invalidation auto** de la query active après succès
- **Validation du contexte** (throw si `apiClient`/`projectId` manquent)
- **Retour typé `TData`** (utilisé pour `useCreateAction` qui retourne `{ actionId }` résolu)

### Mutations exposées

**Milestone** (5) :
- `useCreateMilestone` — crée jalon des 2 côtés (`appendProjectMilestone` + `appendAnswerDepense`)
- `useEditMilestone` — sync name/description/status/targetAmount
- `useCloseMilestone` — `status: close` + `include: false`
- `useRestoreMilestone` — `status: open` + `include: true`
- `useDeleteMilestone` — refuse si financé ; supprime actions liées puis milestone et dépense

**Action** (7) — API **entity-oriented** du SDK (depuis SDK 1.0.130) :
- `useCreateAction` — via `project.action({ ... })` + `action.save()`. La méthode `project.action()` crée un draft `Action` lié au projet parent. Les contributeurs sont passés via `mentions` (liste de `username`s — le backend résout username → userId). `action.id` est peuplé automatiquement après `save()` depuis `content.id` de la réponse serveur. Retourne `{ actionId: string }`. Le jalon est **facultatif** : `milestone` n'est envoyé que si `milestoneId` est non vide. Accepte aussi `importance`, `max`, `timeSpent` ; `timeSharing`, absent du schéma de création, est écrit après `save()` par `updateField`.
- `useEditAction` — charge l'entité via `project.action({ id })`, puis : (1) `action.updateStatus()` si le statut change (tous les statuts ; le schéma d'édition du SDK ne connaît que `todo`/`done`) ; (2) assigne les diffs sur `action.data.*` (nom, crédits, tags, dates, `milestone` — `null` détache —, `importance`, `max`) ; (3) `action.save()`, puis `max` vidé (`$unset`) ; (4) contributeurs par `set_contributors`, une fois le maximum enregistré (le backend contrôle la liste contre lui) ; (5) `writeMinutes` pour `timeSpent` (entier typé, effacé à 0 : typé, un 0 serait stocké `"0"`) et `updateField` pour `timeSharing`. Les dates (ISO du mode date + heure) passent par `toIsoOrNull`. Tout effacement par chemin passe par `clearField` (`lib/clearField.ts`), qui envoie une valeur vide : le SDK retire les `null` avant de valider la requête et refuse alors `updateField(path, null)` (« Request validation failed ») ; le backend efface le champ sur une valeur vide.
- `useMarkActionDone` — charge l'entité via `project.action({ id })`, appelle `action.updateStatus("done")` (endpoint `set_status` dédié — peuple l'historique des transitions + auto-injecte `endDate` côté backend)
- `useDeleteAction` — charge l'entité via `project.action({ id })`, appelle `action.delete("delete action via cagnotte")` (guard `isAuthorOrAdmin({ checkHierarchy: true })`)
- `useCandidateAction` — charge l'entité via `project.action({ id })`, appelle `action.joinContributor()` (le userId courant est résolu côté serveur)
- `useLeaveAction` — symétrique : `action.leaveContributor()` retire l'utilisateur courant
- `useEditMilestone`, `useCloseMilestone`, `useRestoreMilestone`, `useDeleteMilestone`, `useCreateMilestone` — voir §Milestone ci-dessus

**Pourquoi entity-oriented ?** Le SDK 1.0.130 expose `Action` comme une entité à part entière. Les méthodes de l'entité (`save()`, `updateStatus()`, `joinContributor()`, `delete()`) sont type-safe et maintenues par le SDK. `actionIdResolvers.ts` (workaround historique qui refetchait l'envelope pour récupérer l'id créé) est désormais `@unused` — marqué explicitement dans le fichier.

### Context requis

```ts
MilestoneMutationContext = { api: Api | null, rawEnvelope: unknown, projectId: string, answerId: string, docs?, extraInvalidate?, projectOnly? }
ActionMutationContext    = { api: Api | null, project: Project | null, projectId: string, extraInvalidate?, onWritten?, statusSource? }
```

`extraInvalidate` : clés que l'hôte fait invalider EN PLUS de `funding-envelope` (caches qui relisent
actions ou paliers par une autre entrée, ex. `["compact"]`). Déclarées sur le contexte et non dans le
`onSuccess` de `mutate()`, que React Query saute quand l'observateur n'a plus d'abonné.
`onWritten` (actions) : appelé après chaque écriture tentée, réussie ou non (un échec peut être
partiel) ; c'est par lui que `ActionEditorDialog` sait s'il doit relire `closeInvalidate`.

`ActionMutationContext.project` est l'entité `Project` du SDK Cocolight (depuis 1.0.130), nécessaire pour accéder à `project.action()`. Récupéré et injecté par `ActionsSection` qui charge le projet courant. `ActionMutationContext.api` est passé en plus de `project` car `ResolvedActionContext` expose un `queryClient` pour les mutations composites.

---

## Forms : Zod + React Hook Form

Tous les dialogs de saisie utilisent **React Hook Form** + **`@hookform/resolvers/zod`** avec les schémas de `schemaForm.ts` :

| Schéma | Form data | Utilisé par |
|---|---|---|
| `milestoneCreateFormSchema` | `{ name, description, targetAmount }` | `CreateMilestoneDialog` |
| `milestoneEditFormSchema` | `{ name, description, targetAmount, status }` | `MilestoneEditDialog`, modal inline dans `FinanceSection` |
| `actionCreateFormSchema` | `{ name, credits, status, milestoneId, tags, contributors: SelectMemberValue[], startDate, endDate, importance?, max?, timeSpent?, timeSharing? }` | `ActionCreateDialog` |
| `actionCreateOptionalMilestoneFormSchema` | idem, `milestoneId` vide accepté (action sans jalon) | création avec sélecteur de jalon |
| `actionEditFormSchema` | `{ id, name, credits, status, milestoneId?, tags, contributors: SelectMemberValue[], startDate, endDate, importance?, max?, timeSpent?, timeSharing? }` | `ActionEditDialog` |
| `contributionFormSchema` | `{ projectId, totalAmount, financerType, financerId, allocations[], paymentMethod? }` | `CagnotteDialog` / `PaymentConfigPage` (déclaratif, validation runtime) |

**Note** : les champs `contributors` (création et édition d'action) sont de type `SelectMemberValue[]` (`{ id, type, name, username? }`) — défini par `selectMemberValueSchema` interne à `schemaForm.ts`, miroir structurel de `SelectMemberValue` dans `src/components/form/SelectMember.tsx`.

Validation cross-field via `.superRefine` (ex. `startDate ≤ endDate`).

Règles des schémas d'action : `status` parmi les six statuts visibles (`ACTION_VISIBLE_STATUSES`,
`types.ts`) ; dates en ISO 8601 (mode date + heure), lues par `parseActionDate` ; `credits` entier (le SDK refuse les décimaux) ; `max` entier ≥ 1 ou `null` (sans
limite) ; `timeSpent` entier ≥ 0. Les champs facultatifs ne sont présents que si l'hôte affiche le
bloc correspondant.

Erreurs affichées via `form.formState.errors.<field>?.message` (les messages sont des **clés i18n** résolues par `t(...)` au rendu).

---

## Composants et rendu

### Sections JSON

5 sections exposées via `schema.ts` + `SectionRenderer` :

| `type` (JSON) | Composant | Rôle |
|---|---|---|
| `actions` | `ActionsSection.tsx` | Liste détaillée des actions par milestone (CRUD complet) |
| `finance` | `FinanceSection.tsx` | Liste milestones avec progression financière + transactions |
| `actions-summary` | `ActionsSummarySection.tsx` | Carte synthèse actions (sidebar) — compteurs + contributeurs |
| `finance-summary` | `FinanceSummarySection.tsx` | Carte synthèse financement (sidebar) — totaux + financeurs |
| `cagnotte-layout` | `CagnotteLayoutSection.tsx` | Wrapper qui rend `<CagnotteProvider>` + dispose `leftSections` / `rightSections` en 2 colonnes |

Schéma commun (4 premières) : `CagnotteBaseSectionPropsSchema = { idProjet?: string, maxItems?: number = 10 }` mutualisé via `.extend()`.

Les 4 sections data-driven ont des props étendues au-delà de la base :
- `actions` : `showStatus`, `showProgress`, `showDates` (boolean, défaut `true`), `layout` (`"list" | "grid" | "timeline"`, défaut `"list"`)
- `finance` : `showProgress`, `showFundingGoal`, `showContributors` (boolean, défaut `true`) (défaut `false`), `layout` (`"cards" | "list" | "compact"`, défaut `"cards"`)
- `actions-summary` : `showKpis`, `showCharts` (boolean, défaut `true`), `charts.statusDistribution.type` (`"pie" | "bar" | "list"`), `charts.timeline.type` (`"bar" | "line" | "list"`)
- `finance-summary` : `showKpis`, `showCharts` (boolean, défaut `true`), `charts.fundingProgress.type` (`"progress" | "bar" | "list"`), `charts.amountByMilestone.type` (`"bar" | "list"`)

**Attention** : ces props étendues sont déclarées dans `schema.ts` mais leur implémentation effective dans les composants peut différer — les schémas servent principalement à la validation JSON de la config site.

### Dialogs autonomes RHF

Chaque dialog embarque son propre `useForm + zodResolver` + sa mutation. API uniforme :

```ts
interface MilestoneEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialValues: MilestoneEditFormData;
  milestoneId: string;
  mutation: UseMutationResult<void, Error, EditMilestoneParams>;
  apiErrorFallbackKey: string;
  onSuccess?: () => void;
}
```

4 dialogs autonomes :
- `CreateMilestoneDialog` (`components/sections/`)
- `MilestoneEditDialog` (`parts/`)
- `ActionCreateDialog` (`parts/`) — utilise `useCreateAction`, renvoie `{ actionId, status }` (statut ramené à `todo` / `done`) en callback `onSuccess` pour orchestrer le scroll target côté parent
- `ActionEditDialog` (`parts/`) — calcule le diff via `calculateActionDiff` avant la mutation ; si delta vide (`Object.keys(diff).length === 0`), affiche toast `"noModification"` et ferme sans appel API ; « Action modifiée » si une sous-tâche ou une capture a été enregistrée entre-temps. Modale ouverte, l'action relue (`liveAction` : créneau étiré ou déplacé, « Terminer », coche) remplace statut, tags, dates et temps dans les champs que l'utilisateur n'a pas modifiés, et devient la base du diff ; un champ modifié garde la saisie

**Une seule modale d'action** pour l'AAC, les sections cagnotte et compact. Seule la **liste des
champs** (`features?: ActionDialogFeatures`, construite par `featuresFromFields`, `types.ts`) change
d'un hôte à l'autre. Le titre et la récompense sont toujours affichés. Sans `features` : les champs de
l'ancienne modale, `DEFAULT_ACTION_FIELDS` (`contributors`, `tags`, `dates`, `status`).
Les sites sans `actionFields` (sections cagnotte, fiches AAC) gardent donc ces champs, avec deux
écarts par rapport à l'ancienne modale : `status` propose les six statuts visibles, et non plus
« À faire » / « Terminé » seulement ; en édition, la liste des contributeurs n'est plus modifiable
par un simple contributeur, seulement par l'auteur ou un admin du projet.

| Champ | Rendu | Écriture |
|---|---|---|
| `milestone` | `ActionMilestoneSelect` : « Aucun », jalons non clos, jalon actuel même clos ou introuvable ; sans ce champ, le jalon est imposé par l'hôte, ou absent si l'hôte n'en donne pas (compact) | `milestone: {milestoneId}` ou `null` (détacher) |
| `dates` | `ActionDateTimeFields` (`DateTimePicker`, date et heure, ISO) ; dates renvoyées quand le statut change (`keepDatesOnStatusChange`) | `set_date` |
| `status` | `ActionStatusSelect` : les six statuts visibles | `set_status` |
| `importance` | `ActionImportanceSelect` : aucune / basse / moyenne / urgente | `importance` |
| `tags` | `TagsInput` (30 au plus, comme le legacy ; figé en lecture seule) ; avec le tag `off`, l'avis « Masque l'action des relevés, des files et de la grille horaire. » | `tags` |
| `contributors` | `SelectMember` : assignation (création ; en édition, auteur de l'action ou admin du projet) | `mentions` à la création ; ensuite `set_contributors` avec les seuls ajouts et retraits du formulaire, appliqués à la liste relue (une candidature arrivée entre-temps reste) ; un refus (maximum) est une erreur |
| `max` | champ entier dans l'en-tête de la section des personnes, vide = sans limite (`maxReadOnly`) | `max`, ou `$unset` |
| `timeSpent` | `ActionTimeSpentFields` : minutes (lecture seule si `timeSpentFromSubtasks`, qui affiche alors `subtasksMinutes`) + « Chacun a passé ce temps », affiché seulement sans sous-tâche et avec au moins deux contributeurs (la valeur enregistrée reste). Sans sous-tâche, un temps vide prend la durée des dates (`minutesBetween`), recalculée tant qu'elle n'a pas été retouchée, et à la clôture si le temps est encore vide | `timeSpent` (int), `timeSharing` |
| `subtasks` | `ActionSubtasksList` : progression, cocher, ajouter, renommer, minutes, supprimer ; Entrée enchaîne libellé → minutes → ajout, comme le legacy. Les minutes d'une nouvelle sous-tâche sont préremplies à 15 (`DEFAULT_SUBTASK_MINUTES`) ; vidées, elles valent zéro. En édition (`ActionSubtasksBlock`), chaque geste est enregistré aussitôt, et une action terminée n'accepte plus d'ajout (« Impossible d'ajouter des sous-tâches sur une action terminée. ») ; sans droit de modifier, « Participer » (`canJoin` : `canCandidateAction`) rejoint l'action, qui, relue, donne le droit. En création, la liste reste locale et part après la création | `tasks[]` par chemin (voir ci-dessous) |
| `candidatures` | `ActionCandidaturesBlock` (en édition) : noms, « Candidater · n crédits » / « Se retirer » ; pour l'auteur ou l'admin (`canManageActionContributors`), un × sur chaque autre contributeur le retire aussitôt (et du sélecteur `contributors`) ; compte `n/max` et badge Ouvert / Complet / Fermé (`CandidatureBadge`) dans l'en-tête | `set_contributors` (`joinContributor` / `leaveContributor` pour soi ; `contributor` + `participate: 0` pour un autre, `useRemoveActionContributor`) |
| `captures` | `ActionCapturesSection` (en édition) : vignettes, collage (Ctrl+V) dans la modale, dépôt, sélection, retrait confirmé ; à la création, une ligne d'aide | `add_image_media` / `media` / `delete_media` (costum), par `action.addCaptures` / `getCaptures` / `deleteCapture` du SDK |
| `comments` | `ActionCommentsSection` (en édition) : le fil de l'action du module comment (`CommentThread`), chargé en différé. À la création, `ActionCommentDraftsSection` : le composer du fil range chaque message (texte, mentions, images téléversées sous l'auteur) dans une liste « à publier », chaque brouillon se retire ; un texte tapé mais pas ajouté bloque la création | `/co2/comment/*` (module comment, doc/38). À la création, après `save()` et les sous-tâches, un par un dans l'ordre (`action.comment(buildCommentPayload(…)).save()`) ; un refus arrête les suivants sans annuler la création : avertissement, et les restants, fusionnés (`mergeDrafts`), sont garés sous `REFUSED_DRAFT` pour le fil de l'action |

**Sections**, dans l'ordre de la fiche legacy, chacune rendue par `ActionSection` (titre, icône,
contenu à droite de l'en-tête, corps) et seulement si l'un de ses champs est actif :
1. le **titre**, en grand champ ;
2. **Suivi** : statut, jalon, priorité (une grille de 1 à 3 colonnes, `sectionGridClass`), puis les tags ;
3. **Quand et pour combien** : début, échéance, récompense (« Récompense » seule sans `dates`) ;
4. **Avancement** : sous-tâches puis temps passé ;
5. **Candidatures** en édition (`n/max`, champ « max » et badge dans l'en-tête ; liste et bouton ;
   assignation pour l'admin), **Contributeurs** en création (maximum et assignation) ;
6. **Captures** puis **Commentaires** en édition ; **Commentaires** à publier en création. Toujours
   hors du `<form>` (voir ci-dessous).

**Captures** (`captures`, opt-in), comme la fiche compact legacy. Images rattachées à l'action
(`actions.media.images` et `documents`), lues par `action.getCaptures()` (clé `ACTION_CAPTURES`) ;
le serveur rend des chemins relatifs à lui (`/upload/…`), lus contre `VITE_BASE_URL_BACKEND`
(`captureUrl`, `useActionCaptures`).
Ajout : coller (Ctrl+V) n'importe où dans la modale, déposer ou choisir des fichiers png, jpeg, webp
ou gif. Une image dépassant 1920 px de large ou 1,5 Mo, ou au format gif, est réduite et réencodée en
WebP 0,9 (repli JPEG sur fond blanc, sans quoi la transparence vire au noir) : `lib/imageCapture.ts`.
Dans un dépôt mêlé, les autres fichiers sont écartés et signalés. L'envoi se fait image par image
(`useAddActionCapture`). Retrait : « × » puis confirmation (`useDeleteActionCapture`). Seules les
captures sont relues, pas les caches de l'hôte. Droits : `canEdit` (auteur, contributeur, admin du
projet), comme le backend, qui les contrôle depuis le 26/10 (`actionForMediaWrite`, costum
`ActionAction.php` : utilisateur de la session seul, document de CETTE action pour le retrait, type
lu dans le contenu, 10 Mo au plus). La lecture (`media`) est réservée aux personnes de l'action et à
qui voit son parent (public, ou élément privé visible : `canSeeActionMedia`) ; sinon, listes vides.
Un collage déjà pris par l'éditeur du fil (`defaultPrevented`)
ou fait dans sa zone (`[data-action-comments]`) n'est pas une capture. Un collage hors de la modale
non plus : l'écouteur est posé sur `document`, mais seule une cible dans la modale de la section
(`[role="dialog"]`) est retenue. Accosté dans compact, l'éditeur laisse actives les fenêtres
voisines (journée, calendrier, « À payer ») : une image collée là reste à sa cible, sans être
envoyée sur l'action ouverte.

**Commentaires** (`comments`, opt-in). La section monte `CommentThread` sur l'entité `Action`
déjà chargée par la modale (`entity`), avec le projet pour la recherche des mentions (`scopeEntity` :
`searchMembers` refuse les actions). Écrire suit `perms.canCreateActionInProject` (admin ou
contributeur du projet), l'équivalent du `canParticipate` du legacy : un membre commente même quand la
modale est en lecture seule ; les autres lisent. Trois règles d'hôte :
- le fil est **hors du `<form>`** des champs (« Enregistrer » le vise par l'attribut `form`) : ses
  boutons sans `type`, et ses formulaires dont le submit traverse les portails React, n'enregistrent
  pas l'action ;
- **Échap** dans l'éditeur ou une mention (`[data-comment-escape]`) ne ferme pas la modale
  (`preventCloseOnInlineEscape`, `actionFields/layout.ts`) ;
- **chargement différé** : `actionCommentThreadChunk.ts` (`lazy` de `vite-preload`) charge
  `ActionCommentThread.tsx`, qui importe `@/modules/comment` (comme `ActionCommentDrafts.tsx` à la
  création ; ailleurs, le module s'importe en différé) ; un test de graphe
  (`ActionEditorDialog.chargement.test.ts`) garde la modale sans import statique du module.
Limites : « Copier le lien » d'un message ne rouvre pas la modale ; pas de temps réel (fil relu après
30 s, et après chaque écriture).

À la **création** (`ActionCommentDraftsSection`), l'action n'existe pas encore : le composer du fil
(mise en forme, mentions cherchées dans le projet, images) range chaque message dans une liste « à
publier », dont chaque brouillon se retire. Les images se téléversent au choix, sous l'auteur, comme
dans le fil ; `Comment::insert` les range ensuite dans le message. Un texte tapé mais pas ajouté
bloque « Créer » (« Un commentaire est en cours de saisie : ajoutez-le ou effacez-le. »). Mêmes
règles d'hôte qu'en édition : hors du `<form>` (« Créer » le vise par `form`), Échap gardé, et
chargement différé par `actionCommentDraftsChunk.ts`, qui charge `ActionCommentDrafts.tsx`. La
création les publie ensuite (voir « À la création » plus bas).

**Garde de clôture** (`closingGuard`, désactivée par défaut ; compact : `actionEditor.closingGuard`,
AAC et sections : `cagnotteModuleConfig.actionClosingGuard`). Comme la fiche compact legacy, un statut
qui **devient** « À tester » ou « Terminé » (ou choisi tel à la création) exige une échéance et du
temps déclaré (somme des sous-tâches cochées, sinon temps saisi) : « Renseignez la date de fin avant
de terminer cette tâche : elle datera la clôture. » / « Renseignez le temps passé avant de terminer
cette tâche. », sur leurs champs (en erreur générale sans champ de temps affiché). Règle pure
`lib/actionClosingGuard.ts` : une exigence ne vaut que si la modale affiche de quoi la remplir.

**Clôture par l'hôte** (`completeAction`). Un hôte peut remplacer `set_status` « done » par sa propre
clôture : `useEditAction` l'appelle en dernier, après les champs et le temps passé. À la création,
`useCreateAction` crée l'action « à faire » puis l'appelle en dernier, après les sous-tâches et les
commentaires. Un refus n'annule pas la création : avertissement « L'action est créée, mais n'a pas pu
être terminée » avec le motif (`notCompleted`), et `onCreated` reçoit « à faire ». Compact y branche
`/costum/compact/done` (`useCompleteAction`) : crédits répartis et versés au portefeuille du contexte,
notification du jalon, refus `noTime` / `alreadyDone` / `forbidden` affiché dans la modale (message de
`actions.error_<code>`), « +N crédits » en toast — comme « Terminer » sur une ligne. Les autres
statuts passent toujours par `set_status`. En retour, « Terminer » refusé faute de temps
(`noTime`) ouvre la vue « Avancement » de l'action (voir ci-dessous).

**Date de la clôture** (hôte compact, `statusSource="compact"`). Comme le legacy, « À tester » et
« Terminé » se datent sur l'échéance quand elle est passée (`closingDeclarationAt`,
`lib/actionClosingGuard.ts` : à moins d'un an, sinon le serveur date à maintenant) : une tâche travaillée
hier et close aujourd'hui compte pour hier dans le relevé de la journée. `ActionEditDialog` passe alors
`statusAt` à `useEditAction`, qui le donne à `set_status` (`action.updateStatus(status, { at })`) ou à la
clôture de l'hôte (`completeAction(id, { at })`) ; à la création, seule la clôture de l'hôte le reçoit.
`statusSource="compact"` (prop d'`ActionEditorDialog`, reprise par `ActionMutationContext.statusSource`)
ajoute aussi `source=compact` à `set_status` : les dates de l'action restent (la grille de « Ma journée »
planifie). L'AAC et les sections ne le passent pas : leurs clôtures restent datées à maintenant.

**Vue « Avancement de la tâche »** (`initialView: "progress"`), comme la fiche compact legacy : la modale
s'ouvre réduite à ce qui sert à déclarer du temps — statut, dates, sous-tâches, temps et partage —, avec le
nom de l'action en titre sous le surtitre « Avancement de la tâche ». Champ du titre,
jalon, priorité, tags, récompense, candidatures, captures, commentaires et « Supprimer » sont masqués ;
« Fiche complète » (en-tête) les montre sans recharger, les valeurs restant dans le formulaire. Une
erreur sur un champ masqué rouvre la fiche complète ; sans section Avancement (ni `subtasks` ni
`timeSpent`), la fiche complète s'ouvre d'emblée. À l'ouverture, la section défile et le temps prend le
focus. Compact l'ouvre depuis ses listes (`CompactModal.view`, doc/05).

**Tags d'état.** Le backend range `totest`, `next` et `discuter` dans les tags (`set_status`). Quand
`status` et `tags` sont actifs tous les deux, le champ Tags ne montre que les tags libres
(`withoutStatusTags`), écarte un tag d'état tapé, et l'enregistrement repose le tag du statut
choisi (`mergeStatusTags`) : éditer les tags n'efface pas un statut, et n'en crée pas. Statut et
tags libres inchangés : tags d'origine tels quels.

**Sous-tâches** (`useActionTasks`, `lib/actionTasks.ts`) : format de la fiche legacy, `{taskId (uniqid),
task, createdAt, userId, checked, timeSpent, checkedAt, checkedUserId}`, écrit par `action.updateField()`
(jamais `/co2/action/editaction`, sans contrôle d'accès). Chaque opération relit l'action et situe la
sous-tâche par son `taskId` (chemin `tasks.<i>`, suppression par `pull`). Une coche ou des minutes
modifiées réalignent `timeSpent` sur la somme des sous-tâches cochées (comme le legacy) ; retirer une
sous-tâche non cochée garde le temps. La **première** sous-tâche ajoutée en édition efface un temps
saisi à la main, comme à la création : la modale passe alors le temps en lecture seule sur la somme des
cochées (0), et le serveur ne doit pas garder l'ancien temps, que compact/done, les heures et « À
tester » compteraient encore — le backend ne lit `timeSpent` qu'en l'absence de sous-tâche cochée. Il
n'est pas converti en sous-tâche cochée : le temps de l'action se partage entre ses contributeurs
(`timeSharing`), celui d'une sous-tâche irait à qui l'ajoute (`checkedUserId`). Une coche déjà posée (relue) n'est pas réécrite : la première fait
foi, son auteur et sa date restent. Cocher écrit `checkedAt` et `checkedUserId`, puis `checked: true` en
dernier ; décocher écrit `checked: false` en premier : un échec en route laisse une sous-tâche non
cochée, jamais cochée sans date. `tasks` stocké en objet (ancien format) : bloc en lecture seule.
Deux pièges du backend (`UpdatePathValuedAction`, PHP 7.4) : après `setType`, toute valeur `== "true"`
devient `true`, or `0 == "true"` — des minutes nulles ne partent jamais typées (omises à l'ajout,
effacées ensuite) ; `checked` passe toujours par `setType: "boolean"`, sans quoi `"false"` compterait
comme cochée (`!empty`).

À la **création**, le schéma de création ignore `tasks`. Les sous-tâches saisies
(`applyTaskOperationLocally`) sont donc ajoutées une à une après `save()`, par le même `$push` qu'en
édition (`pushTask`). Une sous-tâche cochée porte aussi `checkedAt` et `checkedUserId`. Dès qu'il y a
une sous-tâche, le temps passé est en lecture seule (le temps saisi à la main est abandonné), et
`timeSpent` part égal à la somme des cochées. Un refus n'annule pas la création, qui créerait un
doublon si on la refaisait : il arrête les sous-tâches suivantes. `useCreateAction` renvoie alors
`subtasksNotSaved`, et un avertissement invite à les ajouter en modifiant l'action.

Les **commentaires** saisis partent ensuite, un par un et dans l'ordre :
`action.comment(buildCommentPayload(…))` puis `save()`. `buildCommentPayload` et la clé du brouillon
viennent du module comment, importés en différé par leur fichier (`lib/commentPayload.ts`,
`constants/queryKeys.ts`) : importer en différé l'entrée complète ôterait sa façade à la modale de
l'espace (`SpaceModal`, preflight `lazy-entry-facades`). Comme pour les
sous-tâches, un refus arrête les suivants sans annuler la création : `useCreateAction` renvoie
`commentsNotPosted`, et un avertissement s'affiche. Ces commentaires sont fusionnés en un seul
brouillon (`mergeDrafts`, `lib/actionCommentDrafts.ts`), garé sous `REFUSED_DRAFT` (doc/38) : le fil
de l'action le remet dans son composer à l'ouverture, tant que le cache le garde (5 min, perdu au
rechargement).

**Candidatures** : le backend fait respecter `max` (et `min` au retrait) et répond alors
`{success: false, content}` sans erreur HTTP ; `useCandidateAction` / `useLeaveAction` en font une
erreur (toast avec le message du backend).

Autres props : `ActionEditDialog` accepte `readOnly` (consultation : champs figés, avis, pas de bouton
d'enregistrement), `creditsReadOnly`, `context` (`ActionContextLine` : projet · jalon, auteur, date),
`onDelete` (bouton « Supprimer », confirmation à la charge de l'hôte), et les données des blocs
enregistrés aussitôt, hors formulaire : `subtasks` (`{tasksValue, userId, canEdit}`) et `candidatures`
(`{status, credits, max, contributors, people?, canCandidate, canLeave}`).
`ActionCreateDialog` accepte
`creditsReadOnly`, `maxReadOnly`, `defaultCredits` (défaut 0), `context`, `userId` (auteur des
sous-tâches saisies) et `defaultContributors` (contributeurs proposés, avec le champ `contributors`) ;
elle se ferme une fois l'action créée. Dans les deux modales, Échap dans une
saisie `data-inline-edit` l'annule sans fermer la modale.
`CreateMilestoneDialog` accepte `projectOnly` (pas de montant ni d'`answerId`) et `extraInvalidate` ;
`MilestoneEditDialog`, `showTargetAmount` (défaut `true`).

### Éditeurs autonomes (action, jalon)

`components/editors/` — des modales qu'un hôte ouvre avec des **identifiants**, sans câblage :

```tsx
<ActionEditorDialog open onOpenChange projectId actionId? defaultMilestoneId? defaultContributors? features? extraInvalidate? closeInvalidate? people? onCreated? onDeleted? closingGuard? completeAction? statusSource? initialView? />
<MilestoneEditorDialog open onOpenChange projectId milestoneId? extraInvalidate? onSaved? />
```

- **Ce qu'elles résolvent** : l'entité projet (`useProjectEntity`, via `me.project` pour `isAdmin()`),
  l'action complète (`useActionEntity`), les jalons (`readProjectMilestoneOptions`), les droits
  (calculateur `cagnotte`) et, pour un jalon, le mode : projet lié à une réponse AAP
  (`project.serverData.answer`) → double écriture, dépenses relues par `useAnswerDepensesDocument` ;
  sinon `projectOnly`, sans montant.
- **Instantané du formulaire** : le formulaire n'est monté qu'une fois l'action chargée et fige son
  état initial (`useState(() => …)`) ; un rechargement de l'action pendant la saisie ne l'efface pas.
  Les contributeurs proposés à la création (`defaultContributors`) sont lus à l'ouverture, de même.
  Les droits, eux, se calculent sur l'action courante.
- **Droits** : lecture seule si `!canEditAction` ; « Supprimer » si `canDeleteAction` ; récompense et
  maximum modifiables par l'admin (`canEditActionCredits`, `canEditActionMax`) ; sélecteur de
  contributeurs et retrait d'un autre contributeur, en édition, à l'auteur et à l'admin
  (`canManageActionContributors`), pas à un simple contributeur (`set_contributors` remplace la
  liste, et le backend ne contrôle aucun droit) ; sous-tâches modifiables avec `canEditAction` ;
  candidatures : `canCandidateAction` / `canLeaveAction` ; jalon : `canCreateMilestone` /
  `canEditMilestone`.
- **`set_contributors` pour un autre que soi passe par l'endpoint du SDK**
  (`api.endpointApi.costumProjectActionRequestSetContributors`, `setContributors` dans
  `mutations/action.ts`), pas par l'entité : `Action.updateContributors()` et
  `leaveContributor(id)` exigent un admin du projet parent et refuseraient l'auteur. Le contrôle
  « auteur ou admin » est donc celui du site (`canManageActionContributors`).
- **Blocs vivants** : en édition, `subtasks` et `candidatures` (props `subtasks` / `candidatures` de
  `ActionEditDialog`) se rendent sur l'action relue après chaque écriture (`ACTION_ENTITY_PREFIX`).
  À la création, les sous-tâches forment une liste locale ; les candidatures n'existent qu'en édition.
- **Création** : jalon facultatif avec `milestone`, sinon `defaultMilestoneId` ; contributeurs
  proposés par `defaultContributors` (avec le champ `contributors`) ; récompense par défaut 1 (défaut
  backend) ; sous-tâches saisies ajoutées après la création, avec `perms.currentUserId` pour auteur ;
  `onCreated({actionId, status})`, puis la modale se ferme.
- **Invalidations** : `extraInvalidate` de l'hôte + l'action (`ACTION_ENTITY_PREFIX`) ; pour un jalon,
  + l'entité projet (`PROJECT_ENTITY_PREFIX`) et les dépenses de la réponse liée. `closeInvalidate`
  (action) : caches de l'hôte relus **une fois**, quand la modale se ferme (enregistrer, supprimer et
  créer ferment aussi) ou passe à une autre action, et seulement si elle a écrit (`onWritten`). Pour
  un hôte coûteux à relire : compact y passe `["compact"]`, une dizaine de requêtes, qu'une coche,
  une candidature ou une ligne relisaient sinon à chaque clic.
- **Hôtes** et liste des champs :

  | Hôte | Composant | Champs |
  |---|---|---|
  | compact | `CompactActionDialogs` (activé par `actionEditor`) ; la création propose le jalon et la personne filtrés | `compactDashboard.props.actionEditor.fields`, défaut `milestone` + `dates` + `contributors` |
  | AAC (fiche d'un commun) | `CommunActionDialogs` | `cagnotteModuleConfig.actionFields` (`useActionEditorFields`), défaut `DEFAULT_ACTION_FIELDS` |
  | sections `actions` | `ActionsSection` | idem |

  Les droits se calculent sur le projet, comme le contrôle du SDK : sur l'AAC, le déposant du
  commun (`ownerIds`) qui n'est ni admin du projet lié, ni auteur, ni contributeur de l'action la
  voit en lecture seule (le SDK refusait de toute façon l'enregistrement).

### Parts présentationnels

Sans state interne, callbacks remontés au parent :

| Composant | Rôle |
|---|---|
| `parts/MilestoneCard.tsx` | Rendu d'une carte milestone open : titre, stats, boutons admin, sections collapsibles actions/done. ~30 props (perms, loading IDs, refs, handlers) |
| `parts/ClosedMilestonesSection.tsx` | Section repliable des milestones clôturés (avec bouton `restore`) |
| `parts/badges.tsx` | `MilestoneStatusBadge`, `ActionStatusBadge`, `ContributorsAvatars` |
| `MilestoneManageActions.tsx` | Trio boutons admin (edit/close/restore/delete) avec spinners |

Parts des pages de paiement (`components/parts/`), partagés par `PaymentConfigPage` et `PledgePaymentPage` :

| Composant | Rôle |
|---|---|
| `CagnotteOrganizationPicker.tsx` | `PaymentConfigPage` seulement. Organisations dont l'utilisateur est admin validé (`useUserAdminOrganizationsQuery`) ; si la sienne n'existe pas, « Créer une organisation » ouvre `ContributorOrganizationModal`. L'organisation créée est choisie aussitôt, sans attendre la relecture de la liste. Son créateur en est admin (`Aap::canActAsFinancer` refuse tout autre financeur), elle naît hors du costum du site (`ambientCostum: false`) pour ne pas entrer dans ses annuaires, et les homonymes sont vérifiés sur tout le réseau, comme dans le formulaire standard ([doc/28](28-module-formengine.md) § « Détection de doublons à la création ») : si l'organisation existe, sa fiche s'ouvre dans un nouvel onglet, où demander à en devenir admin |
| `PaymentMethodPicker.tsx` | Choix du moyen parmi `availablePaymentChoices` ; squelette au chargement, message si l'entité n'en a configuré aucun |
| `HelloAssoWaitingScreen.tsx` | Attente du checkout HelloAsso ; pendant la dernière vérification (`checking`), « Ne plus attendre » arrête le suivi sans conclure |
| `CagnottePaymentsPanel.tsx` | Onglet « Paiements » de « Mes promesses de financement » (`PromessesDialog`) : sous-onglets « À rapprocher » (encaissés sans enregistrement abouti) et « Historique », « Réessayer l'enregistrement » (`cagnotteSettle`). Un admin de l'entité du site voit tous les paiements de la cagnotte (colonne Payeur), un contributeur les siens. Consultation et reprise seulement |
| `PaymentRecordingScreen.tsx` | Paiement sans issue confirmée, sans formulaire de paiement. `variant="unrecorded"` (défaut) : encaissé mais non enregistré — référence prestataire, erreur serveur ou enregistrement déjà en cours, et « Réessayer » (`cagnotteSettle`). `variant="unconfirmed"` : débit Stripe sans réponse — « Vérifier le paiement » rejoue la même requête (`useStripeCharge.verify`) |
| `HelloAssoInfo.tsx` | Rappel du déroulé d'un paiement HelloAsso |

### `PiggyBankHeaderButton`

Composant header (`components/PiggyBankHeaderButton.tsx`), **rendu par les headers via un wrapper
lazy** — `src/components/layout/header/CagnotteHeaderButtons.tsx`, qui exporte
`PiggyBankHeaderButton` et `PledgeHeaderButton` sur le modèle de `NotificationBell` :

> Les headers sont eux-mêmes des chunks `lazy()` préchargés sur **chaque** page. Un import statique
> depuis un header y embarquait la fermeture complète du module cagnotte (`CagnotteDialog` et ses
> parts, adaptateur, permissions, bundles i18n… ~35 fichiers) pour **tous** les sites, y compris ceux
> qui n'activent ni `piggyBank` ni `pledge` : le `&&` du header n'empêche pas un import statique
> d'être téléchargé, parsé et exécuté. Avec le wrapper, le chunk cagnotte n'est chargé **que** si
> `header.utilities.piggyBank` / `.pledge` est activé, et **après hydratation** (gate `useHydrated` —
> les deux boutons sont member-only et n'ont rien à rendre au SSR, ce qui rend le `ClientOnly` d'avant
> inutile).

Comportement du bouton lui-même :

- Lit `entity.serverData.preferences.projectModalId` via `useReactiveProperty` (réactif aux mutations live)
- Consomme `useFundingEnvelope(projectModalId)` — partage le cache React Query avec `CagnotteDialog` (0 fetch supplémentaire à l'ouverture). En type `aac`, l'enveloppe et la modale (`openContext.envelopeForm`) lisent le formulaire de l'annuaire (`useSiteEnvelopeForm`), comme `PledgeHeaderButton` : les deux boutons partagent une seule lecture
- Affiche le montant `targetProject.totalFinancement` en temps réel (PiggyBank icon + montant en €)
- Masqué si `me?.id` est nul (feature member-only, évite d'afficher "0 €" pour les anonymes)
- Ouvre `<CagnotteDialog>` au clic avec `defaultResourceId` pré-sélectionné

### `PledgeHeaderButton` et « Mes promesses de financement »

`PledgeHeaderButton` (même wrapper lazy) est visible pour tout utilisateur connecté ; il affiche le reste
à régler de ses promesses (`totalARegler`) quand il y en a un. Il ouvre `PromessesDialog`, en deux onglets :

- « Promesses à régler » : promesses groupées par ressource ou par financeur, « Payer ma sélection »
  (`PledgePaymentPage`) ;
- « Paiements » (`parts/CagnottePaymentsPanel.tsx`) : factures `cagnotteBills`, « À rapprocher » et
  « Historique ». Un admin de l'entité du site voit tous les paiements de la cagnotte, un contributeur
  les siens (`scope: "mine"`, sans colonne Payeur).

La modale s'ouvre sur les paiements quand il n'y a rien à régler.

Avec `cagnotteModuleConfig.pledgeRetraction: true`, une promesse **sans aucun versement** porte un
bouton « Retirer » (`Pledge.retractable`, posé par `computePledgesFromResources` avec
`isRetractablePledgeLine`). La confirmation (`RetractPledgeDialog`) vise la ligne par sa `finkey` et la
clé de sa dépense (`cleDepense` : `depenseKey`, à défaut la position `depenseIndex`, qui vaut clé dans l'enveloppe). Une
promesse retirée quitte la liste et la sélection aussitôt ; `onRetracted` laisse l'hôte relire ses
propres données (`CagnotteDialog` y branche son `onRefresh`).

**Réservation dès la sélection** (même clé). Cocher une promesse la réserve côté serveur
(`usePledgeSelectionHold` → action `pledgeSelection`), au nom de l'onglet (`getPledgeHolder`). Partout
ailleurs — autres onglets, autres comptes, fiche commun —, elle s'affiche « Paiement en cours », et son
retrait est refusé à tous, payeur compris. Dans la modale qui l'a cochée, la ligne reste cochée, sans
« Retirer » ; avant d'ouvrir une confirmation de retrait, la modale envoie la sélection en attente
(`flush`), pour qu'une décoche récente soit levée côté serveur.

La sélection complète de l'onglet part à chaque changement (300 ms), même si la page est masquée juste
après, et se vide à la fermeture. Rien ne part tant qu'elle reste celle déjà envoyée : ouvrir et fermer la
modale sans rien cocher n'envoie rien. Les envois de l'onglet partent l'un après l'autre : une levée ne
peut pas être doublée par une sélection encore en vol. Elle est renouvelée toutes les 5 min tant que la modale est ouverte et la
page visible ; masquée, plus aucun minuteur, et la sélection repart une fois au retour. Une réservation non
renouvelée expire au bout de 15 min ; Mongo la purge une heure plus tard (index TTL sur `purgeAt`).
Un onglet ne lève que ses propres réservations : un second onglet du même compte ne touche pas à la
sélection du premier, et une promesse déjà réservée par un autre onglet lui est refusée. Une promesse
refusée (`heldByOther`, `paymentInProgress`, `retracted`, `notAllowed` ; une raison inconnue compte comme
`paymentInProgress`) est décochée, sa case désactivée, avec la pastille « Paiement en cours », « Promesse retirée »
ou « Non autorisée ».

Une promesse déjà en paiement arrive désactivée et sort du « tout cocher ». L'hôte la lit dans
l'enveloppe (`Pledge.paymentInProgress`, par `readPledgesLockedForSelection`), puis la modale relit les
paiements en cours tant qu'elle est ouverte (`usePledgesInProgress`). Chaque changement de sélection les fait
relire dans l'onglet, et prévient les autres onglets du navigateur (`notifyPledgeChange`).

Les promesses viennent de l'enveloppe de l'entité du site. En type `aac`, `getFormData` y lit le
formulaire de l'annuaire (`useSiteEnvelopeForm` : `config.aac.formId`), pas le premier de l'hôte. Les
projets de l'organisation (`useOrganizationProjectsWithAnswers`) ne sont chargés qu'en type `standard`
(`selectorType: "project"`), le seul où l'adaptateur s'en sert ; `CagnotteDialog` suit la même règle.

### `CagnotteDialog` — parts supplémentaires

En plus des 4 parts documentés, `components/parts/` contient :
- `CagnotteContributeButton.tsx` — bouton "Contribuer" (standalone)
- `CagnotteResourceProgressCard.tsx` — carte de progression d'un projet sélectionné

**Un seul calcul de « financé / cible » dans la modale.** Le sélecteur de ressource affiche ces deux
montants via `buildFundingByResourceId(resources)` (`lib/resourceFundingTotals.ts`), qui les somme sur
les **items ouverts** de chaque ressource avec `computeResourceFundingTotals` — exactement la source
de la carte de progression et du plafond de contribution (`remainingAmount`). Lire ici les agrégats
bruts (`resourceFinancedAmount` / `resourceTotalAmount`) faisait afficher **deux chiffres différents
pour la même ressource** entre la liste déroulante et la carte (C10).

---

## Permissions

Le module enregistre un namespace `cagnotte` via `register.ts` (side-effect). 14 permissions calculées dans `calculators/cagnotte.ts` :

| Permission | Règle |
|---|---|
| `canContribute` | connecté (`isConnected`) + `projectId` non vide + `hasActiveMilestones === true` (passé via `data`) |
| `canCreateMilestone` | admin du projet |
| `canEditMilestone(m)` | admin + milestone non `close` (statut `open` ou `done`) |
| `canCloseMilestone(m)` | admin + milestone en statut `open` exactement |
| `canRestoreMilestone(m)` | admin + milestone en statut `close` exactement |
| `canDeleteMilestone(m)` | admin + `m.hasTransactions !== true` |
| `canCreateAction(m)` | admin + milestone non `close` |
| `canCreateActionInProject` | admin OU membre du projet (`entity.isContributor()`), sans jalon requis — même garde que le SDK (`Project.action()`) |
| `canEditActionCredits` | admin (récompense de l'action) |
| `canEditActionMax` | admin (nombre maximum de contributeurs) |
| `canEditAction(a)` | si `a.status === "done"` : admin uniquement ; sinon : admin OU **auteur** (`a.authorId`) OU contributeur (`a.contributorIds.includes(currentUserId)`) |
| `canMarkActionDone(a)` | (admin OU **auteur** OU contributeur) + `a.status === "todo"` |
| `canDeleteAction(a)` | si `a.status === "done"` : admin uniquement ; sinon : admin OU **auteur** (`a.authorId`) — les contributeurs assignés, non (supprimer est plus fort que corriger ; aligné sur le garde backend `Action.delete()`, `isAuthorOrAdmin`) |
| `canCandidateAction(a)` | `currentUserId` non vide + `a.status === "todo"` + pas déjà contributeur + `a.max` absent ou non atteint (`contributorIds.length < max`) |
| `canLeaveAction(a)` | contributeur de l'action + `a.status === "todo"` |
| `canManageActionContributors(a)` | ajouter ou retirer d'autres contributeurs : si `a.status === "done"` : admin uniquement ; sinon admin OU **auteur** — pas un contributeur assigné, qui se retire lui-même (`canLeaveAction`) |

**Candidater et se retirer depuis les listes.** Les cartes d'action (`MilestoneCard` côté cagnotte,
`ActionRowButtons` côté fiche AAC) affichent « Candidater » (`canCandidateAction`) et « Se retirer »
(`canLeaveAction`) ; les deux passent par `set_contributors` (`joinContributor` / `leaveContributor`),
qui refuse sans erreur HTTP un maximum dépassé ou un minimum non atteint (toast d'échec). Sur les sites
sans `actionFields`, la modale n'a pas le bloc `candidatures` et son sélecteur de contributeurs est
réservé à l'auteur et aux admins : le bouton de la carte est le seul moyen, pour un simple contributeur,
de quitter une action.

Métadonnées exposées : `isConnected`, `isAdmin`, `isContributor`, `currentUserId`.

**« admin » = admin de l'entité passée OU porteur déclaré de la ressource.**
`data.ownerIds` (optionnel, vide par défaut) liste les ids qui font autorité sur CETTE
ressource : `isAdmin = entity.isAdmin() || ownerIds.includes(currentUserId)`. Les 15 permissions
en dérivent, gardes d'état comprises (un palier `close` reste figé, un palier financé reste
indestructible). Voir [Pièges connus](#pièges-connus) §4 pour le pourquoi.

**Un droit d'action ne dit rien de la DISPONIBILITÉ du contexte.** `canEditAction`, `canDeleteAction`,
`canMarkActionDone`, `canCandidateAction` et `canLeaveAction` ne dépendent que de l'auteur, des
contributeurs, du maximum et du statut : ils restent accordés même quand l'entité `Project` n'est pas (encore) résolue. C'est voulu —
les afficher grisés en attendant une résolution asynchrone serait un cul-de-sac. La disponibilité est
vérifiée **au clic**, par `requireProjectEntity` (cf. [Context/Permissions/Guards](#contextpermissionsguards)).

**Barre de gestion d'un palier** : les cartes affichent la barre `MilestoneManageActions` dès qu'**UN**
des trois droits est acquis — `canEditMilestone`, `canDeleteMilestone` ou `canRestoreMilestone` — et
passent `canRestore = canRestoreMilestone(status)`. Conséquence directe de la table ci-dessus :
un palier **clos ET financé** n'est ni éditable ni supprimable, mais reste **restaurable**.

**Retrait d'une promesse** (hors calculateur, clé `cagnotteModuleConfig.pledgeRetraction`). Le serveur
(`Aap::deleteFinancerEngagement`) fait foi :
- **qui** : le financeur (lui-même, admin de l'organisation financeuse, super-admin), le porteur du
  commun (auteur de la réponse) ou un admin du projet lié ou de son organisation parente ;
- **quoi** : une ligne qui ne porte aucun argent — ni versement (même partiel ou en attente de
  validation), ni marqueur legacy (`fundingType: prepaid`, `status` autre que `pending`,
  `payment_method`, `method`, `transactionId`, `bill`, `ref`) —, qui n'est pas doublée par un
  cofinancement (`iscofinancementftl`, `tlid`), et sans paiement en cours, celui du demandeur compris
  (`CagnottePayment::pledgeLock`) : réservation active, ou facture ouverte (en attente, en règlement
  ou à rapprocher ; le serveur règle d'abord celles qui peuvent l'être). Le payeur décoche sa promesse
  avant de la retirer ;
- **comment** : par sa `finkey` et son financeur, sans repli sur une autre ligne.

`isRetractablePledgeLine` reprend la règle sur les données pour n'afficher le bouton que là où le
serveur l'accepterait.

**Paiement en cours.** `getFormData` annonce EXACTEMENT ce qui bloque un retrait :
`paymentsInProgress: { <answerId>: { pledges: [{ finkey, kind: hold|bill, mine, until }], depenses } }`
(`CagnottePayment::paymentsInProgress`). Les réservations actives et les factures ouvertes y figurent,
sauf une facture HelloAsso vérifiée sans paiement après l'expiration de son lien (15 min) : elle ne
bloque plus, mais garde sa fenêtre de règlement. Avant la lecture, au plus 2 factures en attente
périmées sont vérifiées chez le prestataire (HelloAsso dès 15 min, Stripe dès 1 h) : une facture
abandonnée cesse de bloquer. `mine` vaut pour une facture de l'utilisateur, et pour une réservation de
l'utilisateur et de cet onglet (`params.holder`). `readPledgesInProgress` lit l'annonce : toute
réservation et toute facture comptent. `readPledgesLockedForSelection`, pour la liste de « Mes
promesses », écarte seulement les réservations de cet onglet, qui sont sa propre sélection.

L'action légère `pledgesInProgress` rend la même annonce pour des réponses données. La fiche commun et
« Mes promesses » la relisent (`usePledgesInProgress`), avec repli sur l'enveloppe tant qu'elle n'a pas
répondu, ou quand la relecture est coupée :
- toutes les 60 s tant que la page est visible ; page masquée, aucun minuteur ;
- au retour sur l'onglet, si la dernière lecture date de plus de 10 s ;
- aussitôt qu'un autre onglet du navigateur signale un changement (`onPledgeChange`, `BroadcastChannel`) :
  réservation prise ou levée, promesse retirée. Un onglet masqué marque seulement sa donnée périmée, et la
  relit au retour.

Pas de nouvelle tentative après un échec : la lecture suivante a lieu 5 min plus tard. La fiche ne relit
que pour qui peut voir le signal : admin du commun, ou financeur d'une promesse retirable. L'action vérifie,
comme `getFormData`, au plus 2 factures périmées ; une même facture n'est revérifiée qu'après 2 min.

À l'ouverture de la confirmation, `RetractPledgeDialog` relit l'état de la promesse (`pledgeStatus`) :
si elle est réservée ou facturée, même par le demandeur, il avertit (« jusqu'à HH:MM », sans heure si l'échéance
est passée : facture à rapprocher) et désactive la confirmation. Un 3-D Secure Stripe abandonné annule l'intention
(`cagnotteCancel`, appelé par `useStripeCharge`) : la promesse est libérée tout de suite. Le serveur
garde le dernier mot (409).

`depenses` liste les dépenses visées par une **contribution** en cours, par leur jalon, à défaut par la
clé de la dépense (`readDepensesInProgress`). Une contribution n'a pas de ligne avant son
enregistrement : sa dépense ne doit pas disparaître entre-temps. Un palier visé ne se supprime pas, et
un commun avec un paiement en cours non plus (`hasPaymentInProgress`, `doc/34` §3.3 et §6).

**Écrans legacy et écrivains PHP.** Les écrans du module survey écrivent `financer` par la route
générique (`/co2/element/updatepathvalue`). Sur une réponse, `Element::updatePathValue` simule d'abord
l'écriture (`Aap::guardAnswerWrite`). Elle est refusée (`{result: false, msg}`) si elle :
- modifie ou efface une ligne qui porte de l'argent ou un paiement en cours (son `status` reste
  modifiable) ;
- supprime une dépense qui porte une telle ligne, ou que vise une contribution en cours ;
- rétablit une promesse retirée (`retractedFinkeys`, posé par le retrait).

Acceptée, elle s'écrit sous les révisions lues (`financerRev`) : un versement enregistré entre la
lecture et l'écriture la fait refuser (« Données modifiées entre-temps : rechargez la page »). Les
opérations PHP qui réécrivent des dépenses (`doublonnement`, `changefintype`, `deletefingroup`, et dans
`FundingAction` `delete`, `camp_bank_payment`, `camp_double`) passent par `Aap::updateFinancers` :
relecture, mêmes contrôles, écriture en CAS, lignes protégées conservées (`kept`).
`generateproposition` et `createMilestoneDepense` (costum) ajoutent les dépenses de jalon une à une,
sans réécrire le tableau. Les droits que ces écrans affichent (`canPay`, `canValidate`, `canDelete`)
viennent d'`Aap::financerLineFlags`, partagé avec le tableau de bord compact.

**Note sur `canContribute`** : `canContribute` requiert que `me` soit connecté (`isConnected`). Si l'utilisateur n'est pas connecté ou si `entity` est absent, le calculateur fait un early-return vers `DEFAULT_CAGNOTTE_PERMISSIONS` (`canContribute: false`). La condition complète est : connecté + `projectId` non vide + `hasActiveMilestones === true`.

**Usage** :
```ts
const perms = useCagnottePermissions(entity, {
  hasActiveMilestones: openMilestones.length > 0,
  projectId,
});
if (perms.canCreateMilestone) { /* ... */ }
if (perms.canEditAction(action)) { /* ... */ }
```

**Note importante** sur le choix de l'`entity` : sur une page profil projet, c'est l'entité du **profil consulté** qu'il faut passer (via `useOptionalProfileEntity()`), pas l'entité du site (via `useCocolight().entity`). Voir [Pièges connus](#pièges-connus).

---

## Services de paiement

Le navigateur n'écrit **aucun versement**. Il envoie une **commande** avec l'action de paiement
`fundingEnvelope` ; le backend la facture (collection `bills`, `kind: "cagnotte"`) après contrôle des
cibles et des droits, débite ou crée le checkout, puis **enregistre lui-même** engagement
(`Aap::addFinancerEngagement`) et versement (`Aap::payFinancerEngagement`) au nom du payeur, une fois
le paiement vérifié chez le prestataire (`citizenToolKit/models/CagnottePayment.php`). L'avancement
est gardé ligne à ligne sur la facture : l'enregistrement se rejoue sans doublon. Chaque ligne a son
propre engagement (référence `<facture>:<ligne>`). Le versement, vérifié chez le prestataire, naît
**validé** (`validatedBy` = `stripe` ou `helloasso`) : il n'attend pas la validation du porteur. La
référence du paiement est gardée sur la facture dès sa vérification : une reprise n'interroge plus
le prestataire.

**Une seule facture ouverte par promesse.** Une promesse déjà en paiement n'est pas facturée une
seconde fois : refus « Un paiement est déjà en cours pour cette promesse, jusqu'à HH:MM ». Exception :
la même commande HelloAsso du même payeur, au lien encore valide (15 min), rouvre le même checkout
(`helloassoRedirectUrl` gardé sur la facture). Deux créations simultanées se départagent après insertion,
et la plus récente est annulée avant tout débit. Un versement **manuel** (`payFinancerEngagement` sans
vérification de prestataire) est refusé pendant un paiement en ligne et au-delà du reste dû.

Payer exige d'être connecté et une commande (`stripePay`, `helloassoPay`) : refus « Connectez-vous
pour payer » ou « Commande manquante ». Une promesse déjà réglée, ou un montant supérieur à son reste
(versements validés et en attente déduits), est refusé à la facturation, avant tout débit.

Moyens proposés : ceux que l'entité a configurés (`getEnvelopeData.paymentMethods`, clés dans la
collection `paymentMethods` de Communecter), plus la promesse si le type de cagnotte l'autorise
(`availablePaymentChoices`). Stripe exige en plus la clé publique de l'entité. Le paiement en ligne
exige `paymentMethods.serverSettlement` (backend qui facture et enregistre lui-même) : face à un
backend plus ancien, seule la promesse reste proposée. Aucune variable d'environnement côté site-json.

| Fichier | Rôle |
|---|---|
| `services/fundingEnvelopeResponse.ts` | `readFundingEnvelopeResponse` : réponse d'une action de paiement, ou erreur serveur levée (`success` 0/false, `error`) ; `readFundingEnvelopeError` : erreur HTTP du SDK avec le message du corps et son statut ; `isUnknownOutcome` : 5xx ou pas de réponse, le paiement a pu passer |
| `services/helloAssoCheckoutIntent.ts` | `readHelloAssoCheckout` (réponse de `helloassoPay`), `openHelloAssoPopup` (popup ouverte pendant le clic) |
| `services/helloAssoVerification.ts` | `readHelloAssoStatus` : `{ paid, recorded, inProgress, orderId?, recordError? }`, `null` si la réponse est incomplète |
| `services/helloAssoService.ts` | `validateHelloAssoConfig` : contrôle avant l'ouverture du checkout |
| `services/stripeService.ts` | `getStripeErrorMessageKey` : clé i18n d'une erreur de carte Stripe |
| `utils/paymentMethods.ts` | `availablePaymentChoices` : moyens proposés |

### Commande

| Parcours | `order` |
|---|---|
| Contribution (`PaymentConfigPage`) | `{ answerId, financerId, fundings: [{ milestoneId \| depenseKey, amount }] }` |
| Règlement de promesses (`PledgePaymentPage`) | `{ pledges: [{ answerId, depenseKey, financerId, finkey \| finIndex, amount }] }` |

Montants **au centime** : le serveur arrondit chaque ligne et débite le total de la facture, qui doit
donc être le montant affiché (`roundToCents`, `montantARegler`). Un montant nul n'est jamais envoyé :
`PaymentConfigPage` désactive alors paiement et promesse (`nothingToPay`).

### Actions `fundingEnvelope`

| Action | Payload | Réponse |
|---|---|---|
| `stripePay` | `payment_method_id`, `amount`, `email`, `order`, `key` | `intent_id`, `bill`, `recorded`, `recordError` : débit puis enregistrement dans la même requête. Authentification forte demandée : `requires_action`, `client_secret`, `bill` (le front la mène avec Stripe.js puis rejoue). Rejouée avec la même `key` : même facture, même clé d'idempotence Stripe — refus rendu tel quel (400), débit déjà fait réglé sans nouveau débit (réponse de `cagnotteSettle` + `bill`) |
| `helloassoPay` | `amount`, `order` | `content: { id, redirectUrl }`, `bill` |
| `helloassoStatus` | `checkoutIntentId` | `paid`, `recorded`, `inProgress`, `orderId`, `recordError` : règle la facture dès que HelloAsso a joint une commande au checkout, en interrogeant HelloAsso au plus une fois toutes les 4 s par facture (`settleThrottled`) ; checkout sans facture → « Paiement introuvable » |
| `cagnotteSettle` | `bill` | comme `helloassoStatus` ; reprise après un enregistrement en échec (« Réessayer ») |
| `cagnotteBills` | `filter` (`attention` \| `all`) | `bills` : factures de la cagnotte, plus récentes d'abord ; `scope` : `all` (admin de l'entité, toute la cagnotte) ou `mine` (factures de l'utilisateur). Non connecté → refus |
| `cagnotteCancel` | `bill` | Abandon d'un 3-D Secure par son payeur : intention Stripe encore en attente annulée, facture `cancelled` (`cancelled: true`) ; intention déjà débitée → réglée (réponse de `cagnotteSettle`) |
| `pledgeSelection` | `selection: [{ answerId, depenseKey, financerId, finkey }]`, `holder` | Sélection COMPLÈTE de l'onglet `holder` : chaque promesse réservée 15 min (ou renouvelée), les autres réservations de l'onglet dans le contexte levées ; une promesse réservée par un autre onglet, même du même compte, est refusée ; `held: [finkey]`, `refused: [{ finkey, reason: heldByOther \| paymentInProgress \| retracted \| notAllowed }]`. Non connecté → refus |
| `pledgesInProgress` | `answerIds` (100 au plus), `holder` | `paymentsInProgress` de ces réponses, de même forme que `getFormData` (`mine` d'une réservation : celle de cet onglet). Non connecté → refus |
| `pledgeStatus` | `answerId`, `depenseKey`, `financerId`, `finkey` | `lock` (`null` \| `hold` \| `bill`), `mine`, `until` : état frais pour la confirmation de retrait. Non connecté → refus |

`inProgress` : un autre appel règle la facture (verrou abandonné au bout de 120 s). Un prestataire
injoignable rend `success: 0`.

`stripePay` distingue deux sortes d'échec : un refus (réponse d'erreur ou 4xx — carte refusée, requête
invalide, commande refusée) garantit qu'aucun débit n'a eu lieu ; un 5xx ou une réponse perdue laisse
l'issue inconnue, et seul le rejeu de la même requête est alors proposé.

### Flux paiement complet

```
CagnotteDialog (projet, jalons, montant)       PromessesDialog (promesses à régler)
  ↓                                              ↓
PaymentConfigPage (contributeur + moyen)       PledgePaymentPage (moyen)
  ↓                                              ↓
  ├─ Promesse (PaymentConfigPage seulement) → saveContribution() → answer.addFinancer, sans versement
  │
  ├─ Stripe → StripePaymentForm (PaymentMethod) → useStripeCharge.charge() : stripePay { order, key }
  │            ├─ le serveur débite puis enregistre → usePaymentSettlement.settled()
  │            ├─ requires_action → stripe.handleNextAction (3-D Secure) → même requête, réglée sans
  │            │  nouveau débit
  │            └─ pas de réponse / 5xx → PaymentRecordingScreen (unconfirmed) : « Vérifier le paiement »
  │               rejoue la même requête, sans double débit
  │
  └─ HelloAsso → useHelloAssoCheckout.start() : popup + helloassoPay { order }
               └─ helloassoStatus toutes les 5 s (2 min) puis 15 s, page visible ; au retour sur la page ; au message de la popup
                  └─ payé : le serveur enregistre → usePaymentSettlement.settled()
  ↓
Enregistré → succès (onPaymentSuccess, confettis, invalidation FUNDING_ENVELOPE_PREFIX)
Non enregistré → PaymentRecordingScreen : « Réessayer » = cagnotteSettle sur la même facture
```

**Filets côté serveur, sans cron** : la page de retour HelloAsso (`CallbackAction`) règle la facture,
et `getEnvelopeData` règle au passage les factures en attente du contexte (`settleDue` : 2 par appel,
de moins de 24 h, revérifiées au plus toutes les 2 min, jusqu'à 5 échecs d'enregistrement ; une
facture restée `settling` plus de 120 s est reprise). Un
paiement fait popup fermée ou page quittée finit donc enregistré. Une facture vérifiée impayée passe
`expired` 30 min après sa création pour HelloAsso (lien valable 15 min), 1 h pour Stripe ; un
checkout HelloAsso introuvable (404) compte comme impayé. Un prestataire injoignable suspend
`settleDue` 5 min pour le contexte, pour ne pas ralentir chaque chargement de cagnotte.

La page de retour HelloAsso poste `status` = code HelloAsso au retour (`succeeded`, `refused`), sinon
`return`, `cancel` ou `error` : l'enveloppe legacy (module survey) attend `succeeded`.

**Prérequis** : citizenToolKit avec `CagnottePayment` et les actions `helloassoStatus` /
`cagnotteSettle`. Face à un backend plus ancien, le suivi HelloAsso échoue (`errors.statusInvalid`)
et un paiement Stripe s'affiche comme non enregistré.

**Prérequis du rejeu Stripe** : citizenToolKit avec la clé de tentative (`key`) de `stripePay`. Un
backend qui l'ignore crée une facture par requête : le front doit être déployé après lui. Le garde-fou
`serverSettlement` masque le paiement en ligne tant que ce backend n'est pas en place.

**Cagnotte legacy (module survey)** : `fundingEnvelope.js` (crédit d'enveloppe) et
`menuFinanceModal.js` (contribution directpay) envoient eux aussi une commande — `{financerId,
envelope: {formId, amount}}`, ou `fundings` + `envelope: {formId}` — avec clé de tentative,
3-D Secure et suivi `helloassoStatus`. Le serveur inscrit le crédit dans `forms.envelope.<financeur>`
(une fois par référence de paiement) et, en directpay, les engagements et versements ; le navigateur
n'écrit plus rien.

**Limites connues** :
- **Remboursements et contestations** : non gérés dans l'AAC. Ils se font chez le prestataire ; la
  cagnotte continue d'afficher le versement (montants surestimés, à corriger hors outil).
- **Factures bloquées** : après 5 échecs d'enregistrement ou 24 h, `settleDue` ne les reprend plus ;
  elles restent dans « À rapprocher » (onglet « Paiements » de « Mes promesses »), avec leur erreur.
- **Écritures concurrentes** : les écritures de `depense.<k>.financer` passent par une révision
  (`financerRev`), dans `Aap` comme par la route générique ; celles qui n'empruntent ni l'un ni l'autre
  ne la portent pas.
- **Retrait d'une promesse** : une facture ou une réservation créée pendant un retrait vise à coup sûr une
  ligne encore là, ou est annulée avant tout débit (`CagnottePayment::create` et `setSelection` marquent
  la dépense). Une page legacy périmée qui réécrit toute une liste `financer` peut encore effacer une
  promesse **sans argent** ajoutée entre-temps : seules les lignes protégées sont garanties.
- **Réservations et onglets** : un onglet dupliqué reçoit l'identifiant de l'original (copie du
  `sessionStorage`) ; il l'annonce sur un `BroadcastChannel` et en change dès qu'un onglet ouvert le
  porte (navigateur sans `BroadcastChannel` : les deux onglets le partagent). Un onglet fermé sans
  fermer la modale laisse sa réservation jusqu'à son expiration (15 min au plus).
- **Paiement non confirmé puis navigateur changé** : la tentative est gardée dans le `localStorage`
  du navigateur ; depuis un autre navigateur, un nouveau paiement repart avec une nouvelle clé.

---

## React Query

15 clés (dont 7 préfixes pour invalidations) dans `constants/queryKeys.ts` :

| Key | Forme |
|---|---|
| `FUNDING_ENVELOPE(entityId, contextType, projectId, profileSlug, userId)` | `["funding-envelope", entityId, contextType, projectId, profileSlug, userId]` |
| `FUNDING_ENVELOPE_PREFIX()` | `["funding-envelope"]` (invalidations globales) |
| `ORGANIZATION_PROJECTS_WITH_ANSWERS(entityId)` | `["organization-projects-with-answers", entityId]` |
| `ORGANIZATION_PROJECTS_WITH_ANSWERS_PREFIX()` | `["organization-projects-with-answers"]` |
| `PROJECT_MODAL_CAGNOTTE(entityId, projectModalId)` | `["projectModalCagnotte", entityId, projectModalId]` |
| `PROJECT_MODAL_CAGNOTTE_PREFIX()` | `["projectModalCagnotte"]` |
| `COMMUN_RAW_DEPENSES(answerId, step)` | `["aac-milestone-list-depenses", answerId, step]` |
| `COMMUN_RAW_DEPENSES_PREFIX(answerId)` | `["aac-milestone-list-depenses", answerId]` (l'étape, 3ᵉ segment, est couverte par le préfixe) |
| `CAGNOTTE_BILLS(entityId, userId, filter)` | `["cagnotte-bills", entityId, userId, filter]` (la liste dépend de l'utilisateur) |
| `CAGNOTTE_BILLS_PREFIX()` | `["cagnotte-bills"]` (invalidé après une reprise) |
| `PLEDGE_STATUS(answerId, finkey)` | `["cagnotte-pledge-status", answerId, finkey]` (relu à chaque ouverture de `RetractPledgeDialog`) |
| `PLEDGES_IN_PROGRESS(answerIds, userId)` | `["cagnotte-pledges-in-progress", userId, answerIds.join(",")]` |
| `PLEDGES_IN_PROGRESS_PREFIX()` | `["cagnotte-pledges-in-progress"]` (invalidé par `usePledgeSelectionHold` et `useRetractPledge`) |
| `PROJECT_ENTITY(projectId, userId)` | `["cagnotte-project-entity", projectId, userId]` — `useProjectEntity` |
| `PROJECT_ENTITY_PREFIX(projectId)` | `["cagnotte-project-entity", projectId]` |
| `ACTION_ENTITY(actionId, userId)` | `["cagnotte-action-entity", actionId, userId]` — `useActionEntity` |
| `ACTION_ENTITY_PREFIX(actionId)` | `["cagnotte-action-entity", actionId]` |
| `ACTION_CAPTURES(actionId)` | `["cagnotte-action-captures", actionId]` — `useActionCaptures`, invalidée par les mutations de captures seules |

**`COMMUN_RAW_DEPENSES`** est le `answers.<step>.depense` d'une réponse **tel que le document le
porte** — la seconde entrée de cache (staleTime 60 s) par laquelle la fiche commun et
`MilestoneListField` relisent les paliers, distincte de l'enveloppe. Producteurs :
`hooks/useAnswerDepensesDocument` (cagnotte) et `modules/aac/hooks/useCommunRawDepenses` — même
requête, donc même cache ; le second **ré-exporte** la constante
`COMMUN_RAW_DEPENSES_QUERY_KEY` (valeur historique `"aac-milestone-list-depenses"`, conservée).
La clé vit **ici**, et non côté `aac`, parce que c'est cagnotte qui l'invalide : `aac` dépend de
`cagnotte`, jamais l'inverse — il n'y a donc pas de « première dépendance cagnotte → aac ».

**Invalidation** : toutes les mutations milestone/action invalident `FUNDING_ENVELOPE_PREFIX()` via la factory. `CagnotteDialog` invalide en plus `ORGANIZATION_PROJECTS_WITH_ANSWERS_PREFIX` après contribution. `COMMUN_RAW_DEPENSES` est invalidée par la réparation des dépenses orphelines, par les mutations de paliers de la fiche commun (`extraInvalidate`), par `useGenerateAacProject` et par `useAssociateExistingAacProject`.

**Pourquoi `userId` dans la queryKey ?** Le `queryFn` de `useFundingEnvelope` enrichit via `getFormData` avec `financerId: me.id` ; sans cette dimension dans la clé, deux utilisateurs distincts dans la même session pourraient se voir servir les données enrichies du premier depuis le cache. Bug corrigé.

---

## SSR / Prefetch

`prefetchFundingEnvelope(queryClient, params)` (`prefetch/prefetchFundingEnvelope.ts`) :

```ts
await prefetchFundingEnvelope(queryClient, {
  entity,                  // EntityTypes (project / organization / user)
  entityId: entity.id,
  contextType: "projects", // ou "organizations", "citoyens"
  projectId,
  profileSlug: params.slug,
  me,                      // User | null (null côté SSR si pas d'auth)
});
```

La queryKey générée par le prefetch match celle de `useFundingEnvelope` (incluant `me?.id ?? null`), donc le cache est correctement consommé à l'hydratation. Échec silencieux si l'entité n'expose pas `fundingEnvelope()` → le client fera le fetch normalement.

**`prefetch/index.ts`** ré-exporte aussi, depuis `lib/cagnotteSections.ts` (fichier feuille, sans dépendance) :
- `CAGNOTTE_SECTION_TYPES` — `Set<string>` des 4 types de sections (`"actions"`, `"finance"`, `"actions-summary"`, `"finance-summary"`)
- `hasCagnotteSection(sections)` — walk récursif sur une liste de sections JSON (inclut les `leftSections`/`rightSections` de `profile-tab-layout` et les `props.leftSections`/`props.rightSections` de `cagnotte-layout`) pour détecter la présence d'une section cagnotte

**Statut au repo** : `prefetchFundingEnvelope` est exporté mais pas branché côté loader / entry-server (cf. [Décisions design en attente](#décisions-design-en-attente)). `hasCagnotteSection` sert aux onglets du profil : sur un projet sans réponse liée, un onglet qui en porte une est retiré (`isTabAvailable`, doc/08).

---

## i18n

Namespace : **`modules/cagnotte`**. Enregistré en side-effect par `i18n.ts`.

Sections dans `i18n/fr.json` et `i18n/en.json` :

- `validation.*` — erreurs Zod (milestone/action/amount/date/id/contribution)
- `toasts.*` — succès/erreurs des mutations contribution (`contributionSaved`, `contributionPartial`, `errors.*`)
- `milestone.errors.*` — messages levés depuis les handlers `lib/` (apiClientUnavailable, projectIdMissing, answerIdMissing, syncContextMissing, cannotCloseWithOpenActions, cannotDeleteIfFunded, cannotDeleteWithoutEnvelope, noIndexForDelete, actionIdMissing, deleteActionUnavailable, projectMissing)
- `CreateMilestoneDialog.*` — labels + toasts de création milestone
- `MilestoneCreateTrigger.*` — toast connexion requise (trigger)
- `MilestoneManageActions.*` — labels boutons admin
- `FinanceSection.*` — section finance complète (milestones, toasts, dialogs inline)
- `ActionsSection.*` — section actions complète (toasts, dialogs, erreurs, badges, confirm)
- `ActionFields.*` — blocs facultatifs des dialogues d'action (jalon, dates, statuts, priorité, max, temps passé, ligne de contexte, lecture seule)
- `ActionEditor.*` — éditeurs autonomes (chargement, projet / action / jalon introuvable, droit manquant)
- `ActionsSummarySection.*` — synthèse jalons (stats, contributeurs)
- `FinanceSummarySection.*` — synthèse financement (stats, financeurs)
- `CagnotteDialog.*` — dialog principale (labels, toasts, success screen, celebration)
- `PaymentConfigPage.*` — pages de paiement (moyens, Stripe, HelloAsso, promesse, attente `waiting.*`, reprise `recordingFailed.*`, toasts, erreurs, `helloAssoConfigErrors.*`)
- `StripePaymentForm.*` — formulaire Stripe Elements (erreurs, `stripeErrors`, actions, toasts)
- `PledgeRetract.*` — retrait d'une promesse (bouton, « Paiement en cours », « Non autorisée », confirmation, toasts, erreurs par statut)
- `common.*` — labels partagés (loading, addMilestone, progress, supportProject)
- `a11y.*` — labels accessibilité (back)

Usage hors composant React (libs) :
```ts
import i18n from "@/i18n";
const t = (key: string): string => String(i18n.t(key, { ns: "modules/cagnotte" }));
```

---

## Pièges connus

### 1. Entity Cocolight → `serverData`

`envelope.project` retourné par `entity.fundingEnvelope()` est une **Entity Cocolight** (instance de classe), pas un POJO. Les données du document Mongo (`oceco`, `name`, etc.) sont rangées sous `entity.serverData`, pas à la racine.

Symptôme du bug initial : impossible d'éditer un jalon avec message « ce jalon est absent de `projects.oceco.milestones` (côté projet) » alors que la BDD contenait bien le jalon. Cause : accès `entity.oceco.milestones` au lieu de `entity.serverData.oceco.milestones`.

Fix : utiliser `getServerData(entity)` (`utils/dataTransform.ts`) qui résout l'indirection.

### 2bis. L'enveloppe est scopée à l'entité APPELANTE — pas au corps de la requête

`entity.fundingEnvelope({...})` passe par `BaseEntity._withCostumContext`, qui **écrase**
`contextId`/`contextType` par ceux de l'entité sur laquelle la méthode est appelée. Un `contextId`
placé dans le payload est donc du code mort : l'enveloppe décrit toujours le contexte de l'entité
appelante.

Conséquence : lue depuis l'entité du site, elle ne contient que les ressources de CE contexte. Une
réponse déposée sous un autre contexte (un commun AAC déposé sur l'appel d'une autre organisation,
seulement *sélectionné* ici) n'y figure pas — `savedSelectedResource` sort `undefined`, sans erreur.

Fix : `useFundingEnvelope(id, { hostEntity })` prend l'entité à interroger ; côté AAC,
`useCommunFundingHost` la résout depuis le contexte du commun. Deux replis existent pour ne pas
dépendre de cette lecture de masse :

- `buildResourceFromAnswer` (`utils/dataTransform.ts`) reconstruit la ressource depuis le document
  réponse (projet lié + `depense[]`). Le projet lié n'y est que si `findanswered` projette `project`,
  ce qu'il fait par défaut (cf. `doc/34` §9, piège n° 13) ;
- `MilestoneMutationContext.docs` alimente `resolveMilestoneSyncContextFromDocs`, sans quoi
  éditer / clôturer un palier échoue sur `milestone.errors.syncContextMissing`.

**Deux limites du repli, à connaître avant de s'en servir :**

1. **Les index sont des chemins Mongo.** `resolveMilestoneSyncContextFromDocs` rend des positions
   qui deviennent `oceco.milestones.<i>.<champ>` et `answers.<step>.depense.<i>.<champ>`. Un champ
   tableau sérialisé en objet (pollution `{}` ↔ `[]`, cf. `doc/34` §Pièges) n'est donc **pas**
   indexable : `Object.values` le redenserait et l'écriture toucherait la mauvaise entrée. Les deux
   chemins refusent tout ce qui n'est pas un vrai tableau et retombent sur `syncContextMissing` —
   d'où le type `MilestoneSyncDocs`, volontairement `unknown` et non `unknown[]` : **ne pas coercer
   avant de le remplir**.
2. **Les actions sont invisibles.** Elles ne vivent ni dans `oceco.milestones[]` ni dans
   `depense[]`, et le SDK n'expose aucun listage des actions d'un projet hors enveloppe. Deux
   conséquences, tranchées différemment :
   - **Suppression refusée** (`milestone.errors.cannotDeleteWithoutEnvelope`) : supprimer un palier
     doit supprimer ses actions, et une liste vide qu'on ne sait pas distinguer de « aucune action »
     les laisserait orphelines. `MilestoneSyncContext.fromDocs` porte cette provenance.
   - **Clôture permise** : la garde `cannotCloseWithOpenActions` est levée ici, faute de pouvoir
     l'évaluer — compromis assumé plutôt que bloquer la clôture d'un palier légitime.

   BACKLOG : une lecture des actions du projet lèverait la restriction de suppression **et** rendrait
   la garde de clôture exacte.

### 2. `useFundingEnvelope` fait deux appels backend

`getEnvelopeData` toujours appelé. `getFormData` appelé en plus si `formId` extractible **et** `me?.id` non null. ⚠️ Ce `formId` est le **premier** formulaire AAP de l'hôte (`extractFormIdFromEnvelope`) : sur un hôte qui en porte plusieurs, l'enveloppe peut lire un autre formulaire que celui du commun, qui en est alors absent. Le merge (`mergeEnvelopePayloads`) écrase certains champs : `projects`, `links`, `contextData`, `nopropProject`. Implication : côté SSR (sans auth), seul `getEnvelopeData` est consommé ; le client ré-appelle si l'utilisateur est connecté.

La query est également **désactivée côté SSR** (`enabled: typeof window !== 'undefined' && ...`) : le serveur n'a pas de session, donc `me` est null, ce qui retournerait une enveloppe anonyme avec `totalFinancement: 0`. Le prefetch SSR passe par `prefetchFundingEnvelope` qui réutilise le même `queryFn` avec les mêmes règles.

### 3. AJV — flatten objet imbriqué (résolu SDK 1.0.126, puis supplanté)

Avant `1.0.126`, le schéma AJV de `COSTUM_PROJECT_ACTION_REQUEST_NEW` déclarait `"milestone[milestoneId]": string` (notation bracket) et refusait `milestone: { milestoneId }` (objet imbriqué). Depuis `1.0.126`, le schéma accepte l'objet imbriqué. Cette correction est désormais sans portée pratique car `useCreateAction` utilise l'API entity-oriented `project.action()` + `action.save()` depuis SDK 1.0.130, qui ne passe plus par `endpointApi.costumProjectActionRequestNew`.

### 4. Permissions : entité du profil vs entité du site

Sur une page profil (`/profil/:slug`), `useCocolight().entity` retourne l'entité **du site** (l'org configurée via `VITE_SLUG`), pas l'entité **du profil consulté**. Conséquence : un user admin du projet visité mais pas du site verrait `canEditMilestone = false`.

Fix appliqué dans les sections cagnotte :
```ts
const profileCtx = useOptionalProfileEntity();
const permissionEntity = profileCtx?.entity ?? entity;
const perms = useCagnottePermissions(permissionEntity, { ... });
```

`CagnotteDialog` (header) reste sur l'entité site car son action (préférence `projectModalId`) cible l'org.

**Troisième cas : ni le site, ni le profil — la RESSOURCE.** Une cagnotte adossée à une réponse
(AAC) est portée par quelqu'un qui n'est admin d'aucune des deux entités : le **déposant** du
commun (il n'est pas non plus admin du projet lié quand un autre l'a généré, cf. piège n°5). D'où
`CagnottePermissionData.ownerIds` : une liste d'ids qui valent `isAdmin` sur cette ressource-ci. Le
calculateur ne sait pas ce qu'est une ressource côté métier — c'est à l'appelant de dire qui la
porte (`resolveCommunOwnerIds`, module AAC). Vide par défaut : les call-sites qui ne le renseignent
pas sont inchangés.

```ts
const perms = useCagnottePermissions(projectEntity, {
  hasActiveItems,
  resourceId,
  ownerIds: resolveCommunOwnerIds(answer),
});
```

⚠️ **Deux points sur lesquels il est facile de se tromper :**

1. **Pas d'entité de repli.** On passe `projectEntity` SEUL, jamais `projectEntity ?? entity`.
   L'org du site répondrait `isAdmin() === true` à tous ses administrateurs, qui obtiendraient
   paliers et actions sur le commun de n'importe qui — exactement ce que le piège n°4 interdit.
   `projectEntity` vaut légitimement `null` (projet non résolu, ou proposition pas encore promue).
2. **`ownerIds` ne dépend d'aucune entité.** `isResourceOwner` est donc évalué AVANT le garde
   d'entrée, qui ne rejette plus que `!entity && !isResourceOwner`. Sans ça, il fallait fournir une
   entité juste pour franchir le garde — d'où le repli du point 1.

**L'admin de l'appel n'est PAS dans `ownerIds`** : porter l'appel donne
le droit de sélectionner, valider et **promouvoir** un commun en projet
(`project.canManage` de `CommunActionBar`), pas d'écrire dans son plan de financement à la place du
déposant. Il obtient paliers et actions quand il administre le projet lié — par l'entité, pas par
sa qualité d'admin de l'appel.

### 5. `checkHierarchy` non utilisé pour project

Pour cohérence avec `profil/permissions/calculators/project.ts` (qui n'utilise pas `entity.isAdmin({ checkHierarchy: true })`), le calculateur cagnotte considère qu'un admin de l'orga parente **n'est pas** automatiquement admin du projet enfant. Seul `event.ts` du module profil applique `checkHierarchy: true`.

### 6. Atomicité `deleteMilestoneWithSync`

La boucle `for await` qui supprime les actions liées une par une n'est pas atomique. Si la 3ᵉ suppression échoue, les 2 premières restent supprimées sans rollback. Pas critique en pratique mais à robustifier si forte volumétrie d'actions.

### 7. Couplage au schéma `aapStep1`

Le module suppose que le CoForm cible contient `answers.aapStep1.depense[]`. Pour généraliser à d'autres structures d'appel à projet, il faudrait paramétriser ce chemin.

---

## Décisions design en attente

1. ~~**Webhook HelloAsso vs polling**~~ — **TRANCHÉ** : pas de webhook ni de cron. Le serveur enregistre les paiements, déclenché par le suivi `helloassoStatus`, la page de retour HelloAsso et `settleDue` (cf. [Services de paiement](#services-de-paiement)) ; le handler webhook non branché a été supprimé.

3. **Prefetch SSR non câblé** : `prefetchFundingEnvelope` est exporté mais pas invoqué côté loader. Raison : pas d'auth SSR (`me` est null côté serveur), donc `getFormData` ne serait pas appelé — le bénéfice est limité. À reconsidérer si auth SSR est mise en place.

4. **Placeholders à statuer** : `FinancingPages.tsx`, `ProjectsFinancingDisplay.tsx` (vides, marqués `@deprecated`). Implémenter ou supprimer.

5. **`CagnotteDialog.tsx` (>900 lignes)** : refactor envisageable en sous-composants (sélecteur projet, sélecteur milestones, sélecteur montant, écran succès).

6. **Tests** : les helpers purs disposent déjà de tests unitaires (Vitest) :
   - `utils/dataTransform.test.ts` — 9 fonctions testées
   - `utils/format.test.ts`
   - `utils/commande.test.ts`
   - `utils/actionDateHelpers.test.ts`
   - `utils/idGeneration.test.ts`
   - `lib/actionDiffCalculator.test.ts`
   - `lib/actionIdResolvers.test.ts`
   - `lib/actionStatus.test.ts`, `lib/actionEntityAdapter.test.ts`
   - `actions/mutations/action.test.tsx`, `actions/mutations/milestone.test.tsx` (factories de mutations, mode projet seul)

   Le paiement est couvert par des tests de hooks et de composants (`hooks/useHelloAssoCheckout.test.ts`,
   `hooks/usePaymentSettlement.test.ts`, `hooks/useStripeCharge.test.ts`, `services/cagnotteBills.test.ts`,
   `components/parts/CagnottePaymentsPanel.test.tsx`, `components/PaymentConfigPage.test.tsx`,
   `components/PledgePaymentPage.test.tsx`, `components/PromessesDialog.test.tsx`,
   `components/PledgeHeaderButton.test.tsx`,
   `components/parts/PledgeFundingToast.test.tsx`), backend mocké à la frontière `fundingEnvelope`.

   Manquent encore : E2E du flux contribution
   (paiement de bout en bout contre le backend, en sandbox HelloAsso / mode test Stripe).

---

## Exemple de configuration JSON

Page profil projet avec onglets cagnotte (Finance + Actions). Sur le profil d'un projet sans réponse
liée (`serverData.answer` vide), ces onglets sont retirés d'office (`isTabAvailable`, doc/08) :

```json
{
  "path": "/projet/:slug",
  "sections": [
    {
      "type": "cagnotte-layout",
      "props": {
        "leftSections": [
          { "type": "finance", "props": { "maxItems": 10 } }
        ],
        "rightSections": [
          { "type": "finance-summary", "props": { "maxItems": 5 } }
        ]
      }
    }
  ]
}
```

Clés du module, à la racine de la config du site :

```json
{
  "cagnotteModuleConfig": {
    "defaultType": "aac",
    "pledgeRetraction": true
  }
}
```

`defaultType` : `standard` (défaut) ou `aac`. `pledgeRetraction` : bouton « Retirer » d'une promesse
sans versement, sur la fiche commun et dans « Mes promesses » (désactivé par défaut).

Section autonome dans la sidebar d'une autre page :
```json
{
  "type": "finance-summary",
  "props": {
    "idProjet": "65a1f7b3c2d4e8f9a0b1c2d3",
    "maxItems": 5
  }
}
```

---

## Voir aussi

- [Architecture](03-architecture.md) — système de modules et `SectionRenderer`
- [Module Profil](08-module-profil.md) — `useOptionalProfileEntity`, conventions de structure
- [Permissions](10-permissions.md) — registre central des permissions
- [API & Authentification](11-api-authentification.md) — `cocolight-api-client` (Entity, `endpointApi`)
- [Internationalisation](13-i18n.md) — pattern `useT` + namespaces
- [Backend & SSR](14-backend-ssr.md) — Express dev/prod, hydratation React Query
