[← Index](README.md)

# Module `mytime` — le temps de l'utilisateur, sur mobile

Vue mobile personnelle dérivée de [compact](../src/modules/compact) : le temps du jour, les actions
ouvertes, les projets, les stats et le scrum de l'utilisateur connecté, sur les organisations dont il
est membre. Le module ne crée aucun endpoint : il reprend ceux de compact et des actions.

> **En un mot** : une section `myTime` d'une colonne, utilisable dans n'importe quel site ou comme
> application seule et installable (site `myTime`, `carrier: false`).

## 1. Où il vit

| Élément | Fichier |
|---|---|
| Section (schéma zod, type `myTime`) | `src/modules/mytime/schema.ts` |
| Wrapper de section (thème scopé `.mytime`, décalage sous l'en-tête du site) | `sections/MyTimeSection.tsx` |
| Enregistrement | `src/components/sections/SectionRenderer.tsx` (`lazy`) |
| Application (porte de connexion, coquille, en-tête, navigation) | `components/MyTimeApp.tsx` |
| Sélection partagée (organisation, projet, jalon, écran, panneau d'horaire) | `contexts/MyTimeProvider.tsx` ; forme, contexte et `useMyTimeContext` dans `contexts/MyTimeContext.ts` (fichiers séparés pour le Fast Refresh) |
| Lectures et écritures | `hooks/useMyTime.ts` |
| Query keys | `constants/queryKeys.ts` (`MYTIME_QUERY_KEYS`) |
| Logique pure, testée | `lib/*.ts` + `lib/*.test.ts` |
| Thème (dégradé, verre, hachures, voile) | `styles.css` |
| Textes FR/EN | `i18n/fr.json`, `i18n/en.json` (`useT("modules/mytime")`) |

Sur une page, poser `hideFooter: true` : la barre de navigation de MyTime est fixée en bas de
l'écran.

**Design-system** : la section n'a pas de story `.design-sync/previews/`, choix assumé comme pour
compact. Elle ne rend rien sans un membre connecté ni les endpoints de compact, donc une story
statique ne montrerait que le squelette. Elle n'est donc pas dans l'inventaire `.design-sync`
(pas de carte, même plancher). L'assistant de config la connaît par `section:myTime` dans
`scripts/lib/prop-descriptions.ts`.

## 2. Écrans

| Onglet | Écran | Contenu |
|---|---|---|
| `track` | `TrackScreen` | temps du jour, « Nouvelle action », actions à faire, terminées aujourd'hui |
| `calendar` | `CalendarScreen` | « Agenda » : mes créneaux au jour, à la semaine ou au mois (§ 5 bis) |
| `projects` | `ProjectsScreen` | projets de l'organisation choisie ; fiche projet (`ProjectScreen`) par-dessus |
| `context` | `ContextScreen` | temps sur 30 jours, actions terminées et ouvertes, communauté, projets |
| `scrum` | `ScrumScreen` | texte du scrum (hier / aujourd'hui / blocages) prêt à copier |
| `history` | `HistoryScreen` | temps déclaré jour par jour |
| `stats` | `StatsScreen` | répartition par projet ou par contexte (le logo de l'en-tête y mène) ; sans projet choisi, le choix est masqué et tout est compté sur le contexte |

Seul `TrackScreen` est chargé d'emblée ; les autres écrans, le panneau d'horaire (`SlotPicker`) et
la confirmation de suppression (`ConfirmDialog`) sont en `lazy()` de `vite-preload`.
L'application entière est montée dans `ClientOnly` : `me` vaut `null` côté serveur.
Déconnecté, l'écran d'accueil ouvre la **modale de connexion globale** (`AuthModalContext`), comme
le reste du site : l'app s'affiche dès la connexion, sans changer de page. Hors de
`AuthModalProvider` seulement, il renvoie à la page `/login`.

## 3. Sélection : organisation → projet → jalon

Le sélecteur de contexte (en-tête) empile trois niveaux, reliés par un fil vertical :

- **À l'ouverture** : « Tous les contextes », sans projet → **toutes** les actions ouvertes de
  l'utilisateur, d'où qu'elles viennent. Chaque carte affiche alors son projet ou son organisation.
- **Organisation choisie** : le niveau Projet apparaît, avec « Sans projet » en tête (les actions
  posées sur l'organisation elle-même) puis les projets de l'organisation (tableau de bord compact).
  L'organisation, que compact liste parmi ses projets, en est retirée.
- **Projet choisi** : ses actions, et le niveau Jalon s'il a des jalons ouverts.

Sous « Tous les contextes », il n'y a pas de liste de projets : la page Projets invite à choisir une
organisation. La sélection n'est pas mémorisée : chaque visite repart de « Tous les contextes ».
La règle de filtrage est `inSelection` (`lib/selection.ts`).

**Sur le site d'une organisation** (entité porteuse `organizations`, ex. open-atlas `/mytime`),
MyTime est **centré sur elle seule** pour ses membres : l'organisation est fixée (`orgLocked`),
le niveau Organisation disparaît du sélecteur, la rangée d'organisations de l'écran Contexte
aussi. Le sélecteur part directement des projets (« Sans projet » en tête). La liste des
organisations du connecté est lue pour vérifier l'adhésion : un connecté qui n'est **pas
membre** retrouve « Tous les contextes » et ses propres organisations, compact lui refusant
tout dans celle du site (`CompactPayload::accessError`). Tant que la liste n'est pas chargée,
MyTime reste centré, pour que l'écran des membres ne bascule pas.

**Sur le site d'un projet** (entité porteuse `projects`), MyTime est **centré sur ce projet seul**
(`projectLocked`) : ni ses projets voisins ni les actions de son organisation hors projet
(contexte = le projet). Le sélecteur ne garde que les jalons ; sans jalon ouvert, il devient une
simple étiquette. Son organisation parente (première de type `organizations` dans
`serverData.parent`, `parentOrgOf`) reste le contexte compact des écritures et s'affiche en
sous-titre de l'écran Contexte, **si l'utilisateur en est membre** : compact refuse un non-membre
(`CompactPayload::accessError`), la liste de ses organisations est lue pour le savoir. Un simple
contributeur du projet n'a pas d'organisation : ses écritures et ses jalons passent par le
contexte du projet lui-même (`contextFromParents`), dont il est membre. L'écran Contexte montre
le projet et sa propre communauté (`useContextDashboard` en `contextType: "projects"`). Le choix
projet/contexte de Stats disparaît. Un projet porté par une personne reste fixé, sans organisation.

Les autres cas gardent « Tous les contextes » : app seule (`carrier: false`) et site porté par
une autre entité. Rien à configurer, la règle vient de l'entité du site (`MyTimeProvider`).

**Favoris** : les organisations et projets étoilés passent en tête, avec une étoile
(`lib/favorites.ts`). Deux sources : les favoris Communecter du profil (`collections.favorites`,
servis par `/api/cocolight/me`) et les favoris de projets de compact (`isFavorite` du tableau de
bord). Un favori compact est rangé **par organisation** : il n'allume l'étoile que dans
l'organisation depuis laquelle il a été posé.

## 4. Actions et sous-actions

- La liste « À faire » est triée par **date d'ajout** (plus récentes d'abord, bouton pour inverser).
  La date est lue dans l'ObjectId de l'action (`lib/addedOrder.ts`) : l'endpoint ne la renvoie pas.
  À la même seconde, l'identifiant entier départage : une action modifiée ne change pas de place.
- Les sections « À faire » et « Terminées aujourd'hui » se **replient** par leur en-tête (compteur,
  temps total des terminées) ; le choix est retenu sur l'appareil (`localStorage`,
  `mytime:track:sections`). « Nouvelle action » reste visible, section repliée ou non.
- « À faire », « Terminées aujourd'hui » et le total « Aujourd'hui » de l'en-tête suivent la
  **même sélection** : le projet et le jalon choisis ; sans projet, ce qui est posé sur
  l'organisation même ; sans rien de choisi, tout (`inSelection`, `inDaySelection` pour le temps
  du jour, `lib/selection.ts`).
- Une carte donne toute sa largeur au **titre** (deux lignes, en entier une fois dépliée) ; dessous :
  durée, sous-actions cochées / total, parent et jalon, horaire. Elle s'ouvre **repliée** : toucher
  le titre déplie les sous-actions et le bouton « Supprimer l'action ». Le bouton « terminer » est
  un anneau qui se remplit avec les sous-actions cochées.
- La durée se tape librement (« 1h30 », « 1h30min », « 1,5h », « 90 », « 1:30 »,
  `parseDuration` de `lib/format.ts`) et s'enregistre toujours en minutes.
- Durée, sous-tâche cochée ou supprimée, action supprimée : la carte change **sur place** dès le
  geste (`useRetouchActions` + `lib/optimistic.ts`), puis seules les actions, le temps déclaré et
  les créneaux sont relus. Si l'écriture échoue, la liste est relue.
- Avant d'appeler le serveur, « Terminer » vérifie l'action (`lib/completion.ts`) : une
  sous-tâche non cochée, ou aucun temps déclaré, l'arrête avec un message dans la carte, qui
  se déplie et entoure de rouge les sous-tâches en cause. Le backend, lui, ne refuse que
  l'absence de temps.
- **Actions personnelles** (parent = l'utilisateur, ou autre chose qu'une organisation ou un
  projet) : créées sous « Tous les contextes » par « Nouvelle action personnelle… »
  (`me.action()`), affichées « Personnel ». Elles se modifient par `me.action({ id })`, se
  terminent et se planifient dans le **contexte personnel** (`contextType=citoyens`,
  `contextId` = soi ; `isPersonalAction` et `directContext`, `lib/selection.ts`), sans crédits.
  Leur temps compte grâce à `getTodayTimeSpent` avec `personal` (nom de projet vide).
  Exige le SDK ≥ 1.0.212 et le backend qui accepte ce contexte : costum `092f3494e`
  (`compact/done` et `compact/slot` en contexte personnel, `CompactPayload::isPersonalContext`) et
  citizenToolKit `6c08b744` (`gettodaytimespent` avec `personal`), sur `master` depuis le
  07/12/2026. Sans eux, « Terminer » et les créneaux d'une action personnelle échouent sur
  « Invalid contextType. » (MyTime comme compact). Leur présence en production est à vérifier
  sur le code déployé : une sonde anonyme ne distingue pas l'ancien code du nouveau.
- « Terminer » passe par `compact/done`, qui exige un contexte compact : l'action d'organisation
  y va directement, sinon l'organisation choisie, sinon celle de l'utilisateur qui porte le projet
  (`directContext` / `contextFromParents`, `lib/selection.ts`). La clôture est **datée de la fin
  du créneau** de l'action s'il est passé (moins d'un an ; `completionAt`, `lib/slots.ts`, même
  règle que la fiche d'action de compact) : placée hier et terminée aujourd'hui, elle compte dans
  les heures d'hier. Sans créneau ou avec un créneau à venir, le serveur date à maintenant. Les
  sous-actions cochées, elles, comptent toujours le jour où elles ont été cochées.
- Création, renommage, durée, sous-actions et suppression réutilisent les mutations du module
  cagnotte (`useCreateAction`, `useEditAction`, `useActionTasks`, `useDeleteAction`). Elles
  passent par l'entité SDK du projet parent, lue **à la demande** (`hooks/useActionWrites.ts`) :
  à l'ouverture du tiroir ou d'une durée, sinon à la première écriture, qui attend l'entité (et
  annule la mise à jour optimiste si le projet est introuvable). La lire au montage de chaque
  carte envoyait une requête par projet parent au chargement de la liste. Une action ne
  se crée que dans un projet, ou sur soi (action personnelle).

## 5. Panneau d'horaire

Sur une action sans sous-action, ou sur chaque sous-action, un bouton ouvre `SlotPicker` :

1. **Mois** : choisir le jour (raccourcis Hier / Aujourd'hui / Demain, points sur les jours qui
   ont déjà des créneaux). Passé comme futur se placent : on date du travail fait ou on planifie.
2. **Journée** (6 h → 22 h, élargie à l'heure pleine pour contenir les créneaux du jour et celui
   qu'on rouvre : `dayRange`, la règle `hourSpan` de compact) : toucher une demi-heure pour placer
   le bloc, l'**étirer** par sa poignée (ou −/+) pour régler la durée par pas de 15 min. La durée
   est ramenée à ce qui tient avant la fin de la journée affichée (`fitDuration`) : le bloc,
   l'horaire affiché et le créneau enregistré restent d'accord, et un créneau rouvert à 22 h 30
   garde sa durée. Un créneau qui **passe minuit** est refusé (`crossesMidnight`) : rouvert, il
   garde sa durée, un message le signale et « Enregistrer » reste inactif tant qu'il n'est pas
   raccourci ou avancé. Les créneaux existants sont en gris, un chevauchement est signalé.
3. **Enregistrer** → `compact/slot` sans `place` : les dates **et** la durée déclarée de la tâche
   sont écrites (12 h au plus).

Le bouton de la tâche affiche ensuite son dernier horaire (« lun 23 · 14:30 »), lu sur les deux
mois passés et les six à venir (`placementBounds`) : un horaire planifié s'affiche aussi. Calculs
dans `lib/slots.ts`.

## 5 bis. Agenda

L'onglet « Agenda » (`CalendarScreen`) reprend le calendrier de l'équipe de compact
(`CalendarDialog`), ramené aux créneaux de l'utilisateur (`useMySlots`) et pensé pour le téléphone.
Le code de compact n'est pas modifié : seules ses fonctions pures sont réutilisées
(`calendarRange` pour les périodes, `dayGrid` pour les colonnes et les couleurs de statut).

- **Jour** : grille horaire 6 h → 22 h, élargie pour montrer chaque créneau. Les créneaux qui se
  chevauchent se partagent la largeur, la ligne « maintenant » suit l'heure ; un créneau court
  tient sur une ligne (heure et titre).
- **Semaine** (du lundi) : un agenda, une ligne par jour — le jour, son total et une jauge au bord,
  puis ses créneaux lisibles en entier (horaire, titre sur deux lignes, contexte). Compact affiche
  sept colonnes horaires ; sur un téléphone, il n'y restait que quelques lettres par créneau.
  Toucher le jour l'ouvre en grille horaire.
- **Mois** : une case par jour, qui se remplit du bas à hauteur des heures planifiées (pleine à
  8 h). Toucher une case ouvre son jour.
- **Toucher un créneau** ouvre le panneau d'horaire (§ 5) pour le déplacer. Restent en lecture
  seule : un créneau terminé, et celui d'une action à sous-actions (sa durée est leur somme, il se
  règle sous-action par sous-action).
- **Navigation** : flèches, « Aujourd'hui », ou glissement horizontal sur le calendrier (qui change
  ici de période, pas de projet). L'ancienne période reste affichée pendant la lecture de la
  nouvelle (`keepPrevious`).
