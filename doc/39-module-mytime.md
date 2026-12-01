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
| Sélection partagée (organisation, projet, jalon, écran, panneau d'horaire) | `contexts/MyTimeContext.tsx` |
| Lectures et écritures | `hooks/useMyTime.ts` |
| Query keys | `constants/queryKeys.ts` (`MYTIME_QUERY_KEYS`) |
| Logique pure, testée | `lib/*.ts` + `lib/*.test.ts` |
| Thème (dégradé, verre, hachures, voile) | `styles.css` |
| Textes FR/EN | `i18n/fr.json`, `i18n/en.json` (`useT("modules/mytime")`) |

Sur une page, poser `hideFooter: true` : la barre de navigation de MyTime est fixée en bas de
l'écran.

## 2. Écrans

| Onglet | Écran | Contenu |
|---|---|---|
| `track` | `TrackScreen` | temps du jour, « Nouvelle action », actions à faire, terminées aujourd'hui |
| `projects` | `ProjectsScreen` | projets de l'organisation choisie ; fiche projet (`ProjectScreen`) par-dessus |
| `context` | `ContextScreen` | temps sur 30 jours, actions terminées et ouvertes, communauté, projets |
| `scrum` | `ScrumScreen` | texte du scrum (hier / aujourd'hui / blocages) prêt à copier |
| `history` | `HistoryScreen` | temps déclaré jour par jour |
| `stats` | `StatsScreen` | répartition par projet ou par contexte (le logo de l'en-tête y mène) |

Seul `TrackScreen` est chargé d'emblée ; les autres écrans, le panneau d'horaire (`SlotPicker`) et
la confirmation de suppression (`ConfirmDialog`) sont en `lazy()` de `vite-preload`.
L'application entière est montée dans `ClientOnly` : `me` vaut `null` côté serveur.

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

**Favoris** : les organisations et projets étoilés passent en tête, avec une étoile
(`lib/favorites.ts`). Deux sources : les favoris Communecter du profil (`collections.favorites`,
servis par `/api/cocolight/me`) et les favoris de projets de compact (`isFavorite` du tableau de
bord). Un favori compact est rangé **par organisation** : il n'allume l'étoile que dans
l'organisation depuis laquelle il a été posé.

## 4. Actions et sous-actions

- La liste « À faire » est triée par **date d'ajout** (plus récentes d'abord, bouton pour inverser).
  La date est lue dans l'ObjectId de l'action (`lib/addedOrder.ts`) : l'endpoint ne la renvoie pas.
  À la même seconde, l'identifiant entier départage : une action modifiée ne change pas de place.
- Les cartes s'ouvrent **repliées** ; le chevron déplie les sous-actions.
- La durée se tape librement (« 1h30 », « 1h30min », « 1,5h », « 90 », « 1:30 »,
  `parseDuration` de `lib/format.ts`) et s'enregistre toujours en minutes.
- Durée, sous-tâche cochée ou supprimée, action supprimée : la carte change **sur place** dès le
  geste (`useRetouchActions` + `lib/optimistic.ts`), puis seules les actions, le temps déclaré et
  les créneaux sont relus. Si l'écriture échoue, la liste est relue.
- Avant d'appeler le serveur, « Terminer » vérifie l'action (`lib/completion.ts`) : une
  sous-tâche non cochée, ou aucun temps déclaré, l'arrête avec un message dans la carte, qui
  se déplie et entoure de rouge les sous-tâches en cause. Le backend, lui, ne refuse que
  l'absence de temps.
- « Terminer » passe par `compact/done`, qui exige un contexte compact : l'action d'organisation
  y va directement, sinon l'organisation choisie, sinon celle de l'utilisateur qui porte le projet
  (`directContext` / `contextFromParents`, `lib/selection.ts`).
- Création, renommage, durée, sous-actions et suppression réutilisent les mutations du module
  cagnotte (`useCreateAction`, `useEditAction`, `useActionTasks`, `useDeleteAction`). Une action ne
  se crée que dans un projet.

## 5. Panneau d'horaire

Sur une action sans sous-action, ou sur chaque sous-action, un bouton ouvre `SlotPicker` :

1. **Mois** : choisir le jour (raccourcis Hier / Aujourd'hui / Demain, points sur les jours qui
   ont déjà des créneaux). Passé comme futur se placent : on date du travail fait ou on planifie.
2. **Journée** (6 h → 22 h) : toucher une demi-heure pour placer le bloc, l'**étirer** par sa poignée
   (ou −/+) pour régler la durée par pas de 15 min. Les créneaux existants sont en gris, un
   chevauchement est signalé.
3. **Enregistrer** → `compact/slot` sans `place` : les dates **et** la durée déclarée de la tâche
   sont écrites (12 h au plus).

Le bouton de la tâche affiche ensuite son dernier horaire (« lun 23 · 14:30 »). Calculs dans
`lib/slots.ts`.

## 6. Données

| Hook | Endpoint | Query key |
|---|---|---|
| `useMyOrganizations` | `me.getOrganizations()` (entité SDK) | `ORGANIZATIONS(userId)` |
| `useOrgDashboard` | `compactDashboard` | `DASHBOARD(userId, orgId)` |
| `useMyActions` | `getMyInProgressActions` (`all` : actions non terminées où il contribue, qu'il a créées ou écrites) | `ACTIONS(userId, filter)` |
| `useMyPeriod` | `getTodayTimeSpent` | `PERIOD(userId, from, to)` |
| `useProjectMilestones` | `compactMilestones` | `MILESTONES(userId, contextId, projectId)` |
| `useMyProjectHours` | `getDoneHoursByUser` | `HOURS(userId)` |
| `useMySlots` | `getDaySlots` | `SLOTS(userId, from, to)` |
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
   PORT=5200 VITE_SLUG=myTime VITE_BASE_URL_BACKEND=http://localhost:8080/ \
     VITE_SERVER_URL=http://localhost:8080/ VITE_SITE_PUBLIC_URL=http://localhost:5200 npm run dev
   ```
   Le port HMR (24678) est déjà pris par le premier serveur : recharger la page à la main.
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

Chaque fichier de `lib/` a son test colocalisé (coercions, sélection, favoris, tri, créneaux, scrum,
périodes, formats). Les écrans ne sont pas testés.
