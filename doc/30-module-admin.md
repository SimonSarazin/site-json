[← Retour à l'index](README.md)

# Module Admin — back-office config-driven (`/admin`)

> ⚠️ À ne pas confondre avec l'[Admin Panel](24-admin-panel.md) (`src/components/admin/AdminPanel.tsx`),
> le drawer d'édition **du JSON de config** en mode dev. Ce document décrit `src/modules/admin/` :
> la **page d'administration du site** (`/admin`) destinée aux admins du costum — gestion des membres,
> du contenu, import/export CSV, référencement et modération. Byte-compatible avec l'admin legacy
> (`co2/admin/*`) via le backend cocolight.

**Sommaire**

- [Vue d'ensemble](#vue-densemble)
- [Activation et accès](#activation-et-accès)
- [Onglets (`tabs`)](#onglets-tabs)
- [Les sections](#les-sections)
- [Validation de la config](#validation-de-la-config)
- [i18n, mobile, dark mode](#i18n-mobile-dark-mode)
- [Limites connues / backlog](#limites-connues--backlog)
- [Voir aussi](#voir-aussi)

---

## Vue d'ensemble

Le module (`src/modules/admin/`, jumeau architectural du module profil) compile le manifeste
`config.admin` en une page d'administration complète : `route → AdminPage → AdminRenderer (onglets)
→ AdminSectionRenderer (sections)`. **Zéro code par site** : tout est déclaré en JSON, validé par
`AdminSectionSchema` (Zod, `src/modules/admin/schema.ts`).

C'est l'équivalent moderne du `htmlConstruct.adminPanel.menu` legacy (lui aussi config-driven).

La page est un **client island** : rien n'est rendu avant hydratation (les droits sont
permission-dépendants, pas de prefetch SSR). Deep-links : `/admin` et `/admin/:tabId`
(bidirectionnel — le clic d'onglet met l'URL à jour, l'URL pilote l'onglet actif).

L'entrée « Administration » est proposée dans le **menu avatar** et la **palette Ctrl+K**, gatée
par `isAdminEntryVisible` (`lib/adminEntry.ts`) — jamais de lien vers une page qui refusera.

## Activation et accès

```jsonc
"admin": {
  "enabled": true,                       // défaut true ; false = page désactivée
  "title": { "fr": "Administration" },   // h1 (optionnel)
  "access": { "min": "siteAdmin" },      // accès minimum à la page
  "tabs": [ /* voir ci-dessous */ ]
}
```

**Entrée « Kanban » du menu avatar** (`auth.menu.kanban` — cf. [doc/23-module-auth.md](23-module-auth.md),
section `config.auth.menu` ; PAS dans `admin` : le kanban n'oblige pas à activer le back-office) : une entrée
« Kanban » dans le **menu avatar** (`AuthMenu`, au même niveau que Profil / Administration, layouts desktop et
mobile). Sa cible et sa visibilité sont décidées par `resolveKanbanEntry` (`lib/adminEntry.ts`, testée dans
`adminEntry.test.ts`), indépendamment de `admin.enabled`/`access.min` ; `"auth": { "menu": { "kanban": false } }`
la masque dans tous les cas. Deux situations, selon `config.kanban` (`resolveKanbanConfig`, [doc/40](40-module-kanban.md)) :

- **module `kanban` activé** sur le site (`"kanban": {}`, `true` ou des réglages) : la page **`/kanban`** du
  site, dans le même onglet, **sans autre clé à déclarer** (`auth.menu.kanban: true` est alors redondant).
  Visible des admins du porteur (superAdmin compris), des **membres** d'une organisation et des
  **contributeurs** d'un projet (`entity.isMember()` / `entity.isContributor()`), à qui le serveur ouvre le
  tableau ; rien sur un porteur qui n'est ni organisation ni projet. Cas de Sport Santé Bien-être ;
- **sans le module** : **opt-in** `auth.menu.kanban: true` → la vue kanban des actions de la plateforme,
  **dans un nouvel onglet** : `<serverUrl>/#@<costumSlug>.view.actions` (ex.
  `https://www.communecter.org/#@tiersLieux.view.actions`). Visible des **admins du costum uniquement**
  (`resolveAdminAccessLevel ≥ siteAdmin`, superAdmin compris). Le slug est celui du **costum actif**
  (`useCocolight().entity.slug`, résolu depuis le `VITE_SLUG` du déploiement — même source que le scoping
  d'`AdminResourceTable`), la base est `getServerUrl()` (`VITE_SERVER_URL`, `www.communecter.org` sur tout le
  parc). Composition testée : `lib/platformKanbanUrl.ts`. Sans slug de carrier résolu, l'entrée n'apparaît
  pas (pas de lien cassé). Cas de tiers-lieux et de la fédération des CAE.

Trois niveaux (`AdminAccessLevelSchema`, du plus fort au plus faible) :

| Niveau | Qui | Résolution (`resolveAdminAccessLevel`) |
|---|---|---|
| `superAdmin` | admin plateforme | `me.isSuperAdmin()` / `isAdminPlatform()` |
| `siteAdmin` | admin du **carrier** costum | `entity.isAdmin()` sur le carrier |
| `entityAdmin` | admin de l'entité éditée | prévu par-ligne (non résolu par-ligne à ce jour) |

`access` se déclare à **trois niveaux** : page (`admin.access.min`), onglet (`tabs[].access`),
et **section** (`sections[].access`) — le plus restrictif gagne (chaque niveau est un gate).
NB : l'export a un plancher **backend** `superAdmin` non contournable par config.

## Onglets (`tabs`)

```jsonc
{ "id": "content", "label": { "fr": "Contenu" }, "icon": "database",
  "access": "siteAdmin",                    // optionnel
  "condition": { "isConnected": true },     // optionnel — VisibilityCondition (cf. doc 19)
  "sections": [ /* … */ ] }
```

- `condition` utilise le **même moteur de visibilité** que les sections de page
  (`useVisibilityList`) ; elle est évaluée par l'AdminRenderer **et** les tuiles du dashboard.
  La palette Ctrl+K **exclut** les onglets porteurs d'une condition (le moteur vit dans des
  hooks React, inévaluable hors composant — mieux vaut aucun raccourci qu'un raccourci vers un
  onglet masqué).
- Sans `tabs`, la page rend un dashboard seul (la dérivation automatique depuis
  `profiles.addConfig` prévue au plan n'est **pas implémentée** — déclarer les onglets).

## Les sections

8 types builtin (résolus par le `switch` d'`AdminSectionRenderer`) + **2 sections génériques
pré-enregistrées par le module lui-même** — `invitation` et `ownershipMigration` : elles
s'activent par simple JSON, **sans une ligne de code costum** (`registerAdminSection` appelé en
side-effect au chargement du module, core/eager) —
+ sections costum via `registerAdminSection` (type libre non-builtin).

### `dashboard`

`{ "type": "dashboard", "title": { … } }` — sans autre config, les tuiles sont **dérivées**
des sections `resource` des onglets **visibles** (compteur total + badge « à valider » si la
resource gère la validation, via `searchCostum` variant admin, count serveur) + une tuile
Modération (taille de la file) si l'onglet existe. Chaque tuile est un vrai lien `/admin/<tab>`.

**KPIs déclarés (opt-in)** — `kpis: []` ajoute des tuiles AVANT les dérivées (même anatomie de
Card ; champs communs `label` / `hint` / `icon` (nom lucide, DynamicIcon) / `linkTo`) :

```jsonc
"kpis": [
  { "type": "searchCount",            // compteur d'un périmètre de recherche
    "label": { "fr": "Créneaux actifs" }, "entityType": "answers",
    "source": { /* mêmes baseParams que searchProStatic */ },
    "trend": "monthly" },             // + évolution : créations mois courant vs précédent
  { "type": "membersPending", "label": { "fr": "Pros inscrits" } },  // carrier toBeValidated
  { "type": "analyticsVisitors", "label": { "fr": "Usagers actifs" } } // état « à raccorder »
]
```

- `searchCount` : count de la 1ʳᵉ page seul ; avec `trend: "monthly"`, charge le périmètre complet
  (`useSearchAllResults`, clé `ADMIN_QUERY_KEYS.KPI_SEARCH_PREFIX`) et dérive la tendance des
  `created` (`lib/kpiTrend.ts`, pur + testé). Limite : les **suppressions ne sont pas historisées**
  → on compare les créations, pas les totaux historiques ; tendance rendue seulement sur périmètre
  complet.
- `membersPending` : membres du carrier en attente de validation (même source que la section `members`).
- `analyticsVisitors` : tuile **placeholder explicite** — le moteur n'a aucune API de LECTURE
  d'audience (`IntegrationsLoader` = tracking sortant uniquement) ; brancher un jour un outil RGPD
  (Matomo…) transformera ce type en vraie source.

### `members`

```jsonc
{ "type": "members",
  "filters": ["toBeValidated", "isAdmin", "isInviting", "text"],  // onglets/outils affichés
  "actions": ["invite"] }                                          // absent = tout affiché
```

Gestion de la communauté du **carrier** : réutilise `MemberListRenderer`/`useEntityMembers`/
`InviteMemberDialog` du module profil. Les requêtes des onglets non déclarés dans `filters`
ne sont **pas** lancées. `actions` gate le bouton « Inviter ».

### `resource` — la table de contenu (CRUD)

```jsonc
{ "type": "resource", "entityType": "poi",
  "label": { "fr": "Équipements" },
  "source": { "defaultFilters": { "type": "recoveryCenter" }, "defaultSortBy": { "name": 1 } },
  "columns": ["name", { "path": "address.addressLocality", "label": { "fr": "Commune" } },
              { "path": "medias", "label": { "fr": "Audio" }, "type": "audio" },
              { "path": "structure.name", "sortable": false }],  // sortable:false = colonne non triable (cf. answers)
  "create": "inherit", "edit": "inherit",       // false | "inherit" | "add-<key>"/"edit-<key>" | create: {"coform": "<formId>"}
  "createDefaults": { "category": "appel-projet" },  // valeurs semées dans la modale d'AJOUT (modales d'entité seulement)
  "preview": { "type": "coform-answer", "editButton": true },  // détail au clic sur une ligne (opt-in)
  "rowActions": ["edit", "delete", "validate", "reference", "setFeatured"],
  "exclusiveField": "featured",                 // EXIGÉ par `setFeatured` (sans lui : action absente)
  "restrictActionsToOwned": false,              // true = fiche non possédée → lecture + `reference` seuls
  "bulkActions": ["validate", "export", "delete", "transfer"],
  "transferFrom": "sportSanteBienetre" }        // EXIGÉ par `transfer` (sans lui : bouton caché)
```

- `source` = mêmes `baseParams` que `searchProStatic` (`SearchBaseParamsSchema`) — y compris la clé
  sucre **`costumSubType`** (sous-type de costum : natifs + référencés annotés, cf.
  [07-module-search](07-module-search.md)) qui remplace un `defaultFilters.type` quand la
  collection est multi-forms.
- **Mode admin** (dès que `validate` ∈ rowActions ou `status` présent, **hors**
  `status.mode: "statusField"` **avec au moins un état dans `states`** — sans `states`, le mode
  statusField est inerte et la table retombe en mode admin, `AdminResourceTable.tsx:135-140`) :
  la recherche passe par l'endpoint admin
  (`globalautocompleteadmin`, documents **complets**, `preferences` lisible) → badge/filtre
  « En attente / Validé », actions de validation contextuelle. `defaultFields` y est
  ignoré (résolution d'édition costum + forms préremplis l'exigent) — **sauf `events`**, que le
  legacy réduit même sur la route admin (`getSimpleEventById`) : la table envoie alors la projection
  explicite `[...champsProjetes, "preferences"]`, qui reprend les racines des `columns`, de
  `status.field`, d'`exclusiveField` **et des `source.defaultFields`** — pour `events`, ces derniers
  sont donc honorés, pas ignorés. (`AdminResourceTable.tsx:212`)
- `create`/`edit: "inherit"` : la création prend le form **costum** du site s'il en existe un pour
  ce type (`config.costumForms`), l'édition suit la résolution publique (`editModalMatch`,
  par-ligne). Clé forcée `add-<key>`/`edit-<key>` possible ; `false` = lecture seule.
- **`create: { "coform": "<formId>" }`** (resources `answers`, 08/10) : les réponses CoForm n'ont
  **aucune modale d'entité** (ni standard, ni costumForm — `resolveCreateModal` rend `null`, donc
  pas de bouton). Cette forme fait ouvrir au bouton « Créer » le **`CoFormModal`** du form — la même
  modale que le bouton public `addButton.coform` de `searchProStatic` — monté au premier clic
  (chunk coform à la demande). Après soumission : invalidation des tables/tuiles admin **et** des
  surfaces publiques (`publicSurfaceKeys` — la réponse créée est une ligne de plus sur la liste
  publique, que `useCoFormFinalMutation` n'invalide pas). **Rien à la fermeture** : CoForm n'écrit
  rien avant la soumission finale (brouillon local, fichiers envoyés au submit), et un `refetch()`
  doublait la requête déjà relancée par l'invalidation (review MR 84). L'id est validé
  ObjectId 24 hex (même contrat qu'`answerCopy.targetForm`) ; forme objet, et non une chaîne au
  format deviné, parce qu'un id de form **n'est pas** une clé de modale (`audit:config` vérifie les
  `add-<id>` contre le registre). `createCoformId` / `resolveCreateModal` sont **exclusifs** : un
  seul des deux porte le bouton. **`createDefaults` est refusé** avec cette forme (refine du
  schéma) : ses clés sont des champs de modale d'entité, le `CoFormModal` s'ouvrirait vide sans le
  dire. Consommateur : Ekilib.re, onglet Modération des créneaux.
- **`preview`** (opt-in, 08/10) : **détail d'une ligne au clic** — la ligne entière est la cible
  (`cursor-pointer`), plus une action « Aperçu » dans le menu de ligne pour le **clavier** (une ligne
  cliquable n'est pas focusable). Même coque (`dialog`) et même contenu que les listes publiques
  (`SwitchDetailsMode` → `Preview.tsx`, dispatch sur `preview.type`) ; avec `coform-answer` +
  `editButton: true`, le modérateur **corrige la réponse depuis la modération** (re-fetch frais puis
  `CoFormModal`, cf. [07-module-search](07-module-search.md)). **Types admis** (refine du schéma,
  `ADMIN_PREVIEW_TYPES`) : ceux qui n'écrivent rien — `default`, `resource`, `resource-directory`,
  `testimonial` — et `coform-answer`, qui signale ses éditions. `facets`, `structure`,
  `poi-amenities`, `news` et `event` écrivent depuis le détail **sans prévenir la table** (édition,
  suppression, participation) : elle resterait périmée, ils sont refusés tant qu'ils ne relaient pas
  `onEdited`.
  Les cellules qui portent un **contrôle** — sélection, lecteur `audio`, actions — gardent leurs
  clics (`stopRowClick`, cf. `sections/rowPreview.ts` ; React fait remonter jusqu'à la ligne les
  clics du menu, pourtant portalé), et le clic qui **termine une sélection de texte** n'ouvre rien
  (copier un e-mail ou un code postal **au glisser** reste possible ; un double-clic, lui, ouvre le
  détail dès son premier clic — limite assumée) — contrat partagé avec `answerCopy`.
  **Consulter ne coûte aucune requête** : fermer le détail ne recharge rien. Une **correction** faite
  depuis le détail (`editButton`) remonte par `onEdited` ([07-module-search](07-module-search.md)) :
  la table invalide alors ses clés `admin-*` (tables + tuiles) **et** les surfaces publiques, comme
  pour un changement de statut. Sans ce bloc, zéro changement : les lignes ne réagissent pas au clic.
- **`createDefaults`** (opt-in, **modales d'entité seulement** — refusé avec `create.coform`) :
  valeurs **semées dans la modale d'AJOUT** ouverte depuis cette
  section, fusionnées **par-dessus** les défauts dérivés du form (`fields.<nom>.default`) — donc une
  clé absente garde son défaut normal. Ce sont des valeurs de **FORMULAIRE**, injectées sans passer
  par le `read` du champ : un `switch` attend `true`, pas la valeur serveur `"true"` que son `write`
  (`coerce:boolString`) produira. Une chaîne y fait échouer la validation Zod du champ et bloque
  « Suivant » (vécu sur l'onglet MSS de SSBE, 24/09 — test `ssbeOrganizations.createDefaults.test.ts`). **Jamais en édition** (l'entité fait foi : écraser son seed
  par une valeur d'onglet réécrirait une fiche à l'insu de l'admin).
  C'est la réponse au patron « un onglet = un sous-ensemble » : une table filtrée par son `source`
  (ex. `defaultTags: ["Appels à projets"]`) ouvre le form **déjà positionné** sur le sous-type que
  l'onglet impose, au lieu d'exiger un form costum **cloné par sous-type** pour ne varier qu'un
  défaut. Consommateur actuel : `config.prod.parent62.json` (onglets `appels-projets` /
  `offres-emploi`, champ `category`).
  ⚠ Les clés sont des **noms de champs du form résolu par `create`** : une clé inconnue de ce form
  est **ignorée** (`applyCreateDefaults` filtre sur le descripteur) — pas d'erreur, mais pas de
  semis non plus, donc vérifier l'orthographe contre `costumForms.<id>.fields`.
  (`src/modules/profil/forms/createDefaults.ts`, `EntityFormModal.tsx`)
- **Édition = entité COMPLÈTE** : la ligne de liste (résultat `searchCostum`) est **allégée** — sans
  les champs `images`/`files` fusionnés par `about`. `openEditEntity` **recharge l'entité full par id**
  via `me.poi/organization/project/event({ id })` (mapping `EDIT_LOAD_METHOD` :
  `poi→poi, organizations→organization, projects→project, events→event`) **avant** d'ouvrir le form ;
  sinon le seed galerie (`getGalleryImages` / `data.files`) est vide → galerie/documents **existants**
  invisibles à l'édition. Repli sur la ligne allégée si le chargement échoue (au moins le form s'ouvre).
  Le flag costum-admin (`setCostumAdminAuthorized`) est reposé sur l'entité rechargée
  (`grantCostumAdmin`). (`src/modules/admin/sections/AdminResourceTable.tsx`)
- **Rendu des dates en cellule** (`formatCell`, `resourceHelpers.ts`) : une colonne pointant un
  timestamp backend (`created`/`updated`) rend une date **longue fr, sans heure** (`formatDateLong`,
  ex. « 14 juin 2026 »). Formats acceptés : `Date` (revivifié par la lib sur `serverData`),
  MongoDate `{ sec }` (**secondes** epoch → `sec*1000`), `{ $date }` (nombre/chaîne), et
  `{ $date: { $numberLong } }`.
- **Colonne audio** : la forme objet d'une colonne accepte `type: "text" | "audio"` — `type` est
  optionnel et le schéma ne porte **aucun** défaut (`AdminColumnsSchema`, `schema.ts:62-63`) : toute
  colonne sans `type` (ou avec `"text"`) rend la cellule en texte, le défaut vit dans le rendu
  (`AdminResourceTable.tsx:622-624`), pas dans le schéma.
  `{ "path": "medias", "label": { "fr": "Audio" }, "type": "audio" }` rend un `AudioPlayer` compact
  alimenté par le **1ᵉʳ `medias[]` de `type: "audio"`** de la ligne (ou par la valeur si c'est
  directement une URL ; `—` si rien) ; la cellule passe en `min-w-[13rem]` au lieu du `truncate`.
  ⚠ `AdminColumnsSchema` est partagé avec la section `reference`, mais celle-ci **ignore `type`** :
  elle rend toujours `formatCell` (`AdminReferenceSection.tsx:202`) — une colonne `audio` y passe la
  validation et s'affiche en texte, **sans message**. `type` n'a d'effet que dans `resource`.
- **`restrictActionsToOwned`** (booléen opt-in, à écrire explicitement — aucun défaut Zod appliqué
  au runtime ; absent = comportement historique) : sur une ligne **non possédée**
  (`serverData.source.keys` ∌ slug du costum — référencée ou étrangère), `edit`, `delete`,
  `validate`, les actions « Marquer : <état> » du mode `statusField` et `setFeatured` sont
  **masqués** ; seules la lecture et l'action `reference` (Référencer / Retirer la référence)
  restent. C'est le gate du patron « une vue Structures (fiches du site) + une vue Référencement
  (curation) ». ⚠ C'est un gate d'**affichage**, pas la vérité des droits : le backend reste
  l'autorité (un superAdmin peut éditer une étrangère). Consommateur actuel :
  `config.prod.maison-sport-sante-la-tampon.json:2962` (onglet Structures).
  (`AdminResourceTable.tsx:603`)
- **`setFeatured` + `exclusiveField`** — couple **obligatoire** : l'action « Mettre à la une /
  Retirer de la une » n'apparaît que si `rowActions` contient `setFeatured` **et** que
  `exclusiveField` est renseigné (les deux à écrire explicitement en JSON ; sans `exclusiveField`,
  l'action est absente **sans aucun message**). `exclusiveField` est le chemin pointé d'un booléen à
  **exclusivité** (ex. `featured`) : au clic, `runExclusiveFlag` pose d'abord la **cible**
  (`entity.updateField`), puis dé-marque en **best-effort** les fiches déjà à `true` retrouvées par
  une **recherche serveur dédiée** (`fetchFlagged`, sur le périmètre `source` de la resource —
  jamais les lignes chargées de l'infinite scroll, jamais les filtres UI transitoires). Un double
  flag transitoire est bénin ; l'ordre inverse laissait zéro flag en cas d'échec. Les unsets en
  échec ne sont pas propagés : ils déclenchent le toast `useSetExclusiveFlag.partialUnset`.
  Invalidation : `admin-*` + `SEARCH_STATIC_LIST_PREFIX` + `blog:*`. Consommateur actuel :
  `config.prod.maison-sport-sante-la-tampon.json:2922` (`"exclusiveField": "featured"` sur le fil
  actualités). (`lib/exclusiveFlag.ts`, `hooks/useSetExclusiveFlag.ts`)
- ⚠ **Ne JAMAIS viser `preferences.*`** dans `columns` ni dans `source.defaultFields` : la
  projection dérivée (`champsProjetes`) reprend telle quelle la **racine** de chaque chemin, or
  `preferences` est un champ **interdit** du legacy (`SearchNew::checkFields`) — il est retiré par
  `unset()`, ce qui rend le tableau PHP non séquentiel et **casse toute la projection Mongo**
  (documents réduits à `_id`). Résultat : le tableau se vide **intégralement, sans message**. Vaut
  là où la projection dérivée part sur la route **publique** (mode `statusField`). Sur la route
  admin, `checkFields` ne s'applique pas — c'est précisément pourquoi la branche `events` y ajoute
  `preferences` en dernière position, pour le badge `toBeValidated`.
  (`AdminResourceTable.tsx:162` et `:210-212`)
- Recherche plein-texte (300 ms), tri serveur par colonne (clavier + `aria-sort`), scroll infini
  par 10 avec compteur « X affichés sur Y ».
- **Bulk** : sélection par lignes (l'en-tête sélectionne les lignes **chargées** ; la sélection se
  réinitialise quand recherche/filtre/tri changent), progression x/y pendant les boucles, et en cas
  d'échecs partiels les éléments en échec **restent sélectionnés** avec action « Réessayer ».
- **`bulkActions: ["transfer"]` + `transferFrom`** — couple **obligatoire** : `transfer` ouvre, sur
  la sélection cochée, le dialog de **migration d'appropriation** en mode `ids[]` (le même que la
  section `ownershipMigration`). `transferFrom` porte le slug du costum **cédant** ; sans lui le
  bouton reste **invisible** (`canBulkTransfer = bulkActions.includes("transfer") && !!resource.transferFrom`,
  `AdminResourceTable.tsx:264`), sans aucun message. Le cédant vient de la config et non des fiches :
  les lignes de `searchCostum` ne projettent pas toujours `source`.
- **Create/edit depuis l'admin — rester sur place + rafraîchir la liste** (côté *config* du form
  costum, pas du schéma admin) : un form costum ouvert **depuis** l'admin (ex. articles parent62)
  pose `mutation.navigateOnSuccess: false` → pas de redirection vers `/profil/{slug}` au succès, on
  reste sur la page admin ; et `mutation.invalidateFn.params.searchKeys` inclut le **préfixe de la
  table admin** `ADMIN_QUERY_KEYS.RESOURCE_PREFIX(entityType)` (ex. `"admin-poi"`, le `queryKeyPrefix`
  du `useSearchQuery` de la table) → le nouvel élément apparaît **immédiatement** dans la liste (create
  ET edit), en plus du fil concerné (ex. `blog:<slug>`). Sans ces deux réglages, le create rediligerait
  hors admin et la table ne se rafraîchirait pas.
- `status` — deux modes (`status.mode`) :
  - `costumFlag` (défaut) : présence = mode admin (flag `preferences.toBeValidated[slug]`,
    comportement historique ci-dessus) ;
  - `statusField` (câblé le 31/07/2026, décision 2026-07-07) : le statut est un **champ métier**
    de `serverData` (`field`, chemin pointé) à valeurs dans `states` — colonne **badge toné**
    (tokens `bg-badge-*`, mêmes couleurs que les cartes publiques), **filtre serveur** par état
    (match exact ; les rows sans le champ ne sortent que sur « Tous »), actions par-ligne
    « Marquer : <état> » (gate `rowActions:["validate"]`) via `entity.updateField`
    (UPDATE_PATH_VALUE — un `$set` ciblé, pas un save d'answer complet). La recherche reste sur
    l'endpoint **public** (pas de variant admin), mais **pas en documents complets** : sur `fields`
    vide, la route publique RÉDUIT les documents (mesuré sur organizations, poi et answers — d'où
    colonnes vides et toggle Référencer aveugle). La table envoie donc une **projection explicite
    dérivée de la config** (`champsProjetes`) : un socle fixe + la **racine de premier niveau** de
    chaque `columns[].path`, de `status.field`, d'`exclusiveField` et des `source.defaultFields`.
    Règle utile au configurateur : **tout champ à afficher ou à filtrer doit avoir sa racine
    présente dans l'une de ces quatre sources**, sinon il n'est pas projeté et revient vide.
    L'invalidation post-mutation couvre `admin-*` **et** toutes les surfaces publiques via
    `publicSurfaceKeys(slug)` (`src/lib/queryKeys.ts`) — listes search + compteurs, agenda, fil blog —
    le même jeu de clés que valider / référencer / supprimer. (Avant le 07/09/2026 : seulement les
    deux listes statiques ; un `publicationStatus` marqué depuis l'admin laissait le fil d'actualités
    sur son cache.)

    ```jsonc
    "status": { "mode": "statusField",
      "field": "answers.<formKey>.<suffixe>",           // ex. select « Administration » d'une answer
      "states": [ "En attente",                          // forme courte
        { "value": "Réfusé",                             // valeur brute VERBATIM (legacy accentué)
          "label": { "fr": "Refusé" },                   // affichage corrigé
          "tone": "negative" } ] }                       // positive | pending | progress | negative
    ```
    `cascade`/`notifyEmail` du contrat initial sont **retirés** (cascade legacy intrinsèque ;
    email de statut = hook costum backend). Premier consommateur : modération des créneaux
    Ekilib.re (answers CoForm, cf. `doc-projets/maison-sport-sante-la-tampon.md` §9.7).

    ⚠ **Lecture ≠ écriture pour les answers** : `field` est le chemin **Mongo imbriqué**
    (`answers.<formKey>.<clé>`) — c'est lui que consomment le filtre serveur et l'écriture
    `UPDATE_PATH_VALUE`. Mais les **hooks costum de recherche aplatissent** les champs d'answer au
    top-level de la ligne en supprimant `answers.*` (ex. `SportSanteBienetre::searchAnswers` pose
    aussi `name`/`structure`/`address` à la racine). La lecture (badge, action courante) passe donc
    par `readStatusValue` (resourceHelpers) : chemin complet d'abord, **repli sur la clé feuille à
    plat**. Les `columns` d'une resource answers doivent viser la **shape aplatie** (`name`,
    `structure.name`, `<formKey+clé>` à plat…), pas les chemins imbriqués.
  - ⚠ **Corollaire — `"sortable": false` sur ces colonnes-là.** Chaque en-tête est un bouton de tri
    **serveur** : il écrase `defaultSortBy` par `{[path]: dir}`. Or une colonne aplatie par le hook
    est FABRIQUÉE après la requête Mongo — donc après le tri et après la pagination : trier dessus
    ordonne sur une clé absente (ordre arbitraire, identique en asc et desc) tout en perdant l'ordre
    par défaut, et déstabilise le skip/limit du scroll infini. Poser `sortable: false` rend un
    libellé simple ; seuls les **vrais champs Mongo** (`created`, `updated`…) restent triables.
    Posé en config réelle : `config.prod.sport-sante-bien-etre.json` → onglet `moderation`.

### `import`

```jsonc
{ "type": "import", "entityTypes": ["poi", "organizations"] }   // z.enum : 5 types importables
```

CSV (papaparse) → `shapeImportRow` (alias d'adresse pliés, tags splittés, `addressCountry` dérivé
du CP — DOM en ISO propre : 974xx → RE) → **préversion géocodée** (`previewImport` : commune
résolue `localityId` + geo, rapport d'erreurs CSV) → import chunké avec barre de progression
(`importElements`). Un « Modèle CSV » téléchargeable par type. Après import : rapport d'erreurs
**par ligne** téléchargeable (`res.elements[].msgError`). Pendant un import : garde de navigation
(beforeunload + blocker SPA avec confirmation). Un type de config hors liste échoue à la
validation (et un filet runtime toast le signale).

### `export`

```jsonc
{ "type": "export", "entityTypes": ["poi", "organizations", "projects", "events"] }
```

Export CSV du costum (`exportElements` + `toCsv`), filtre par statut de validation.
**Réservé super-admin** (plancher backend).

### `reference`

```jsonc
{ "type": "reference", "entityTypes": ["poi", "organizations"], "columns": ["name"],
  "search": {                                    // ciblage des CANDIDATES (optionnel)
    "openData": "optOut",                        // "optIn" (défaut code) | "optOut" | "off"
    "defaultFilters": {                          // vivier commun à toutes les collections
      "source.keys": "sportSanteBienetre",      // rattaché à ce costum (voir ⚠ ci-dessous)
      "address.postalCode": { "$in": ["97430", "97418"] } },
    "defaultFiltersByType": { "events": { "…": "…" } } },   // ciblage PAR collection
  "moderateReferenced": false }   // opt-in : les référencés arrivent "à modérer"
```

Deux sous-onglets : « Rechercher & référencer » (recherche **globale hors costum**) et
« Référencés » (+ retrait). Pose/retire `reference.costum` (endpoint `setsource`). `columns` =
colonnes de données (défaut Nom/Commune) ; Type (badge) et Action restent fixes.

**Filtres des candidates** (`search`, `buildOpenSearchFilters`, `AdminReferenceSection.tsx:40`) —
trois couches, dont deux seulement sont configurables :

| Couche | Configurable | Contenu |
|---|---|---|
| Politique **open-data** (`search.openData`) | oui, au niveau section | `optIn` = fidèle legacy (`preferences.isOpenData: true`) · `optOut` = tout sauf refus EXPLICITE (`{ $nin: [false, "false"] }`) · `off` = aucun filtre open-data |
| Ciblage du vivier | oui | `search.defaultFilters` (commun à toutes les collections) ⊕ `search.defaultFiltersByType.<collection>` fusionné **par-dessus** le commun |
| Garde-fous du déjà rattaché/référencé | **non** | `$nin` sur `reference.costum` et `source.keys` (le costum courant), fusionnés **même-clé** par-dessus la config : un ciblage `source.keys` devient `$in` et s'unionne au `$nin` de garde |

⚠ **Cibler la provenance : `source.keys` exige un backend récent.** `source.keys` est le tableau de
TOUS les costums auxquels l'élément est rattaché ; `source.key` est sa source principale (colonne
« Provenance »). Un ciblage `source.keys` est fusionné avec la garde `$nin` sur la même clé →
`{ $in, $nin }`. Avant le correctif `7b19f871` de `citizenToolKit` (sur `master`), `SearchNew::searchFilters`
n'appliquait **qu'un opérateur par clé** : `$nin` gagnait, le `$in` était perdu **en silence** et tout
le vivier remontait (autres provenances, provenance vide — constaté sur Ekilib.re le 21/09/2026 :
transiter / cocityPrez / LaReunionDesTiersLieux dans le vivier `sportSanteBienetre`). Depuis ce
correctif (sondé actif en dev et en prod le 24/09), `source.keys` filtre correctement — c'est le
ciblage retenu par Ekilib.re. Sur un backend **sans** ce correctif, cibler `source.key` (scalaire, clé
distincte de la garde) : il marche partout, mais ne retient que la provenance **principale**.

⚠ Le `.default("optIn")` du schéma **ne tourne jamais** (la config n'est pas parsée par Zod au
runtime) : sans clé `openData` écrite explicitement, c'est le repli **code** `search?.openData ?? "optIn"`
(`AdminReferenceSection.tsx:46`) qui s'applique — même valeur, mais l'origine du défaut est là.
Sans bloc `search` du tout, le comportement reste le legacy historique. Consommateur actuel :
`config.prod.maison-sport-sante-la-tampon.json` (`"openData": "optOut"` + `defaultFilters`).

**Sous-types de costum** (quand la collection porte ≥ 1 form costum déclarant `subType`, cf.
[28-module-formengine](28-module-formengine.md)) : le référencement pose EN PLUS l'**annotation**
`reference.costumTypes.<slug> = <subType>` — jamais les champs cœur (`type`, `tags`) de l'entité,
qui portent la sémantique d'un autre site. Multi-form (institut-bleu : `document` + `financement`
sur `poi`) → sélecteur « Rattacher comme » au référencement ; l'onglet Référencés gagne une colonne
**Sous-type** avec un sélecteur par ligne (« Classer/Reclasser » — filet quand l'annotation a raté,
et rattrapage de l'existant). Le retrait nettoie l'annotation (best-effort ; une orpheline est
inerte, le périmètre costum s'applique en `$and` au-dessus). Les écritures passent par
`entity.updateField` (voie haut-niveau BaseEntity — jamais `endpointApi` brut) ; la valeur écrite
est la clé **canonique** `subType` (clé typeObj), jamais l'id du form ni le libellé. Les pages et
onglets consomment ensuite la clé sucre `costumSubType` (cf. [07-module-search](07-module-search.md)).

`moderateReferenced: true` pose `preferences.toBeValidated.<slug>` (SCOPÉ, jamais le booléen
global) via **`carrier.validateGroup(type, id, false)`** — l'endpoint d'autorité costum-admin des
deux backends, PAS `updatepathvalue` (sur une entité étrangère, l'admin costum n'a pas les droits
d'élément : le Node durci refuserait). Échec visible (toast `referencedUnmoderated`).
(`src/modules/admin/sections/AdminReferenceSection.tsx`, `hooks/useReferenceElement.ts`,
`src/modules/search/lib/costumSubType.ts`)

**Panneau de filtres** (`filters`, opt-in) : mêmes props que la section `filters` d'une page
(`filterGroups`, `filtersByAnswers`, `filtersByPath`, `defaultOpenGroups`…) — typiquement recopiées
de la page annuaire du site. Le panneau s'affiche à gauche des sous-onglets (son champ texte est
masqué : celui de la section sert) et ses choix s'ajoutent à CHAQUE recherche, avec la même
traduction que `searchProStatic` (`searchByFieldsToQuery`, `lib/referenceFacets.ts`) : tags cochés →
`searchTags`, facettes → `defaultFilters` composés sous ceux de la section (un `$nin` de garde reste,
composé avec le `$in` de la facette), zones → `locality`. Les groupes **réseaux**
(`filterType: "sourceKey"`) ne s'affichent et ne s'appliquent que sur « Référencés » et « Sourcés » : la recherche de
candidates porte sur ce qui n'a pas la source du site, un filtre par source y contredirait le vivier.
L'état est propre à la section (provider local) et se reflète dans l'URL de `/admin`, comme sur une page.
Consommateur : `config.prod.tiers-lieux.json` (filtres de `/lieux`).

**Sous-onglet « Sourcés »** (`showSourced: true`, opt-in) : les éléments dont `source.keys` contient le
slug du site (créés ou rattachés par lui), filtrés par le panneau comme « Référencés », avec l'action
**Retirer la source** (`op: "detach"` de `useReferenceElement` → `removeFromSource`, SET_SOURCE
remove/source), derrière une confirmation : le site ne peut pas reposer une source retirée (add/source
est refusé), l'élément ne revient que par référencement. Port de l'onglet du même nom du
referenceTable legacy. Consommateur : `config.prod.tiers-lieux.json`.

### `moderation`

`{ "type": "moderation" }` — file des news + commentaires signalés (`getModerationQueue`),
votes « Laisser publié / C'est un abus » (consolidate + saveModerate byte-compatibles, seuil
legacy 3 votes majoritaires), modale de détail des signalements.

### `answerCopy` — reprise de réponses d'un autre form

```jsonc
{ "type": "answerCopy",
  "title": { "fr": "Créneaux du Tampon déposés sur Sport Santé Bien-être" },
  "sourceForm": "6928096adf5caf0d230e7f26",        // form SOURCE (autre site) — ses réponses sont les candidates
  "targetForm": "6a85af345d898a57cb49f029",        // form CIBLE (ce site) — DUPLICATA du source
  "source": {                                       // requête des candidates, même forme que resource.source
    "defaultFilters": { "answers.<section>.<sectionAdresse>.address.postalCode": { "$in": ["97430", "97418"] } },
    "defaultSortBy": { "created": -1 }, "indexStepList": 30,
    "searchBy": ["answers.<section>.<sectionIntitulé>"] },
  "columns": ["name", "structure.name", "address.postalCode", "created"],   // lignes APLATIES (hook costum)
  "duplicateKeys": ["name", "structure.name", "address.postalCode"],       // empreinte d'un « doublon probable » (défaut)
  "preview": { "type": "coform-answer" } }                                 // détail au clic (opt-in, LECTURE SEULE : editButton refusé)
```

Un tableau des réponses du form **source**, un bouton **« Copier »** par ligne : la copie est faite
**côté serveur** par l'action `copy` de `survey/answer/newanswer/form/<cible>` (`Coform::copyAnswer`,
legacy) — renommage du préfixe de section (le form cible est un duplicata : **mêmes ids d'inputs**),
`context`/`cterSlug`/`source` du site cible, provenance conservée (`user`, `links`, `created`),
trace **`copiedFrom`** + `copiedAt`. Idempotente : une source déjà copiée renvoie la copie existante
(`alreadyCopied`), jamais un doublon. Les inputs que le form cible ne déclare pas sont copiés quand
même et remontés (`unknownInputs` → toast d'avertissement). Les fichiers uploadés ne sont **pas**
dupliqués ; un brouillon source n'est pas copiable. **Autorisation en deux temps** (serveur) :
*qui* — super admin ou admin de l'élément porteur du form cible, lu dans **ses liens**
(`Coform::canCopyIntoForm` ; jamais le raccourci « admin du costum ambiant », qu'un admin d'un
autre costum obtiendrait en postant son `costumSlug`) ; *quoi* — le form cible **déclare ses
sources admises** dans `params.copySources` (ids de forms ; liste vide = aucune copie). Sans cette
liste blanche, une copie lirait et dupliquerait n'importe quelle réponse de la base par son id.

Le front ne passe par **aucun nouvel endpoint** : `api.endpointApi.generateAnswerFromForm({ action: "copy",
copyFrom, costumSlug })` — le contrat `GENERATE_ANSWER_FROM_FORM` tolère les clés supplémentaires
(fiche d'extension dans [`ENDPOINT.md`](../../ENDPOINT.md)). `hooks/useCopyAnswer.ts`.

**Trois états par ligne** (`lib/answerCopy.ts`, pur, testé) — calculés à partir de l'index du form
cible chargé **en entier** (`useSearchAllResults`, plafond 2 000 ; « Copier » reste désactivé tant
qu'il n'est pas complet, sinon une copie faite passerait pour « À copier ») :

| État | Règle | Action |
|---|---|---|
| **Copié** | une réponse cible porte `copiedFrom` = id de la ligne | ligne **masquée** (le nombre de masquées est affiché) |
| **Doublon probable** | une réponse cible (tracée ou non) partage l'empreinte `duplicateKeys` (valeurs trimées, casse et espaces repliés) — copie faite par un autre canal, saisie directe, ou **second dépôt homonyme** côté source | « Copier » → confirmation |
| **À copier** | ni l'un ni l'autre | « Copier » |

Les lignes chargées sont **ordonnées par état** (« À copier » avant « Doublon probable » —
`rankByCopyStatus`, tri stable : l'ordre serveur reste celui de chaque groupe) et les « Copié »
sont **masquées côté client** (la trace vit sur le form cible, le serveur ne peut pas les exclure) :
la sentinelle du scroll infini est une ligne dédiée, rendue dès qu'une page suit — une page
entièrement copiée ne bloque pas le chargement de la suivante. Les candidates ne sont pas
chargées tant que l'index cible n'est pas prêt (sans lui, on ne sait pas quoi masquer). La trace
est testée AVANT l'empreinte : la propre source d'une copie reste « Copié ». L'index est
relu à chaque montage de l'onglet (`cache: { staleTime: 0 }`) — une copie supprimée par un autre
canal cesse de compter — et « Copier » reste désactivé pendant tout fetch (première page, refetch
après une copie) ou en erreur. Après copie : la ligne passe « Copié » localement, puis invalidation
de toutes les tables `admin-*` (l'index compris) et des surfaces publiques (`publicSurfaceKeys`) —
la copie hérite du statut de la source et peut être « Validé » d'emblée. Limite connue : deux POST
strictement concurrents pour la même source (double clic au-delà du `isPending`, retry réseau)
peuvent créer deux copies — l'idempotence est un `findOne` puis `insert`, sans index unique.

**`preview`** (opt-in, 08/10) : **détail d'une candidate au clic** sur sa ligne, plus un bouton
« Aperçu » (icône, libellé accessible) par ligne pour le clavier — même coque `dialog` et même contenu
que `resource.preview` et les listes publiques (`SwitchDetailsMode` → `Preview`, ex. `coform-answer`).
L'admin **vérifie** la réponse avant de la copier. **Lecture seule** : la réponse appartient au form
source d'un **autre site** — « Modifier » écrirait dans **sa** réponse. `editButton: true` est donc
**refusé par le schéma** (`config:validate`) **et neutralisé au rendu** (la section passe
`editButton: false` : la config n'est jamais parsée par Zod au runtime, et le bloc `preview` de
l'onglet Modération a exactement la même forme — un copier-coller suffirait). « Copier » ne
déclenche pas le détail (cellule d'action, `stopRowClick`), pas plus que la fin d'une sélection de
texte ; fermer le détail ne recharge rien.

Prérequis backend, côté costum du site cible : le hook `searchAnswers` doit **aplatir la section de la
réponse** (résolution par suffixe d'input, **bornée aux forms de `params.copySources`** — sans borne un
admin lirait n'importe quel form de la base) et projeter `copiedFrom` — sinon les lignes du form source
n'ont ni colonnes ni état (`AssociationEkilibre::searchAnswers` le fait ; `SportSanteBienetre` non).
Un filtre `defaultFilters` peut être un `$or` (map chemin → opérateur, cf. `SearchNew::searchFilters`) :
Ekilib.re l'utilise pour attraper le CP dans l'adresse principale **ou** dans les lignes « lieu de pratique ».
`notSourceKey: true` est posé d'office sur la requête des candidates (elles appartiennent à un autre
site) ; la garde « non-admin → Validé » du hook exclut les réponses étrangères du public.
(`src/modules/admin/sections/AdminAnswerCopySection.tsx`, `lib/answerCopy.ts`, `hooks/useCopyAnswer.ts`)

### `formCoverage` — qui a répondu à quel formulaire

```json
{ "type": "formCoverage",
  "title": { "fr": "Réponses des CAE aux formulaires" },
  "source": { "notSourceKey": true, "defaultTags": ["CAE"], "defaultSortBy": { "name": 1 } },
  "forms": [
    { "formId": "677e7e389058e31575550ac8",
      "label": { "fr": "Les communs des CAEs" },
      "finderInput": "finderaapStep1lurzepkc4q8n686r8h" }
  ] }
```

Table en LECTURE SEULE : une ligne par organisation du périmètre `source` (même forme que
`resource.source`), son nom lié à sa fiche `/profil/:slug`, puis son email (projection : `name`, `slug` et `email` sont toujours ajoutés aux `defaultFields` — sans `slug` explicite, le backend rend des lignes sans slug et aucun lien ne sort) ; une colonne par formulaire de `forms`,
avec « Répondu » ou « Pas de réponse ».

**Attribution d'une réponse** : par la question finder du formulaire (`finderInput`), qui désigne
l'organisation — pas par l'auteur de la réponse, qui est un citoyen. L'input est cherché dans toutes
les étapes (`answers.<étape>.<finderInput>`), puis au premier niveau d'une ligne aplatie ; seules les
entrées de type `organizations` (ou sans type) comptent ; un finder stocké en liste d'ids est lu par ses valeurs. Un formulaire sans question de ce genre ne
peut pas figurer ici. `linkPaths` (optionnel) ajoute d'autres chemins de même forme lus en plus du
finder — ex. `["links.organizations"]` pour le Navigateur des tiers-lieux, dont une réponse rattache
son lieu par l'un OU l'autre (cf. `resolveAnswerParent`).

**Deux lectures complètes** (`useSearchAllResults`) : les organisations, puis les réponses de tous les
formulaires suivis en une requête (`form: { $in }`, `notSourceKey` posé d'office, `variant: "admin"` :
la ligne publique d'une réponse ne porte pas `answers`), projetées sur `form`, `answers` et les
`linkPaths` au lieu du document complet ; taille de page `answersIndexStepList` (défaut 100). Tant que les réponses ne sont pas toutes
chargées (ou si elles échouent, ou si le plafond est atteint), les états ne sont pas affichés : une
lecture partielle ferait passer une organisation qui a répondu pour « Pas de réponse ». Filtre par nom
côté client, sans casse ni accents.

**Filtres par réponse** (toujours présents) : au-dessus du tableau, un sélecteur par formulaire — « Tous »,
« Répondu », « Pas de réponse » —, cumulés en ET (ex. « a répondu à Coworking mais pas à Fréquentation »),
côté client (`filterRowsByAnswers`). Désactivés tant que les réponses ne sont pas toutes lues, pour la
même raison que les états ; le compteur affiche alors « N / total ». En-tête de table collé au défilement (`AdminTableShell`, option
`stickyHeader`, opt-in : les autres sections admin gardent leur en-tête défilant).

**Envoi d'e-mail (`mail: true`, opt-in)** : une colonne de cases à cocher (et « tout sélectionner » sur
les lignes visibles, donc après le filtre par nom et les filtres par réponse), puis « Envoyer un e-mail » ouvre `AdminMailingDialog`
— le même envoi que l'onglet Membres (`ADMIN_MAILING_SEND`, plafond de 300 destinataires). Le destinataire
est l'e-mail de contact de la fiche (`recipientFromEntity`) ; une organisation sans e-mail valide n'est pas
cochable. La sélection survit au filtre par nom et se vide après un envoi réussi.
(`src/modules/admin/sections/AdminFormCoverageSection.tsx`, `lib/formCoverage.ts`)

### `invitation` (générique, pré-enregistrée par le module)

`{ "type": "invitation" }` — **aucune prop**. Réunit les deux **liens partageables** membre / admin
(`CREATE_INVITATION_LINK`, copiés au presse-papier), la liste des **invités en attente**
(`useEntityMembers` `isInviting`) avec un bouton « Relancer » par ligne (`RELAUNCH_INVITATION`), et
l'invitation par email via `InviteMemberDialog` (réutilisé du module profil). Rien à écrire côté
code : le module l'enregistre lui-même. (`sections/AdminInvitationSection.tsx`, `hooks/useInvitationActions.ts`)

### `ownershipMigration` (générique, pré-enregistrée par le module)

Reprise de la **propriété** d'un lot de fiches d'un costum cédant vers ce site (endpoints
`TRANSFER_SOURCE_*`) — le pendant, pour le **stock**, de ce que les `mutation.stamps` des
costumForms font à la création. La section n'est qu'un **sélecteur** (collection + critère
whitelisté) + l'**historique des runs** ; l'analyse, les options par run et l'apply vivent dans
`OwnershipMigrationDialog`, réutilisé tel quel par la bulkAction `transfer` d'`AdminResourceTable`.

```jsonc
{ "type": "ownershipMigration", "access": "siteAdmin",
  "props": {
    "from": "equipementsSportifs974",   // REQUIS — slug du costum CÉDANT
    "collections": ["poi"],             // défaut ["poi"]
    "selectors": [                      // REQUIS, ≥ 1 — whitelist serveur sur `field`
      { "field": "address.codeInsee", "value": "97415",
        "label": { "fr": "Fiches de la commune de Saint-Paul (Insee 97415)" } } ],
    "subType": "recoveryCenter",        // défaut d'annotation : "auto" | "" | valeur explicite
    "keepReference": true,              // false = transfert sec (pas de référencement du cédant)
    "keysPolicy": "replace" } }         // "strict" (défaut serveur) | "replace"
```

(extrait réel : `config.prod.saint-paul-sport.json:6959`)

Particularité : ces `props` **sont réellement parsées par Zod au runtime**
(`PropsSchema.safeParse` dans le composant — `AdminCustomSectionSchema` laisse `props` libre à
dessein), contrairement au reste de la config du site. Les `.default()` s'y appliquent donc
(`collections` → `["poi"]`), et une config fautive ne fait **pas** échouer `config:validate` : elle
rend le message « configuration invalide » au runtime. `subType` et `keysPolicy` ne sont que des
**défauts** — l'opérateur les ajuste par run dans le dialog, et le serveur re-déroule tous les
contrôles à l'apply (l'UI n'est jamais l'autorité).
(`sections/AdminOwnershipMigrationSection.tsx`, `hooks/useOwnershipMigration.ts`)
### Sections costum

`registerAdminSection("monType", MonComposant)` puis `{ "type": "monType", "props": { … } }` —
même mécanique que les sections profil costum. Un `type` builtin ne peut PAS être redéclaré ici.

## Validation de la config

`AdminSectionSchema` = `z.discriminatedUnion` sur les 8 types builtin + fallback custom qui
**refuse** les types builtin : une section builtin fautive (`"rowActions": ["edite"]`) échoue à
`npm run config:validate` avec l'erreur précise du bon schéma — elle ne retombe plus
silencieusement dans la section custom. Deux mécanismes la rendent lisible : le refus du fallback
est **bloquant** (`abort`), donc l'échec d'un simple refine builtin (`editButton` d'`answerCopy`,
`createDefaults` + `create.coform`, `sourceForm` = `targetForm`) remonte tel quel ; et
`config:validate` **déplie** les unions restées opaques (`scripts/lib/zod-issues.ts` : la branche
allée le plus loin), au lieu d'un simple « Invalid input ». Champs stricts notables : `import.entityTypes` (enum),
`members.actions` (enum), `rowActions`/`bulkActions` (enums).

## i18n, mobile, dark mode

- **i18n** : namespace `modules/admin` (fr + en, ~270 clés feuilles, parité vérifiée par le préflight).
  Les libellés de config (`label`, `title`, `columns[].label`) restent des `LocalizedString`.
- **Mobile** : vérifié à 390/768 px (0 px de débordement mesuré) — barres d'onglets défilantes
  (`ScrollableTabsList`), colonne d'actions de table **sticky à droite**, en-tête sticky,
  formulaires empilés, zones tactiles ≥ 36 px.
- **Dark mode** : variantes `dark:` sur les couleurs sémantiques (badges, préversion d'import).

## Limites connues / backlog

- ~~`status.*` non câblé~~ **fait le 31/07/2026** : `mode: "statusField"` implémenté (badge toné +
  filtre serveur + « Marquer » via `entity.updateField`), `cascade`/`notifyEmail` retirés comme
  acté — cf. la section `resource` ci-dessus. Reste ouvert : l'**autorisation backend** d'un
  `updatepathvalue` sur une answer par un admin de costum non-auteur (à vérifier en recette —
  même famille de risque que le save d'answer par un non-propriétaire).
- Dérivation automatique des `tabs` : ne sera **pas** implémentée en runtime — les tabs se
  génèrent explicitement (assistant config / commande à venir), la config reste inspectable.
- `me.isCostumAdmin(slug)` : pas exposé par la lib, et **0/65 costums** de la base n'a
  d'`admins` — backlog froid. Symptôme d'alerte si ça change : un user de `costum.admins`
  passerait les gates API backend mais ne verrait pas l'entrée UI.
- Emails automatiques au changement de statut : responsabilité **backend** (chantier
  costum-hooks, `elementAfterUpdate`) — aucun site déployé n'a de hook email de statut à ce
  jour ; rien à déclarer côté config site-json.
- « Tout sélectionner » ne couvre que les lignes chargées (pas de « sélectionner les N
  correspondants » — exigerait un mécanisme serveur) ; pas d'undo sur Valider/Référencer ;
  `entityAdmin` pas résolu par-ligne ; colonnes d'export non configurables (réutilisent `columns`).

## Voir aussi

- [Configuration](02-configuration.md) — format JSON du site
- [Visibility System](19-visibility-system.md) — les `condition` d'onglets
- [Module formEngine](28-module-formengine.md) — forms costum add/edit résolus par `inherit`
- [Admin Panel](24-admin-panel.md) — l'éditeur de config dev (autre composant)
- `commentaire/plan-module-admin-generique.md` — le plan d'origine (réalisé)