- **Contexte** : filtré comme l'historique (organisation choisie et ses projets ; tout sous « Tous
  les contextes », actions personnelles comprises).
- **Résumé** (« N créneaux · durée ») : les créneaux qui touchent au moins un jour de la période
  (hors mois voisins en vue mois) et leurs minutes rognées à ces jours (`periodSummary`). Un
  créneau sur minuit compte une fois ; le lendemain seul (vue jour), ou le 1er du mois pour un
  créneau commencé la veille, il compte avec sa part du jour. Le message « rien de planifié »
  suit ce même compte.

Calculs dans `lib/calendar.ts`.

## 6. Données

| Hook | Endpoint | Query key |
|---|---|---|
| `useMyOrganizations` | `me.getOrganizations()` (entité SDK), toutes les pages de 100 (`lib/pages.ts`) | `ORGANIZATIONS(userId)` |
| `useContextDashboard` | `compactDashboard` (organisation, ou projet sur le site d'un projet) | `DASHBOARD(userId, contextId)` |
| `useMyActions` | `getMyInProgressActions` (`all` : actions non terminées où il contribue, qu'il a créées ou écrites) | `ACTIONS(userId, filter)` |
| `useMyPeriod` | `getTodayTimeSpent` | `PERIOD(userId, from, to)` |
| `useProjectMilestones` | `compactMilestones` | `MILESTONES(userId, contextId, projectId)` |
| `useMyProjectHours` | `getDoneHoursByUser` | `HOURS(userId)` |
| `useMySlots` | `getDaySlots` (Track, panneau d'horaire, Agenda) | `SLOTS(userId, from, to)` |
| `useCompleteMyAction` | `compactDone` | invalide `ALL_PREFIX()` + `COMPACT_QUERY_KEYS.ALL_PREFIX()` |
| `useSetMySlot` | `compactSlot` | invalide `ALL_PREFIX()` + `COMPACT_QUERY_KEYS.ALL_PREFIX()` |

Toutes les clés portent `viewerId`, comme celles de compact. Les écritures propres à MyTime passent par
`useMutationWithToast`. Les réponses du backend sont lues avec des gardes de type
(`lib/coerce.ts`), jamais par `as`.

## 7. Application seule (PWA)

Le site `myTime` de `sites.json` (`config.prod.mytime.json`, `carrier: false`) sert MyTime à la
racine, installable via `meta.pwa` — voir [Déploiement §PWA](16-deploiement-docker.md). Comme il n'y
a ni en-tête de site ni menu de compte, l'engrenage à droite du sélecteur porte la déconnexion.

## 8. Tester sur téléphone (Android, USB)

Le téléphone ne résout pas le vhost local du backend (`/etc/hosts` du PC), et l'installation PWA
exige un contexte sécurisé : on passe tout par `localhost` avec `adb reverse`.

1. Un proxy local vers le backend, qui pose l'en-tête `Host` du vhost : `localhost:8080` →
   `127.0.0.1:80` avec `Host: communecter74-dev` (petit serveur `http` Node).
2. Un serveur de dev MyTime branché sur ce proxy, à côté du serveur habituel :
   ```bash
   PORT=5200 VITE_SLUG=myTime SITE_CONFIG_PATH=./config.prod.mytime.json \
     VITE_BASE_URL_BACKEND=http://localhost:8080/ VITE_SERVER_URL=http://localhost:8080/ \
     VITE_SITE_PUBLIC_URL=http://localhost:5200 npm run dev
   ```
   `SITE_CONFIG_PATH` est **nécessaire** dès que le `.env` en pose un : il passe avant
   `VITE_SLUG`, et le serveur servirait la config de ce `.env`. `VITE_SLUG=myTime` donne le thème
   (`index-mytime.css`) et le dossier d'images ; le serveur le vide ensuite pour le rendu
   (`carrier: false`, `renderSlug` de `server/utils/sites.js`), quelle que soit la source de la
   config. Le port HMR (24678) est déjà pris par le premier serveur : recharger la page à la main.
3. Téléphone en débogage USB, puis :
   ```bash
   adb devices
   adb reverse tcp:5200 tcp:5200
   adb reverse tcp:8080 tcp:8080
   ```
4. Ouvrir `http://localhost:5200` dans Chrome du téléphone ; menu ⋮ → « Installer l'application ».

Les redirections `adb reverse` se perdent au débranchement.

## 9. Tests

```bash
npx vitest run src/modules/mytime tests/preflight/i18n-files.test.ts
```

Chaque fichier de `lib/` a son test colocalisé (coercions, sélection, favoris, tri, créneaux, agenda,
scrum, périodes, formats). Les écrans ne sont pas testés.
