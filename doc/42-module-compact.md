[← Index](README.md)

# Module `compact` — tableau de bord de pilotage

Portage React du bloc CMS costum `compactDashboard` du legacy (communecter74) : un écran unique,
réservé aux membres de l'entité du site, qui réunit communauté, projets actifs, jalons, heures,
fil d'activité et actions, avec l'en-tête des pastilles personnelles (crédits, promesses, à payer,
temps du jour, à tester, rendez-vous) et le calendrier de l'équipe.

> **En un mot** : la section `compactDashboard` (schéma : [05 § `compactDashboard`](05-schemas-sections.md#compactdashboard))
> ne lit que des endpoints **hors de ce dépôt**, livrés côté legacy. Sans eux en production, chaque
> membre voit « Réponse invalide ».

Code : `src/modules/compact/` · section : `sections/CompactDashboardSection.tsx` · page de référence :
`/compact` de `config.prod.open-atlas.json`.

---

## 1. Prérequis

| Prérequis | Pourquoi |
|---|---|
| **Backend costum** : `/costum/compact/*` (costum MR 420 du legacy) | Données du tableau de bord, des actions, des jalons, du fil ; écritures « Terminer » et créneaux. |
| **Backend citizenToolKit** : `/co2/action/*` de la section 2 (citizenToolKit MR 103 du legacy) | Pastilles d'en-tête, « Ma journée », calendrier, paiements, heures. Routes déclarées dans `co2/controllers/ActionController.php`, actions dans `citizenToolKit/controllers/action/`. |
| **Backend : contexte personnel** — costum `092f3494e`, citizenToolKit `6c08b744` (sur `master` depuis le 07/12/2026) | Les actions personnelles (parent ni projet ni organisation) se terminent et se planifient en `contextType=citoyens` (`writeContext`). Sans costum `092f3494e`, `compact/done` et `compact/slot` les refusent (« Invalid contextType. ») ; citizenToolKit `6c08b744` ajoute `personal` à `gettodaytimespent` (MyTime). |
| **Client `@communecter/cocolight-api-client` ≥ 1.0.212** | Les méthodes `endpointApi.*` de la section 2 et les captures d'action (`Action.addCaptures`, `getCaptures`, `deleteCapture`) depuis 1.0.210 ; le contexte `citoyens` de `compactSlot` / `compactDone` et `me.action()` (fiche personnelle) depuis 1.0.212. |
| **Utilisateur connecté, membre de l'entité** | Les endpoints refusent les autres (`{ result: false, error }`). Un visiteur (ou une session expirée côté serveur) voit une invitation à se connecter, qui ouvre la modale globale sur place (`LoginButton`, jamais un lien vers `/login`) ; sur un site, `page.auth: { required: true, mode: "prompt" }` ouvre cette modale dès l'arrivée. Un connecté non membre voit l'écran « Tableau de bord réservé aux membres » (sans « Réessayer »). |
| **Entité porteuse : organisation ou projet** | Les endpoints compact n'acceptent que `organizations` et `projects` comme contexte du site (`lib/compactContext.ts` lève une erreur sinon). Seuls `compact/done` et `compact/slot` acceptent en plus le contexte personnel, pour les actions personnelles. |

**Avant de déployer un site qui a la section** : vérifier en production que les deux modules PHP
contiennent ces MR et les commits du contexte personnel (costum `092f3494e`, citizenToolKit
`6c08b744`), sur le code déployé : une sonde anonyme ne distingue pas l'ancien code du nouveau.
En local, sur `master` de `costum` et de `citizenToolKit`, tout répond 200.

Mise en page conseillée (celle d'open-atlas) : page `layout: "fullwidth"` et `hideFooter: true`. À
partir de `xl`, la section prend la hauteur de l'écran sous l'en-tête et seuls les panneaux défilent.

**Design-system** : la section n'a pas de story `.design-sync/previews/`, choix assumé. Elle ne rend
rien sans les endpoints de la section 2 ni un membre connecté, donc une story statique ne
montrerait que le squelette. Sa carte retombe sur la carte plancher, comme `HeroEntityBanner`
(voir `.design-sync/NOTES.md`).

---

## 2. Endpoints

Tous passent par `api.endpointApi.*` du SDK, sans `fetch` direct. Le SDK type ces réponses `any` :
compact les lit par gardes de type (`lib/apiResponse.ts`), et une réponse qui n'a pas la forme
attendue lève « Réponse invalide ».

**Refus.** Sur un `{ result: false }` servi en 200, le SDK lève `ApiResponseError` avec pour message
`msg`, absent des refus compact (`error`, `code`) : il afficherait « Erreur inconnue » et perdrait le
code. Les appels `/costum/compact/*` passent donc par `settle()`, qui rend l'enveloppe du refus pour
la lire comme une réponse. Les deux refus d'accès de `CompactPayload::accessError`, reconnus à leur
texte exact (« You are not a member of this element. », « Authentication required. »), deviennent une
`CompactAccessError` (`notMember` / `authRequired`) : le tableau de bord ne la réessaie pas et affiche
l'écran d'accès correspondant.

### `/costum/compact/*` (module costum)

| Méthode SDK | Route | Usage |
|---|---|---|
| `compactDashboard` | `/costum/compact/dashboard` | Données de départ : contexte, crédits, communauté, projets, actions. |
| `compactActions` | `/costum/compact/actions` | Actions filtrées par projet, jalon et personne. |
| `compactMilestones` | `/costum/compact/milestones` | Jalons du projet sélectionné. |
| `compactNews` | `/costum/compact/news` | Fil : actions, paiements, financements. |
| `compactDone` | `/costum/compact/done` | « Terminer » : statut, crédits et jalon côté serveur ; `at` date la clôture. |
| `compactSlot` | `/costum/compact/slot` | Créneaux : déplacer, poser (`place`), déposer une sous-tâche (`declare`), retirer (`remove`). Une action personnelle (parent ni projet ni organisation : soi, un événement… — `isPersonalParent`, même règle que MyTime et le legacy) s'écrit dans le contexte personnel (`citoyens`, `writeContext`) : envoyée dans celui du site, elle était refusée. |

### `/co2/action/*` et autres (citizenToolKit, co2)

| Méthode SDK | Route | Usage |
|---|---|---|
| `getMyPromises` | `/co2/action/getmypromises` | Pastille « Promesses ». |
| `getMyPayables` | `/co2/action/getmypayables` | Pastille « À payer ». |
| `getToTestActions` | `/co2/action/gettotestactions` | Pastille et file « À tester ». |
| `getTodayTimeSpent` | `/co2/action/gettodaytimespent` | Pastille « Aujourd'hui » et relevé de « Ma journée ». |
| `getRendezVous` | `/co2/action/getrv` | Prochains rendez-vous. |
| `getMyPayments` | `/co2/action/getmypayments` | Fenêtre « Mes crédits ». |
| `validateMyPayment` | `/co2/action/validatemypayment` | Reconnaître un paiement reçu. |
| `getDaySlots` | `/co2/action/getdayslots` | Grille de « Ma journée » et calendrier de l'équipe. |
| `getMyInProgressActions` | `/co2/action/getmyinprogressactions` | Files « En cours » / « Next » et sélecteur « Ajouter à ma journée ». |
| `getMilestonePayout` | `/co2/action/getmilestonepayout` | Feuille de virement d'un jalon. |
| `payMilestone` | `/co2/action/paymilestone` | Payer un jalon (`force` si le financement ne couvre pas tout). |
| `getDoneHoursByProject` | `/co2/action/get-done-hours-by-project` | Panneau « Heures » d'un projet. |
| `getDoneHoursByUser` | `/co2/action/get-done-hours-by-user-across-projects` | Panneau « Heures » d'une personne. |
| `getProjectFinance` | `/co2/project/getprojectfinance` | Fenêtre « Coûts et financement ». |
| `coremuAddFinancer` / `coremuPayFinancer` | `/co2/aap/coremuoperation/` | Promettre un financement, enregistrer un versement. |

Les modales d'action et de jalon (section 4) écrivent par l'entité `Action` du SDK et par les
mutations de cagnotte (`createProjectAction`, `updateField`, `updateStatus` avec `at` et
`source: "compact"`, contributeurs, captures, commentaires) — cf. [Module Cagnotte](18-module-cagnotte.md).

---

## 3. Clés de requête

Centralisées dans `src/modules/compact/constants/queryKeys.ts` (`COMPACT_QUERY_KEYS`, convention de
`src/lib/queryKeys.ts`). Toutes commencent par `"compact"` et portent `viewerId`, l'utilisateur
connecté : le cache survit à une déconnexion dans l'onglet, et sans cette dimension le compte suivant
verrait un instant les données du précédent. Les vues d'une autre personne (« Ma journée » d'un
membre) ajoutent `personId`.

| Clé | Producteur |
|---|---|
| `DASHBOARD`, `ACTIONS`, `MILESTONES`, `FINANCE`, `HOURS`, `NEWS` | `hooks/useCompactDashboard.ts` |
| `PROMISES`, `PAYABLES`, `TO_TEST`, `TODAY`, `RENDEZ_VOUS` | `useCompactHeader` (pastilles) |
| `MY_PAYMENTS`, `DAY`, `SLOTS`, `TEAM_SLOTS`, `QUEUE` | `useMyPayments`, `useDay`, `useDaySlots`, `useTeamSlots`, `useDayQueues` / `useMyOpenActions` |
| `PAYOUT` | `useMilestonePayout` (`gcTime: 0` : les IBAN ne restent pas en cache) |

Aucune clé n'est invalidée seule ; les écritures passent par ces préfixes :

| Préfixe | Invalidé par |
|---|---|
| `ALL_PREFIX()` | `usePledge`, `usePayFinancer`, `useValidateMyPayment`, `usePayMilestone` (sauf `PAYOUT`), `MilestoneBatchDialog`, la modale de jalon (`extraInvalidate`), la modale d'action une fois à sa fermeture si elle a écrit (`closeInvalidate` : ses coches, candidatures et lignes ne relisent que l'action), et `invalidateActionWrite` (ci-dessous) |
| `PAYOUT_PREFIX()` | Écarté de l'invalidation après un paiement de jalon |
| `CAGNOTTE_QUERY_KEYS.ACTION_ENTITY_PREFIX(actionId)` | `invalidateActionWrite` |

`lib/invalidateAction.ts` (`invalidateActionWrite`) sert aux écritures compact sur une action :
`useMoveSlot` (créneau posé, déplacé ou déclaré), `useRemoveSlot` et `useCompleteAction`. Il relit
tout le module, car dates, temps et coches apparaissent aussi dans le tableau de bord, les listes et
les heures, pas seulement dans l'en-tête. Il relit aussi l'entité `Action` que lit l'éditeur
accosté, qui est hors du préfixe compact : sinon, une sous-tâche cochée par un dépôt sur un créneau
passé, ou une action terminée depuis « À tester », resterait affichée comme avant jusqu'au
staleTime.

Mutations : `usePledge`, `usePayFinancer` et `useValidateMyPayment` passent par `useMutationWithToast`.
`useCompleteAction`, `useMoveSlot`, `useRemoveSlot` et `usePayMilestone` restent en `useMutation`
(messages propres à chaque appelant, échecs signalés par la grille, échec partiel d'un paiement de
jalon) ; la raison est en commentaire sur chacune.

---

## 4. `actionEditor` : ce qu'il ouvre

Sans `actionEditor.enabled`, la section est **en lecture seule** : aucune modale, pas de
« Nouvelle action », clic sans effet sur les actions et les créneaux. Avec, le contexte
`CompactModalContext` fournit l'ouverture des modales à tout le tableau de bord, et
`CompactActionDialogs` les monte :

| Modale | Ouverte depuis |
|---|---|
| **Fiche d'action** (`editAction`) | Clic sur une action (panneau Actions, « À payer », actions d'un jalon dans « Coûts et financement »), clic sur un créneau de « Ma journée » ou du calendrier. La fenêtre se pose à droite de celle qui l'ouvre (`dock`). Déplacer, étirer, déposer ou retirer un créneau de l'action ouverte la ferme (`useCloseEditorOf`) : son formulaire aurait réécrit les dates et le temps d'avant. |
| **Vue « Avancement »** (`editAction`, `view: "progress"`) | Case d'une action à sous-tâches ; « Terminer » refusé faute de temps déclaré (`noTime`). |
| **Fiche personnelle** (`personalAction`) | Clic sur une action personnelle (parent : soi, un événement…), d'un créneau ou d'une file de « Ma journée ». La fiche d'action passe par le projet parent, qu'elle n'a pas : celle-ci la lit et l'écrit par `me` (nom, temps passé) et la termine dans le contexte personnel (`citoyens`, sans crédits), comme MyTime. Une action d'organisation n'a pas de fiche : son créneau le dit au survol et au clic. |
| **Création d'action** (`createAction`) | Bouton « Nouvelle action » (jalon et personne filtrés proposés) ; menu d'une plage tracée sur « Ma journée » ou le calendrier (dates de la plage, statut « À tester », « En cours » ou « Next » selon qu'elle est passée, en cours ou à venir). |
| **Assigner une action existante** (menu de la plage, sans modale) | Même menu : une action ouverte de l'utilisateur, ou une de ses sous-tâches, posée sur la plage. |
| **Jalon** (`createMilestone`, `editMilestone`) | Panneau Jalons, si `actionEditor.milestones` et un projet sélectionné. |
| **Ajout d'actions en lot** (`batchActions`) | Panneau Jalons (même droit que la création à l'unité) : liste à puces, statut, priorité, crédits et personnes à assigner pour tout le lot. |

Options :

- `fields` : champs de la fiche (`ACTION_EDITOR_FIELDS` de `cagnotte/schema.ts`, seule liste, que
  reprennent les deux schémas de config) ; défaut `["milestone", "dates", "contributors"]`. Avec `status`, la case d'une action à sous-tâches ouvre
  « Avancement », dont le statut « Terminé » clôt l'action.
- `closingGuard` : « À tester » et « Terminé » exigent échéance et temps déclaré, comme la fiche legacy.
- Le menu d'une plage tracée (créer, assigner) n'existe qu'avec `actionEditor`, et pas sur « Ma
  journée » d'un autre membre : on n'y pose rien à sa place.

Les modales sont celles de cagnotte (`@/modules/cagnotte/components/editors`) : droits, champs et
écritures sont décrits dans [Module Cagnotte](18-module-cagnotte.md).

---

## 5. Voir aussi

- Schéma et props de la section : [05 § `compactDashboard`](05-schemas-sections.md#compactdashboard).
- Tests du module : [15 § Compact](15-tests.md).
