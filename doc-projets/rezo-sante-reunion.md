[← Index des projets](README.md) · [← Doc technique](../doc/README.md)

# Projet Écosystème Santé de la Réunion

> **Document de travail du projet de configuration.** Il consigne l'état réel de la config au jour
> de sa création, et surtout **ce que le produit ne sait pas faire** parmi ce qui a été demandé.
> **À tenir à jour à chaque lot livré**, selon le formalisme du skill
> [`doc-projet`](../.claude/skills/doc-projet/SKILL.md).
>
> Voir aussi : [Module Search](../doc/07-module-search.md) ·
> [Module Profil](../doc/08-module-profil.md) · [Module Agenda](../doc/29-module-agenda.md) ·
> [Module Admin](../doc/30-module-admin.md) · [Module formEngine](../doc/28-module-formengine.md).
> Mémoire : `[[project-rezo-sante-reunion]]`.

Dernière mise à jour : **2026-12-04** (lot 9 §9 — **charte Culture & Santé sur tout le site**, logos selon le guide, filtres et formulaire de l'appel à projets sur `/projets` ; lot 7 §9, revue MR 76 instruite — **annuaire des lieux de santé** : page `/lieux-sante`, formulaire `rezo-sante-lieu`, codec générique `fixedTags`, lieux exclus de l'annuaire des acteurs, onglet admin dédié ; cahier des charges PSR reçu, §4.4 ; lot 8 §9 — **renommage de la marque** en « Écosystème Santé de la Réunion », traduite en « Réunion Health Ecosystem » ; lot 5 §9 — création de fiches : 3 formulaires costum avec les champs **Thématiques** et **Bénéficiaires**, `typeObj` posé en base §6bis.1 ; lot 6 §9 — **changement de slug du costum en production**, `rezoSanteReunion` → `EcosystemeSanteReunion`).

---

## 1. Contexte du projet

**Écosystème Santé de la Réunion** (anciennement « RéseauSanté » / « Rézo Santé », domaine visé
`rezoSanté.re`) est un réseau réunionnais de **santé
globale** : il rassemble citoyens, associations et professionnels autour de la nutrition, de
l'activité physique, du sommeil, des addictions, du bien-être mental et — depuis le lot 4 (27/08) —
de la culture.

Le besoin exprimé tient en quatre briques : un **annuaire** d'acteurs, la possibilité de **créer des
fiches** et d'en **importer** en masse, une vitrine des **projets** portés par le réseau, et des
**ressources** (outils, projets) mises à disposition par les organisations.

### Portage — le fait nouveau (échange Thomas / Tibor, 29/07)

Le projet **avait manqué d'un porteur ; il en a un désormais**. C'est ce qui débloque le chantier de
données.

| Acteur | Rôle |
|---|---|
| **PSR — Promotion Santé Réunion** | **porteur**. Dispose d'un peu de financement. Maintiendra et **animera** l'annuaire de tous les praticiens de La Réunion. Valorisera les projets et ressources des acteurs, **en commençant par les siens**. |
| **PSM — Promotion Santé Mayotte** | **cible de réplication**. PSR accompagne son déploiement ; cet annuaire **préfigure l'outillage** de PSM. |
| Partenaires pressentis pour une plateforme méta | **CPTS**, **Maisons Sport Santé**, **Thésis**, **ARS** |
| Interlocuteurs à consulter | @Pierre, @duvardfrancois, @SebastienPSR |

Deux conséquences de conception, à ne pas perdre de vue :

1. **La réplicabilité est une exigence, pas un bonus.** Ce qui est fait ici sera rejoué pour Mayotte.
   Cela plaide pour tout garder pilotable par la config (CSS partagé, thème dans `config.theme`,
   zéro composant sur mesure) — ce qui est le cas aujourd'hui.
2. **La cible est une plateforme méta multi-sources** (CPTS, MSS, Thésis, ARS), pas un annuaire
   mono-costum. `baseParams.sourceKey` accepte un **tableau** de clés : l'archétype de ce motif est
   `navigatorDesTierslieux` (portail réseau multi-sources), et l'exemple canonique
   `config:example -- agenda-multi-sources` en montre la forme. La config actuelle est mono-source ;
   le passage au multi-source est une extension, pas une reprise.

### Identité

| | |
|---|---|
| Slug de site | `EcosystemeSanteReunion` — **renommé en prod le 08/09** (ex-`rezoSanteReunion`, cf. §9 lot 6). C'est le `VITE_SLUG` de `sites.json` : il charge l'entité porteuse au boot, et sert de `costumSlug` / `sourceKey` sur toute la config |
| Entité Cocolight | `EcosystemeSanteReunion` — collection `organizations`, type `NGO`, « Rézo Santé Réunion » (id `6a4ccc3b9da32f33e85e4c43`) |
| Costum backend | **CRÉÉ le 30/07** — config minimale posée sur l'org porteuse (motif *costum-in-org*) : `costum = { slug: "costumize", language: "fr" }`. `slug` désigne le **moteur**, pas le site : le slug de site reste `EcosystemeSanteReunion`, celui de l'org, déjà présent dans la collection `slugs`. Cf. §6bis |
| Config | [`../config.prod.rezo-sante-reunion.json`](../config.prod.rezo-sante-reunion.json) |
| CSS | [`../src/index-rezo-sante-reunion.css`](../src/index-rezo-sante-reunion.css) — **feuille propre** depuis le 30/07 (commit `82669e97`, fin de l'héritage d'`index-parent62.css`) ; couleurs et typographie vivent dans `config.theme` |
| Langues | `fr` (défaut) + `en` |
| Header / Footer | `transparent-scroll` / `contact-partners` |
| Archétype de départ | `parent62` (portail complet) |
| Backend de référence | `https://www.communecter.org` (le backend local `:5080` était éteint) |
| SDK | `@communecter/cocolight-api-client` **1.0.191** (lu dans `node_modules` le 08/09 ; bumps transverses du monorepo, non spécifiques à ce site) |
| Branche | `mira-dev` |

### Historique des chantiers

| Date | Intervenant | Chantier |
|---|---|---|
| 2026-07-29 | Claude | Lot 1 — scan de faisabilité, thème, 14 pages, blocs modules, portes qualité. Création de ce dossier. |
| 2026-07-29 | Claude | Lot 1b — migration du périmètre vers le paramètre natif `sourceKey` + `costumSlug` (9 `baseParams`), suite à l'enquête §5.5-5.7. |
| 2026-07-29 | Claude | Lot 1c — onglet « Validation » (section `moderation`), suite à l'annonce de formulaires costum. |
| 2026-07-29 | Claude | Lot 1d — intégration des 5 visuels fournis, passage des 5 pages thématiques en `hero-tinted-overlay`, réharmonisation de `chart1..5`. |
| 2026-07-30 | Claude | Lot 2 — **création du costum backend** : config minimale sur l'org porteuse. `getcostumjson` passe de HTTP 500 à 200 côté legacy, et la réponse est byte-identique au backend Node. Le périmètre reste vide (§6bis). |
| 2026-07-30 | Claude | Lot 3 — identité propre : feuille de style dédiée `index-rezo-sante-reunion.css` (fin de l'héritage parent62, `82669e97`), **Fraunces** en titres à la place du Baloo 2 hérité (`306380c8`), et `hero-carousel` en tête de `/thematiques` — **placement d'ESSAI** (`f0e0893f`). Mergé dans `main` le **02/08** via `36430caa`. |
| 2026-08-03 | Claude | Synchronisation transverse : merge `fix/institut-bleu-ui` (`94251b7b`) → SDK **1.0.172 publiée**, `VITE_SITE_PUBLIC_URL` (§8). Gates rejoués : typecheck ✅, préflight **412/412 (22 fichiers)** ✅. Mise à jour de ce dossier. |
| 2026-08-27 | Claude | Lot 4 — **6ᵉ thématique « Culture & Santé »**, en parité avec les 5 existantes (nav, footer, home, hub `/thematiques`, page `/theme/culture-sante`, 3 facettes `dropdownFilters`, `/a-propos`) ; visuel final fourni par le client (généré par IA, cohérent avec les 5 autres). Voir §9 pour le détail. |
| 2026-08-27 | Claude | Lot 4 (suite) — **correctif de lisibilité des héros `hero-tinted-overlay`** : `drop-shadow`/`drop-shadow-lg` de Tailwind (≤ 0,15 d'opacité) remplacés par deux utilitaires dédiés `hero-text-shadow`/`hero-text-shadow-strong` (`shared.css`), posés en custom properties surchargeables via `theme.customCSS` (même patron que `--color-hero-tint`). Composant **partagé** avec `nos-commune` : vérifié en clair/sombre/mobile sur les deux configs, aucune régression. Documenté au passage : la cloche de notifications (`header.utilities.notifications`) est active depuis l'origine de cette config, jamais consignée jusqu'ici (§4.1, §10). |
| 2026-09-08 | Claude | Lot 5 — **création de fiches** : `typeObj` du costum posé en base (`thematic` sur les 3 collections, `beneficiaires` sur les projets, §6bis.1), puis les 3 formulaires costum `rezo-sante-{acteur,projet,ressource}`, leurs routes d'édition bornées et la réconciliation `tags` ⇄ `thematic`. Voir §9. |
| 2026-09-08 | Claude | Lot 6 — **changement de slug du costum en production** : `rezoSanteReunion` → `EcosystemeSanteReunion`, répercuté sur `sites.json`, les 10 `baseParams`, les 4 sources d'onglets admin, les 3 routes `editModals`, les 3 `costumForms` et la palette de commandes. Dossier d'assets `images/rezoSanteReunion/` inchangé (clé distincte). Voir §9. |
| 2026-09-30 | Claude | Lot 7 — **annuaire des lieux de santé** : entrée « Annuaire des lieux de santé » sous « Le réseau », page `/lieux-sante` (organisations taguées `lieux-sante`, recherche, bascule carte, fiche au clic), formulaire `rezo-sante-lieu` (photo, nom, description, adresse, mots-clés ; tag imposé par le nouveau codec de groupe `fixedTags`), route d'édition dédiée. Deux effets de bord d'un 2ᵉ formulaire « organisations » traités (admin `create` explicite, menu « Créer » des citoyens en `custom`). Voir §9. |
| 2026-10-01 | Claude | Lot 8 — **renommage de la marque** en « Écosystème Santé de la Réunion », traduite en anglais par « Réunion Health Ecosystem » : 64 occurrences de texte visible dans la config (titre, logo, pied de page, titres SEO, pages légales, FAQ) et 4 commentaires de code. Voir §9. |

---

## 2. Objectifs de la configuration

1. Un **annuaire** des acteurs de santé de La Réunion, filtrable et cartographiable.
2. Une page **projets** du réseau.
3. Une page **ressources** mêlant outils et projets dans une même grille.
4. Six **pages thématiques** (nutrition · activité physique · sommeil · addictions · bien-être
   mental · **culture & santé**, ajoutée au lot 4) plus un hub.
5. Un **agenda** des rendez-vous du réseau.
6. La **création de fiches** depuis le site et l'**import en masse** par le back-office.
7. *(demandé, non livrable en config — cf. §5.2)* des **actions d'engagement** sur les projets et un
   **partenariat inter-organisations**.

---

## 3. Architecture générale

```
Communecter (backend)                    SiteForge (ce dépôt)
─────────────────────                    ────────────────────
entité  EcosystemeSanteReunion  ──── slug ───▶ sites.json → config.prod.rezo-sante-reunion.json
  └─ costum  ✔ posé (30/07, §6bis)          ├─ theme  « Lumière du matin » (light + dark)
                                            ├─ header transparent-scroll · footer contact-partners
données scopées par                         ├─ 14 pages / 41 sections / 16 types (03/08)
  source.key      ┐                         ├─ profiles (6 types)
  source.keys     ├─ sourceKey[] ───────▶   ├─ commandPalette (⌘K)
  reference.costum┘   (union native)        └─ admin (9 onglets : validation, import/export, référencement…)
  + porte native applyValidationGate (2 flags, $exists:false)
```

**Une seule voie de filtrage** : le périmètre par **costum**, via le **paramètre natif**
`sourceKey: ["EcosystemeSanteReunion"]` posé sur les 9 `baseParams`, accompagné de
`costumSlug: "EcosystemeSanteReunion"` qui arme la porte de validation côté client.

Ce choix se justifie sur trois plans (mesures en §5.5 à §5.7) :

1. **Modération** — le périmètre par tag imposerait `notSourceKey: true`, qui **coupe**
   `applyValidationGate` ([`buildSearchPayload.ts:102`](../src/modules/search/lib/buildSearchPayload.ts)).
2. **Extensibilité** — `sourceKey` est un **tableau** et le backend en fait l'**union exacte
   dédupliquée** : la plateforme méta (CPTS, MSS, Thésis, ARS) se fera en **ajoutant des clés**, sans
   réécriture.
3. **Couverture** — `sourceKey` matche `source.key` ∪ `source.keys` ∪ `reference.costum`, donc il
   capte **le référencement** : seule voie pour afficher des fiches qu'on ne possède pas.

---

## 4. Cahier des charges (intégré)

### 4.1 Ce qui est livré en configuration

| Domaine | Exigence | État |
|---|---|---|
| Annuaire | acteurs filtrables, carte | ✅ `/annuaire` — `searchProStatic`, presenter `profile` |
| Projets | liste des projets du réseau | ✅ `/projets` |
| Ressources | outils **et** projets dans une grille | ✅ `/ressources` — presenter `resource` + `list.itemRules` |
| Thématiques | 6 axes + hub (6ᵉ axe « Culture & Santé » ajouté le 27/08, lot 4) | ✅ 7 pages, filtrées par tags |
| Agenda | rendez-vous du réseau | ✅ `/agenda` |
| Notifications | cloche du header pour les membres connectés | ✅ `header.utilities.notifications: true` — activé, jamais consigné avant le 27/08. La cloche du header suffit, décision volontaire : pas de page `/notifications` dédiée |
| Création de fiches | depuis le site | 🟡 **3 formulaires costum écrits (08/09, §9 lot 5)** — annuaire, projets, ressources, avec les champs Thématiques et Bénéficiaires. Actifs dans le back-office ; le `typeObj` reste à appliquer au backend de déploiement (§6bis.1). Création publique (`floatingActionButton`) non demandée à ce stade. File de validation en place (onglet « Validation »). |
| Import de masse | CSV → entités | ✅ onglet `import-export` du back-office |
| Validation des dépôts | file de modération | ✅ onglet « Validation » — section `moderation` (lot 1c) |
| Éditorial | à propos, socle légal | ✅ `/a-propos`, `/mentions-legales`, `/confidentialite` |
| Annuaire des lieux de santé | organisations taguées `lieux-sante` : liste, recherche, carte, ajout depuis la page, fiche au clic | ✅ `/lieux-sante` (30/09, §9 lot 7) — démarre **vide** tant qu'aucune fiche ne porte le tag ; création de bout en bout non vérifiée (§11) |

### 4.2 Ce qui a été demandé et **n'existe pas dans le produit**

Cinq boutons d'action sur les projets — **like · partenaire · on soutien · intéressé · réutilise** —
et le **partenariat inter-organisations**. Aucun n'est activable par configuration. Constat établi
par lecture du code, pas par supposition :

| Demande | Réalité vérifiée | Preuve |
|---|---|---|
| `like` | n'existe pas sur une entité ; le seul `like` est une réaction de **fil d'actu**, verrouillée par le SDK sur `collection: "comments" \| "news"` | `AddVoteData.collection` (SDK) |
| `partenaire` | aucune action ; seul un **affichage en lecture seule** « Organisations partenaires » existe, qui montre en réalité les orgas dont on est **membre** | `useRelatedEntities.tsx:49-126` |
| `on soutien` | deux homonymes trompeurs : la réaction news `support`, et le bouton « Soutenir le projet » du module **cagnotte** (tunnel de paiement) | — |
| `intéressé` | équivalent fonctionnel = `follow` (« Suivre »), renommable en i18n | `ENTITY_ACTION_CONFIG` |
| `réutilise` | **aucune occurrence** dans le dépôt | — |
| projets « likés » par une orga | impossible : `BaseEntity.follow()` code en dur `childType: "citoyens"` — c'est toujours un **citoyen** qui suit, jamais une organisation | SDK |
| partenariat orga↔orga | ni modèle, ni verbe, ni écran ; l'invitation de membres est verrouillée `searchMode: "personOnly"` | `useSearchUsers.ts:26` |

Le registre d'actions est une **constante TypeScript fermée**
([`../src/modules/profil/actions/config/entity-actions.ts`](../src/modules/profil/actions/config/entity-actions.ts)) :
la configuration ne peut qu'allumer ou éteindre le bloc entier (`showEntityActions`).

### 4.3 Chiffrage du développement (décision client du 29/07 : « chiffrer »)

Trois couches, dans cet ordre — **aucune ne peut être sautée**.

| # | Couche | Travail | Risque |
|---|---|---|---|
| 1 | **Backend Communecter** | créer un stockage pour des **liens typés** entre une entité et une autre. Le mécanisme générique existant (`CONNECT`, `connectType ∈ {admin, member, contributor, attendee, friend, connect}`) est **déjà porteur d'une autre sémantique** : le réutiliser polluerait les écrans existants. Il faut donc un nouveau type de lien, et l'émetteur doit pouvoir être une **organisation**, pas seulement un citoyen. | **Élevé** — c'est le vrai point dur : le modèle actuel ne sait pas exprimer « une orga aime un projet » |
| 2 | **SDK** (`cocolight-api-client`) | une mutation par verbe + la lecture des compteurs. `LinkMeta.linkType` n'a que 4 valeurs aujourd'hui ; `_buildLinkFilters` restreint à `memberOf \| projects \| events`. | Moyen — dépend entièrement de la forme retenue en 1 |
| 3 | **Front SiteForge** | étendre `EntityAction["type"]` et `ENTITY_ACTION_CONFIG`, un hook de mutation par verbe, l'état on/off du bouton, le compteur, **et l'exposition en config JSON** (sinon chaque site rejouera le problème) | Faible une fois 1 et 2 posés |

**Prérequis de cadrage avant de chiffrer en jours** — trois questions à trancher avec le client :

1. Qui émet l'action : le **citoyen connecté** ou l'**organisation** qu'il représente ? (le second
   cas est ce qui coûte cher)
2. Les cinq verbes sont-ils cinq liens distincts, ou **un lien à valeur** (`type: "like" | "partenaire" | …`) ?
3. Le partenariat est-il **symétrique** (demande → acceptation, comme une amitié) ou une simple
   déclaration unilatérale ? Une acceptation bilatérale ajoute un état, des notifications et un écran.

**Contournement sans développement**, si le client veut capter l'intention tout de suite : un CoForm
par intention (« je soutiens », « je réutilise ») ouvert depuis la fiche. Chaque clic devient une
réponse de formulaire. Limites assumées : pas de bouton d'état on/off, pas de compteur natif, pas de
liste « qui a soutenu » sans écran dédié, et une modale là où l'utilisateur attend un clic.

### 4.4 Cahier des charges PSR « Écosystème santé » (PDF, reçu le 30/09) — la partie lieux de santé

Document d'une page et demie, en listes à puces, transmis le 30/09 (après la livraison du lot 7). Ce qu'il
dit des lieux, mot pour mot : « **Annuaire des lieux de santé** · Fiche Lieux · Agenda » puis « **Fiche
Lieu** · Les Antennes · A propos · Communauté ». Le formulaire « Ajouter une structure » qu'il décrit
(Nom, Type d'orga, Rôle, Desc courte, Email, Site web, Tags, Localisation) est celui des **acteurs**,
livré au lot 5. Deux décisions prises par Judi le 30/09 à la lecture du CDC : **les lieux ne s'affichent
pas parmi les acteurs**, et **un lieu est créé en `LocalBusiness` par défaut**.

| Point du CDC | État | Détail |
|---|---|---|
| Annuaire des lieux de santé | ✅ | `/lieux-sante` (§9 lot 7) : organisations taguées `lieux-sante`, recherche, carte, ajout |
| → Fiche Lieux | ✅ | clic sur un lieu → fiche `/profil/<slug>` (gabarit `profiles.organizations`) |
| → Agenda | ❌ | non demandé à ce stade. Un événement ne porte pas les tags de son organisateur : un agenda « des lieux » n'est pas exprimable en config par le seul tag `lieux-sante` — soit taguer aussi les événements, soit filtrer par organisateurs (à cadrer, §13) |
| Fiche Lieu → Les Antennes | ❌ | **n'existe pas dans le produit** : aucune section de profil ne rend des « antennes » (adresses secondaires ou structures rattachées) — sections disponibles : about, badges, documents, gallery, info, map, members, opening-hours, organizer, related, tags, tools. À définir avec PSR (qu'est-ce qu'une antenne ?) puis développement moteur |
| Fiche Lieu → À propos | ✅ | onglet existant |
| Fiche Lieu → Communauté | 🟡 | onglet « Membres » existant (`profile-members`) ; le CDC demande le libellé « Communauté » (aussi pour les acteurs : « Membres > renommer Communauté ») — un libellé de config, à poser sur demande |
| Lieux hors de l'annuaire des acteurs | ✅ | `/annuaire` et l'onglet admin « Annuaire » excluent le tag (`$nin`, mesuré §9 lot 7) ; onglet admin « Lieux de santé » dédié |

---

## 4bis. Questions de Thomas — réponses établies

| Question | Réponse |
|---|---|
| « L'annuaire, c'est des orgas ? » | **Oui**, `defaultTypes: ["organizations"]` sur `/annuaire`. Les projets ont leur page (`defaultTypes: ["projects"]`), les ressources mêlent `poi` + `projects`. |
| « Les champs du dynform des fiches ? » | **Aucun champ spécifique pour l'instant** (position de Tibor). Piste unique évoquée : une **liste des sujets pratiqués**. Le formulaire costum n'est donc **pas écrit**, et le bouton de création **pas activé** (un `modal` sans `costumForms` rend `null` en silence — cf. §11). |
| « C'est lié à un source key ? » | **Oui — et c'est le bon choix.** Le périmètre runtime est le costum (`source.key` / `source.keys` / `reference.costum`), avec la garde de modération. |
| « Ou c'est un annuaire méta ? » | **À terme oui** (CPTS, MSS, Thésis, ARS) — via `sourceKey` en tableau. Pas aujourd'hui : aucun partenariat n'est signé. |
| « Si lié à un tag seulement c'est pas fou » | **Confirmé par la mesure.** Le tag seul est un mauvais périmètre runtime : il impose `notSourceKey` sans garde `toBeValidated` (publication immédiate, sans modération) et rend le référencement admin inopérant. |

**La synthèse qui réconcilie Thomas et Tibor** — les deux positions ne s'opposent pas, elles
décrivent **deux moments** :

> le tag `#santé` est la **source d'amorçage** (ce qu'on importe / référence),
> le costum est le **périmètre de service** (ce qu'on interroge à l'exécution).

Le chemin est donc : reprendre les **1 088 fiches** taguées `#santé` → les trier et nettoyer avec PSR
→ les **référencer** sous `reference.costum: "EcosystemeSanteReunion"` → le site les sert par le costum,
avec modération. Aucune ligne de la config actuelle n'est à jeter pour cela.

---

## 5. Modèle de données réel

Sondé le **29/07** sur `https://www.communecter.org`.

| Fait | Valeur |
|---|---|
| Entité | `EcosystemeSanteReunion` — `organizations`, type `NGO`, « Rézo Santé Réunion » |
| Costum | **`null`** |
| Liens | `members(2)` — rien d'autre |
| Tags portés par l'entité | `Santé` · `Ecran` · `Addiction` · `Alimentation` · `Activité physique` · `Competences psycho social` · `Sommeil` · `sédentarité` · `Santé Sexuelle` |
| Périmètres sondés | **9 · tous VIDES** (`config:probe`) |

**Conséquence directe** : le site rend parfaitement (14/14 pages, 40/40 sections au sondage — 41
depuis le 30/07) mais **toutes ses pages de recherche seront désertes en production** tant qu'aucune
fiche n'est rattachée au costum (créé depuis, le 30/07 — §6bis). Ce n'est pas un défaut de
configuration : c'est l'état de la donnée.

**Piège évité** — le vocabulaire de thématiques donné à l'oral ne correspond pas aux tags réels :

| Page | Tag demandé | Tag réel de l'entité | Filtre finalement écrit |
|---|---|---|---|
| `/theme/nutrition` | Nutrition | **Alimentation** | `["Alimentation","Nutrition","alimentation","nutrition"]` |
| `/theme/addictions` | Addictions | **Addiction** (singulier) | `["Addiction","Addictions","addiction","addictions"]` |
| `/theme/bien-etre-mental` | Bien-être mental | **Competences psycho social** | `["Competences psycho social","Santé mentale","Bien-être mental","bien-etre-mental"]` |
| `/theme/activite-physique` | Activité physique | ✔ + `sédentarité` | `["Activité physique","sédentarité","activite-physique","Activite physique"]` |
| `/theme/sommeil` | Sommeil | ✔ | `["Sommeil","sommeil"]` |
| `/theme/culture-sante` | Culture & Santé | — | `["Culture & Santé","Culture et Santé","Culture","culture","Santé","santé"]` |

Sans ce réalignement, **trois pages sur cinq seraient restées vides en silence**, même une fois les
données présentes. Les filtres acceptent volontairement plusieurs graphies.

**Trois tags de l'entité ne sont couverts par aucune page** : `Ecran`, `Santé Sexuelle`, `Santé`
(générique). À arbitrer — cf. §11.

### 5.1 Volumétrie du gisement `#santé` — et la file RÉELLEMENT actionnable

⚠ **Correction du 29/07** : le chiffre de « 1 088 » annoncé en séance n'est **pas reproductible** tel
quel — il agrégeait trois collections avec une correspondance de tag *large*. Le nombre qui compte
n'est pas le gisement brut, c'est **ce que l'écran de référencement accepte de proposer** : il filtre
sur `preferences.isOpenData: true` (cf. §5.5).

| Collection | tag `santé` (brut) | **référençable** (`isOpenData: true`) |
|---|---|---|
| `organizations` | 952 | **711** |
| `projects` | 47 | **23** |
| `poi` | 89 | **0** |
| **Total** | 1 088 | **734** |

**La file de travail de PSR est donc de ~734 fiches**, et **89 POI santé sont hors d'atteinte** de cet
écran (sur toute la plateforme, seuls 3 POI portent `isOpenData: true`). Les reprendre exigerait une
autre voie que le référencement.

Autres mesures : le filtre de tag est **insensible à la casse** (`santé` = `Santé` = 1 088) ; les
costums `PromotionSanteLaReunion` / `promotionSanteLaReunion` renvoient **0** — PSR n'a pas de costum
non plus.

### 5.2 ⚠ Les tags thématiques ne peuvent PAS porter les pages thématiques

Mesure par tag, sur `organizations` + `projects` + `poi` :

| Tag | Résultats | Verdict |
|---|---|---|
| `Alimentation` | **1 348** | **plus que tout le corpus `#santé`** → tag générique de la plateforme (agriculture, alimentation durable…), pas un tag santé |
| `Sommeil` | 13 | trop peu |
| `Addiction` | 6 | trop peu |
| `Ecran` · `Santé Sexuelle` · `sédentarité` | 2 chacun | anecdotique |
| `Activité physique` | **1** | inexploitable |
| `Competences psycho social` | **1** | inexploitable |

**Conclusion** : les 9 tags de l'entité sont **l'auto-description de l'organisation**, pas une
classification du corpus. Une page « Activité physique » filtrée sur ce tag afficherait **1 fiche** ;
une page « Nutrition » filtrée sur `Alimentation` afficherait **1 348 fiches en majorité hors sujet**.

C'est précisément le « **peut-être une liste des sujets pratiqués** » évoqué par Tibor qui doit
combler ce trou : la classification thématique **n'existe pas encore** et doit être produite pendant
le travail de tri/nettoyage avec PSR. Les 5 pages thématiques sont donc **en attente de vocabulaire**
(cf. §11).

### 5.3 Sémantique des filtres de tags — piège vérifié

| Forme écrite | Comportement mesuré |
|---|---|
| `"tags": ["A"]` | correspondance **large** |
| `"tags": ["A","B"]` | **OU** (union), pas ET — mesuré : `["Alimentation","Sommeil"]` = 1 348 = `["Alimentation"]` seul |
| `"tags": {"$in": [...]}` | **plus strict** — `$in ["santé","Santé"]` = **683** contre 1 088 pour `["santé"]` |

`$in` n'est donc **pas** un simple « accepte plusieurs graphies » : il **restreint**. Les filtres
thématiques de la config utilisent aujourd'hui `$in` ; ils devront être revus en même temps que le
vocabulaire (§11).

### 5.5 `source.key` · `source.keys` · `reference.costum` · `sourceKey` — le fonctionnement établi

Question posée par Thomas, tranchée par mesure sur `www.communecter.org` le 29/07. **Trois champs de
document et un paramètre de requête**, qu'il ne faut pas confondre :

| Nom | Nature | Contenu |
|---|---|---|
| `source.key` | champ, **chaîne** | le costum **d'origine** (création / import) |
| `source.keys` | champ, **tableau** | tous les costums de **rattachement** |
| `reference.costum` | champ, **tableau** | les costums qui ont **référencé** la fiche sans en être la source |
| `sourceKey` | **paramètre** de requête (SDK + backend), **tableau** | ce qu'on interroge |

**Le multi-source natif existe et fonctionne**, sans développement :

- `sourceKey` est typé `string[]` de bout en bout (config → `buildSearchPayload` → SDK → backend) et
  sérialisé `sourceKey[]=a&sourceKey[]=b`.
- Le backend renvoie **l'union exacte et dédupliquée** : `[institutBleu, sportSanteBienetre]` = 320
  = 74 + 246 ; six clés = 10 549 = somme exacte. Une clé répétée ne double rien ; un slug inexistant
  renvoie 0 (pas de repli silencieux).
- `sourceKey` matche **les trois champs à la fois** — c'est donc le **seul** mécanisme qui capte le
  référencement, donc les structures qu'on affiche sans les posséder.
- Le modèle l'autorise nativement : **4 519** organisations ont ≥2 entrées dans `source.keys`,
  **4 280** en ont ≥2 dans `reference.costum`.

**Deux pièges mesurés** : `notSourceKey: true` **annule** `sourceKey` (bascule sur les 29 000+
organisations du réseau) — les deux ne cohabitent jamais ; et le `$or` doit être un **objet**, la
forme tableau canonique de MongoDB renvoie un **HTTP 500**.

### 5.6 Le référencement (`reference.costum`) — de bout en bout

**Geste** : `/admin` → section builtin `reference` → sous-onglet « Rechercher & référencer »
(recherche sur **tout** Communecter, hors costum) → bouton « Référencer » sur une ligne.
**Appel** : `carrier.addReference(type, id)` → `setSource({action:"add", set:"reference"}, …)` →
`POST /co2/admin/setsource/action/add/set/reference` (bearer).
**Écriture** : le slug du costum est poussé dans `reference.costum` du document distant — **et rien
d'autre**. `source.key` et `source.keys` restent au propriétaire d'origine.
**Effet** : la fiche entre dans le périmètre de toutes les sections de recherche du site.

Preuves sur données réelles : `openAtlas` → `reference.costum: ["transiter","institutBleu"]` sans
aucun bloc `source` ; `LA SOLID'EURE` → source `franceTierslieux`, référencée par 3 costums tiers.

**Quatre limites à connaître avant de planifier la reprise :**

1. **Une fiche à la fois.** Aucune action de masse dans l'écran de référencement.
2. **Le garde-fou `preferences.isOpenData: true`** exclut d'office les fiches non ouvertes — d'où les
   **0 POI référençables** (§5.1).
3. **Le backend ne déduplique pas** : re-référencer ajoute un doublon. Cas réel observé :
   `laRaffinerie3` porte 30 entrées, dont la paire `["franceTierslieux","tiersLieux"]` répétée 8 fois.
   L'UI compense en masquant le bouton, mais un appel direct dupliquerait.
4. **Référencer = publier immédiatement.** `addReference` ne porte aucun champ de validation.

### 5.7 Modération — verdict

**Reprendre des fiches d'autrui n'est pas modéré *a posteriori*, et ne peut pas l'être par ce
mécanisme.** Mais ce n'est pas un défaut : la modération est **a priori, par le geste** — aucune
fiche n'entre sans le clic d'un administrateur dans la file de référencement. C'est exactement ce
dont PSR a besoin pour trier.

Le flag `toBeValidated` sert **l'autre** cas : les fiches créées par des tiers **via le site**.

⚠ **Correction du 29/07 (précision du client)** : ce cas **existera**. Des formulaires costum liés au
costum `EcosystemeSanteReunion` sont prévus. Trois conséquences, qui rendent la correction du lot 1b
d'autant plus nécessaire :

1. **La modération par flag devient la voie principale**, à côté du référencement. Deux flux
   distincts cohabiteront : *référencer* une fiche existante (publication immédiate, tri a priori
   par le geste) et *créer* une fiche via le site (dépôt en attente, tri a posteriori par le flag).
2. **La porte de validation doit être armée** — c'est fait : `sourceKey` + `costumSlug`, sans
   `notSourceKey`. Sans cela, les fiches en attente seraient **publiées immédiatement** sur le site.
3. **Il faut une file de validation**, sinon les fiches déposées sont invisibles ET invalidables.
   Ajoutée au lot 1c : onglet « Validation » → section builtin `moderation`.

⚠ Ne PAS configurer le bloc `status` d'une resource admin : le schéma prévient que ses sous-champs
**ne sont pas encore câblés** (`src/modules/admin/schema.ts:28-42`, « Ne PAS écrire de valeur
non-défaut d'ici là », décision du 2026-07-07). La section `moderation` seule suffit.

**Défaut corrigé le 29/07 dans cette config.** La porte de validation native
(`applyValidationGate`, [`buildSearchPayload.ts:95-109`](../src/modules/search/lib/buildSearchPayload.ts))
pose **deux** filtres — `preferences.toBeValidated.<slug>` **et** `source.toBeValidated.<slug>`, tous
deux en `$exists: false`. Elle sort prématurément dans deux cas : `notSourceKey` vrai (ligne 102) ou
`costumSlug` absent (ligne 101). La config livrée en première intention cumulait les deux défauts et
réimplémentait la garde à la main sur **un seul** champ avec `$ne: true` — un opérateur **plus
permissif**, démontré inopérant sur une fiche réelle (`vegetalitec`, en attente chez `cressReunion`,
passait le filtre). Correction appliquée : `notSourceKey` et le `$or` manuel supprimés,
`sourceKey: ["EcosystemeSanteReunion"]` + `costumSlug: "EcosystemeSanteReunion"` posés sur les **9** `baseParams`.
La garde native s'applique donc désormais, et le passage au multi-source se fera en ajoutant des clés
au tableau.

### 5.8 Qualité de données — cible de nettoyage déjà identifiée

**PSR existe en double** : `PromotionSanteLaReunion` (« PROMOTION SANTÉ RÉUNION ») et
`promotionSanteLaReunion` (« PROMOTION SANTE LA REUNION ») — deux entités ne différant que par la
casse et les accents. Illustration concrète du « trier, nettoyer les données » de Tibor, et premier
doublon à traiter puisqu'il concerne le porteur lui-même.

---

## 6. Fichiers concernés

| Domaine | Fichiers |
|---|---|
| Config | [`../config.prod.rezo-sante-reunion.json`](../config.prod.rezo-sante-reunion.json) |
| Déclaration du site | [`../sites.json`](../sites.json) — `{slug, config, css, images}` (vérifié 03/08 ; **ni `domain` ni `coolifyApp`** : la cible de déploiement n'est pas déclarée, cf. §8) |
| Thème | `config.theme` (couleurs + typographie : `sans` Hanken Grotesk, `serif` **Fraunces**, `mono` Spline Sans Mono) + [`../src/index-rezo-sante-reunion.css`](../src/index-rezo-sante-reunion.css) (feuille propre depuis le 30/07) |
| Assets | **7 visuels** dans `public/images/rezoSanteReunion/` : 5 fournis le 29/07 (4 thématiques + accueil) + `hero-culture-sante-reunion.jpg` et `hero-addictions-sante-reunion.jpg` fournis le 27/08 (lot 4) — **les 7 générés par IA**, à remplacer par de vraies photos avant mise en ligne ; clé `images` déclarée dans `sites.json` |
| Code moteur partagé (lot 7) | [`../src/modules/profil/forms/costum/sharedCodecs.ts`](../src/modules/profil/forms/costum/sharedCodecs.ts) — codec de groupe `fixedTags:read/write` (+ `sharedCodecs.fixedTags.test.ts`) · [`../src/modules/search/components/card/CardProfile.tsx`](../src/modules/search/components/card/CardProfile.tsx) — `card.tagColors` honoré (+ `CardProfile.test.tsx`) · garde config-driven du formulaire lieu : [`../src/modules/profil/forms/rezo-sante.configDriven.test.ts`](../src/modules/profil/forms/rezo-sante.configDriven.test.ts) · fixtures `__fixtures__/configCostum.ts`, `tests/preflight/__effective__/rezo-sante-reunion.json` |

---

## 6bis. Le costum backend — ce qui a été posé, et ce qui manque encore

**Posé le 30/07** sur l'org porteuse `Rézo Santé Réunion` (`6a4ccc3b9da32f33e85e4c43`, slug
`EcosystemeSanteReunion`) :

```js
costum: { slug: "costumize", language: "fr" }
```

Trois choses à comprendre sur ces deux clés :

- **`slug` désigne le MOTEUR, pas le site.** C'est le motif *costum-in-org* : `costumize` est le
  moteur générique partagé, et le slug du SITE est celui de l'org porteuse. Même structure que
  `institutBleu`, `sportSanteBienetre` et `equipementsSportifs974`, qui portent tous
  `costum.slug = "costumize"`. C'est bien `EcosystemeSanteReunion` que la config envoie en `costumSlug` et
  en `sourceKey`, et son entrée dans la collection `slugs` existait déjà.
- **`language`** est défaussé à `"fr"` par les deux backends s'il manque ; l'écrire évite de dépendre
  de ce défaut.
- **Volontairement absents** : `host` — le domaine `rezoSanté.re` est *visé*, pas en service, et
  l'inscrire activerait la résolution par hôte du legacy sur un domaine qui ne répond pas — ainsi que
  `app` et `htmlConstruct`, qui relèvent de la construction d'UI legacy dont site-json n'a pas besoin
  (il fait tout par config).

**Ce que ça débloque.** Avant, `POST /co2/cms/getcostumjson?slug=EcosystemeSanteReunion` rendait une
**HTTP 500** sur le legacy : `GetCostumJsonAction.php:21` fait `$costum = $costum["costum"]` sans
garde, et l'index manquant lève un E_NOTICE que Yii convertit en exception. Le backend Node, lui,
tolérait et rendait `{language, id}` — c'est la sémantique de PROD (en `error_reporting(0)` PHP
auto-vivifie). Après, **les deux rendent 200 et la réponse est byte-identique** :
`{"result":true,"msg":"Success","data":{"slug":"costumize","language":"fr","id":"6a4ccc3b…"}}`.

**Ce que ça ne débloque PAS — et c'est le vrai reste à faire.** Le périmètre est toujours **vide** :
`sourceKey[]=EcosystemeSanteReunion` renvoie **0 résultat** sur les deux serveurs, parce qu'aucune fiche ne
porte encore ce slug dans `source.key`, `source.keys` ou `reference.costum`. Créer le costum le rend
*résolvable* ; le peupler est un travail de donnée distinct — référencement à l'unité (§5.6, avec ses
quatre limites) ou import.

### 6bis.1 Le `typeObj` — posé le 08/09, et ce qu'il déclare

Les formulaires du lot 5 (§9) exigeaient des champs que le contrat d'écriture du SDK ne connaît pas.
Un costum les déclare dans `costum.typeObj.<clé>.dynFormCostum.beforeBuild.properties` — c'est cette
déclaration, et elle seule, qui les rend écrivables (`costum/co/resolved` la sert, `liveDigest` du
SDK la digère). Trois nœuds, sur le modèle exact de `parent62.costum.typeObj.recoveryCenter` :

| clé `typeObj` | collection | propriétés déclarées |
|---|---|---|
| `organizations` | annuaire | `thematic` |
| `projects` | projets | `thematic`, `beneficiaires` |
| `poi` | ressources | `thematic` |

chacune `{ inputType: "selectMultiple", list: …, select2: { multiple: true } }`, avec
`costum.lists.thematiques` (6 valeurs) et `costum.lists.beneficiaires` (10 valeurs). Vérifié digéré
par le SDK : `thematic` array/6 enum sur les trois collections, `beneficiaires` array/10 sur projets.

Le nom `thematic` n'est pas un choix libre : c'est **déjà** un champ du contrat `ADD_ORGANIZATION`
(`array<string>`), et celui qu'emploie le formulaire annuaire de Sport Santé Bien-Être. Un seul nom
pour les trois collections, aucun doublon avec un champ de base.

> ⚠ **Deux pièges pour l'application au backend de DÉPLOIEMENT.**
>
> 1. **Ne pas `$set` le bloc `costum` entier — `costum.slug` désigne le MOTEUR, pas le site.** L'org
>    porte `{ slug: "costumize", … }` ; écrire uniquement `costum.typeObj`,
>    `costum.lists.thematiques` et `costum.lists.beneficiaires`.
>
>    **Ce n'est pas une question de style : un `slug` qui ne désigne aucun document existant de la
>    collection `costum` CASSE TOUTE ÉCRITURE d'entité du costum.** Chaîne mesurée le 08/09 (l'erreur
>    a été produite en vrai, puis remontée à sa source) :
>    `Costum::init` fait `PHDB::findOne(Costum::COLLECTION, {slug: <costum.slug de l'élément>})`, et
>    **tout son corps est sous `if(isset($c) && !empty($c))`** — moteur introuvable ⇒ init muet ⇒
>    `cacheCostumInit` ne met rien en cache ⇒ `CacheHelper::getCostum()` rend vide ⇒
>    `DataValidator::validate` ne retire plus `costumSlug`/`costumType`/`costumId` des valeurs (ce
>    `unset` est conditionné à `!empty($costum)`) ⇒ la clé tombe dans le `else` et le save échoue sur
>    **`Contenu Invalide costumType : Poi`**. Le costum n'a pas besoin d'être « rendu » par le legacy
>    au préalable : `costumCacheParams()` réchauffe le cache à la volée depuis `$_POST["costumSlug"]`
>    — mais seulement si `Costum::init` aboutit.
>
>    Deux conséquences pratiques : (a) `costum/co/resolved` **ne suffit pas à valider** un costum, il
>    tolère un moteur absent (`$doc = array()` → overlay seul) là où le chemin d'écriture legacy ne
>    le tolère pas — le test qui compte est un vrai save ; (b) le `typeObj` du moteur `costumize`
>    étant **vide**, il n'apporte rien au `typeObj` fusionné : l'enjeu du bon `slug` est la
>    résolution elle-même, pas son contenu.
> 2. **Vider le cache legacy** après écriture : `GetCostumJsonAction` met la réponse en `CFileCache`
>    sous `costumlite<id>`. Sans purge, l'ancienne valeur (vide) continue d'être servie.
>    `costum/co/resolved`, lui, n'a pas de cache.

---

## 7. Choix techniques et justifications

| Décision | Pourquoi |
|---|---|
| Archétype `parent62` | seul du parc à tenir **annuaire + ressources + projets** ensemble, et ses 8 pages `/theme/*` sont un gabarit directement transposable |
| Périmètre par **costum**, pas par tag `#santé` | le tag impose `notSourceKey` sans garde → publication immédiate sans modération, et référencement admin inopérant. Le costum est de toute façon requis par l'import |
| CSS **propre** `index-rezo-sante-reunion` (30/07 — revient sur le partage initial d'`index-parent62`) | la feuille parent62 embarquait ~60 lignes d'identité locale (10 couleurs de territoire `#territoire-*`, `.p62-*`) dont **aucun sélecteur ne pouvait correspondre ici** (vérifié : 0 occurrence dans la config). La nouvelle feuille (165 lignes à sa création, 168 depuis les commentaires Fraunces de `306380c8`) ne garde que le générique : mapping `@theme inline`, réglages document, mini-prose légale, scrollbar, `--gradient-section`. Rien ne change à l'écran — tokens et polices viennent de `config.theme`. Le partage reste légitime **à design identique** (communes, sites sport) ; ce n'en était pas un cas (`82669e97`) |
| Titres **Fraunces** (serif douce à taille optique), à la place du Baloo 2 hérité (30/07) | Baloo 2 venait de `config:init --from parent62`, pas d'un choix : le rond-jovial travaille contre les pages addictions / santé mentale et l'audience institutionnelle (ARS, CPTS, Thésis). Corps inchangé (Hanken Grotesk), mono conservée (Spline Sans Mono) ; repli passé de `sans-serif` à `serif`. Vérifié : Fraunces porte réellement les 4 graisses `400;500;600;700` que `buildGoogleFontURL` demande toujours — sinon le navigateur synthétise de faux gras (`306380c8`) |
| Thème « Lumière du matin » (vert feuille `oklch(0.52 0.13 145)` + or `oklch(0.78 0.13 80)`) | le parc est saturé de bleus (7 configs) ; les visuels de référence du client sont en lumière dorée et verts naturels ; le corail glissait vers le registre « urgence », inadapté à la prévention |
| 5 thématiques en `chart1..5` | une thématique = une teinte, réutilisée par les graphiques et l'observatoire si un jour il est activé. **Budget épuisé au lot 4** : le schéma (`site-schema.ts`) ne définit que `chart1..chart5`, aucun `chart6`. La 6ᵉ thématique (Culture & Santé) réutilise le token **`accent`** (déjà valide sur `action-tiles`/marqueurs de carte/`tagColors`) plutôt qu'une couleur en dur — cf. §13 pour la question ouverte si une 7ᵉ thématique arrive |
| `hero-text-shadow`/`hero-text-shadow-strong` (lot 4, `shared.css`) au lieu de `drop-shadow`/`drop-shadow-lg` sur les héros `hero-tinted-overlay` | les utilitaires Tailwind plafonnent à 0,15 d'opacité — pensés pour l'élévation d'une carte, quasi invisibles pour garantir la lecture d'un titre blanc sur une photo claire (constaté sur le nouveau visuel `/theme/culture-sante`, ciel et sable clairs). Custom properties avec repli invariant, surchargeables via `theme.customCSS` — même patron que `--color-hero-tint`, pas une valeur en dur isolée |
| Header `transparent-scroll` **sans** `piggyBank` ni `urgenceButton` | standard de fait du parc (10/14) ; les deux autres champs auraient été du décor (pas de cagnotte, pas d'urgence) |
| `sportSanteBienetre` **écarté** malgré son nom | marqué `wip`, et 8 de ses 9 `baseParams` sont vides — le seul renseigné emprunte le `sourceKey` d'un autre site |
| Pas de section `articleFeed` | le module blog n'est pas activé sur ce site |
| Lieux de santé = **organisations taguées `lieux-sante`** (lot 7), pas une collection ni un sous-type | c'est le modèle demandé ; une organisation porte adresse, géolocalisation, photo et fiche `/profil/<slug>` sans rien inventer. Les lieux sont **exclus** de l'annuaire des acteurs (public et admin) par `defaultFilters.tags.$nin` — égalité exacte côté serveur, mesurée en local (§9 lot 7) ; l'exclusion tient parce que le formulaire écrit le tag tel quel |
| Tag imposé par le codec de groupe **`fixedTags`** (nouveau, générique, `params: {field, fixed[]}`) plutôt qu'une estampille `append` ou `createDefaults` | `createDefaults` pré-remplit un tag que l'utilisateur peut retirer (la fiche sort de l'annuaire) ; `stamps append` refusionne les tags serveur en édition et rend tout mot-clé libre indélébile (constat du lot 5, `rezo-sante/fns.ts`). Le codec retire le tag de l'affichage et le remet en tête à chaque enregistrement ; la liste des tags vit en config, réutilisable par un autre site |
| Cartes `profile` avec `tagColors.hideTags: ["lieux-sante"]` (égalité stricte, clé ajoutée au schéma à la revue — `hidePrefixes` aurait emporté « lieux-sante-mentale ») — `CardProfile` et la popup de carte honorent désormais `card.tagColors` | un annuaire filtré sur un tag n'a pas à le répéter sur chaque carte ; même brique que `CardDefault` (`collectChipValues`/`decorateTags`), identité sans conf : rien ne change pour les 24 annuaires du parc |
| `type: "LocalBusiness"` et `role: "admin"` par `mutation.inject.extraFields` | `type` est requis par le serveur (`Organization::$dataBinding`, règle `required`) et n'est pas dans la liste de champs demandée ; `role: admin` rend le créateur éditeur de sa fiche. Patron de cyber-reunion et institut-bleu. Valeur **confirmée par Judi le 30/09** (« créer les en LocalBusiness par défaut ») |
| Clic sur un lieu → fiche `/profil/<slug>` (`itemAction: {kind: "profil"}`, liste ET carte) | la « fiche » demandée existe déjà : gabarit `profiles.organizations` (à propos, galerie, localisation) avec sa route d'édition ; un aperçu en tiroir aurait doublé ce gabarit |
| Admin annuaire : `create: "add-rezo-sante-acteur"` explicite ; menu « Créer » des citoyens : `addConfig.custom` (acteur + lieu) | avec deux formulaires `organizations`, `create: "inherit"` et `costumCreateKey` ne tranchent plus et retombent sur la modale générique — la garde d'impact (`__effective__`) l'a montré. C'est le mécanisme prévu par le moteur (« le site déclare l'entrée qu'il veut via `addConfig.custom` », précédent institut-bleu) |

---

### 7.1 Direction visuelle — « Lumière du matin »

Direction arrêtée à partir d'une **maquette Lovable fournie par le client** (29/07), reprise en
**inspiration** et non en copie (consigne explicite : « n'applique pas tout »).

**Repris** : le registre chaud et lumineux (lumière dorée, verts naturels, ocre), la feuille comme
icône de marque (`logoIcon: "leaf"`), le mode clair, et le rythme de home — héro → vision →
écosystème des thématiques → passage à l'action → communauté → appel final.

**Écarté** : le compteur d'argent `piggyBank` (« 125 400 € ») et le bouton « Actions urgentes »
(`urgenceButton`) — aucune cagnotte sur ce site, ces champs auraient été du décor ; les chiffres-clés
inventés de la maquette (« 18K+ membres », « 450+ associations ») — **on n'affiche pas de statistique
fabriquée** ; et les pages de remplissage (Ambassadeurs, Presse, Recrutement, Charte…).

**Correction de palette apportée par la maquette** : dans ma première version, `chart1` (nutrition)
était un vert `130` — quasiment le `145` du `primary`. La thématique se serait fondue dans la couleur
de marque. La maquette traite la nutrition en **chaud** (pomme orangée) et réserve le vert à la
marque. Palette finale, cinq teintes franchement distinctes, aucune ne heurtant le primary :

| Thématique | token | teinte |
|---|---|---|
| Nutrition | `chart1` | ambre-orangé `65` |
| Activité physique | `chart2` | corail `25` |
| Sommeil | `chart3` | indigo `265` |
| Addictions | `chart4` | prune `320` |
| Bien-être mental | `chart5` | turquoise `195` |
| Culture & Santé (lot 4, 27/08) | `accent` | or chaud `oklch(0.78 0.13 80)` — `chart1..5` épuisés (§7) |

**Visuels câblés** (lot 1d, complété lot 4) : `mission-healthcare` en héro d'accueil (cercle
intergénérationnel — la plus « réseau » des thématiques), et les **6** `hero-*` sur leurs pages
thématiques respectives (`hero-tinted-overlay`) — les quatre d'origine (29/07), `hero-culture-sante-reunion.jpg`
(27/08, cercle de danse et percussions traditionnelles) et `hero-addictions-sante-reunion.jpg`
(27/08, cercle d'écoute et d'entraide en extérieur) fournis par le client. Toutes générées par IA,
même registre visuel.

✅ **`/theme/addictions` a désormais son visuel (lot 4, 27/08)** — dernière des 6 pages thématiques à
passer de `title` à `hero-tinted-overlay`. La planche des 6 thématiques est maintenant homogène.

**Correctif de lisibilité (lot 4, 27/08)** : les héros `hero-tinted-overlay` utilisaient
`drop-shadow`/`drop-shadow-lg` de Tailwind sur le texte blanc — des utilitaires plafonnés à 0,15
d'opacité, pensés pour l'élévation d'une carte, pas pour garder un titre lisible sur une photo claire.
Constaté sur un premier candidat visuel très clair (ciel, sable) proposé pour Culture & Santé, puis
vérifié sur les 5 autres pages thématiques et sur `nos-commune` (seul autre consommateur du
composant, clair **et** sombre, desktop **et** mobile) : aucune régression, gain de lisibilité
partout. Détail en §7.

**Essai en cours (30/07, `f0e0893f`) — carrousel des héros.** Un `hero-carousel`, **dérivé** des
héros existants des pages `/theme/*` (titre, sous-titre, image, alt repris tels quels + CTA vers la
page), a été branché **en tête de `/thematiques`** (`sections[0]`, `autoplay: false`). **C'est un
placement d'ESSAI, pas une décision actée** — le message de commit le dit. Passé à 4 diapositives à
sa création (30/07), complété à 5 (Culture & Santé, lot 4) puis à **6** — les 6 thématiques y ont
maintenant chacune leur diapositive, dans l'ordre des pages. Le carrousel en home, comme sur la
maquette Lovable, reste à arbitrer : il coûterait 6 sections, 6 ancres et 6 URL partageables ; et la
photo de home est en 16:9 quand les thématiques sont en 3:2 — le candidat LCP basculerait. Se retire
en enlevant un bloc. Cf. §13.

---

## 8. Étapes de mise en place

1. ☑ ~~**Créer le costum `EcosystemeSanteReunion`** côté Communecter~~ — **fait le 30/07** (lot 2 :
   config minimale *costum-in-org* posée sur l'org porteuse, §6bis). Le costum **résout** ; il reste à le **peupler**.
2. ☐ **Amorcer depuis `#santé`** : extraire les **1 088** fiches taguées, les trier/nettoyer avec PSR
   (à commencer par le doublon PSR lui-même, §5.8), puis les **référencer** sous
   `reference.costum: "EcosystemeSanteReunion"`.
3. ☐ **Arrêter le vocabulaire des « sujets pratiqués »** avec PSR, et le renseigner pendant le
   nettoyage — sans quoi les 5 pages thématiques restent inexploitables (§5.2).
4. ☐ Rejouer `npm run config:probe -- config.prod.rezo-sante-reunion.json` → viser 9/9 périmètres non vides.
5. ☑ ~~Déposer les visuels~~ — fait le 29/07 (5 fichiers, clé `images` restaurée). ☐ Reste : une image pour `/theme/addictions`, une pour la section communauté, et le **remplacement des visuels IA par de vraies photos**.
6. ☐ Compléter les marqueurs « à compléter » du socle légal (§11).
7. ☐ **Trancher l'essai `hero-carousel`** (§7.1) : le garder en tête de `/thematiques`, le porter en
   home, ou le retirer (un bloc à enlever).
8. ☐ Prévisualiser : `VITE_SLUG=EcosystemeSanteReunion npm run dev`.
9. ☐ Build / déploiement (DNS `rezoSanté.re`). **Variables d'env à connaître depuis le 03/08**
   (merge `fix/institut-bleu-ui`) :
   - **`VITE_SITE_PUBLIC_URL`** — URL publique du site-json **lui-même** (canonical, `og:url`/`og:image`,
     `sitemap.xml`, flux RSS) ; lue par `getSitePublicUrl()`
     ([`../src/lib/constant/common.ts`](../src/lib/constant/common.ts)) et
     [`../server/lib/sitemap.js`](../server/lib/sitemap.js) ; dérivée par `deploy:env` depuis
     `sites.json` (`aliases[0]` prioritaire, sinon `domain`). ⚠ L'entrée `EcosystemeSanteReunion` de
     `sites.json` ne déclare **ni `domain` ni `coolifyApp`** (vérifié 03/08) → repli `getServerUrl()`
     (comportement historique) tant que la cible de déploiement n'est pas déclarée.
   - **`VITE_SERVER_URL`** — à ne PAS confondre : c'est le serveur **communecter** (images `/upload`,
     embed co2, cagnotte), qui garde sa valeur parc.

---

## 9. Impacts des modifications

**Lot 1 — 29/07 — création de la config.** Aucun impact sur les autres sites : le CSS
`index-parent62` est **lu**, jamais modifié (les couleurs vivent dans `config.theme`).

**Lot 1b — 29/07 — correction du périmètre (suite à l'enquête §5.5-5.7).** Défaut introduit à la
composition initiale, corrigé le jour même :

| Avant | Après |
|---|---|
| `notSourceKey: true` sur 8 `baseParams` | **supprimé** (il coupait `applyValidationGate`) |
| `defaultFilters.$or` scalaire à 3 clés, écrit à la main | **supprimé** (redondant, mono-costum, non extensible) |
| `"preferences.toBeValidated.…": {"$ne": true}` | **supprimé** — opérateur inopérant, démontré sur `vegetalitec` |
| — | `sourceKey: ["EcosystemeSanteReunion"]` sur **9** `baseParams` |
| — | `costumSlug: "EcosystemeSanteReunion"` sur **9** `baseParams` (arme la porte native à 2 flags) |

Régressions à revalider : aucune constatée — validate ✅, audit **0 constat**, préflight **328/328**,
rendu **40/40**. Le périmètre reste vide (costum absent), donc le comportement de la porte de
validation **n'a pas pu être observé sur des données réelles** : à revérifier après le premier
référencement.

**Lot 1c — 29/07 — file de validation.** Le client précise que **des formulaires costum liés à
`EcosystemeSanteReunion` sont prévus**. Conséquence immédiate : sans file de validation, une fiche déposée
via un formulaire serait masquée par la porte (armée au lot 1b) **et** impossible à valider. Ajout
d'un onglet « Validation » portant la section builtin `moderation` (placée avant `import-export`,
dans l'ordre du flux de travail). Le bloc `status` n'est **pas** configuré (sous-champs non câblés,
cf. §5.7). Gates : validate ✅, audit **0 constat**, préflight **328/328**, rendu **40/40**.

> **Quirk local à connaître** : lancer `npm run config:render` recrée `public/images/rezoSanteReunion/`
> (effet de bord du serveur SSR), ce qui fait échouer le préflight `site-assets` tant que le dossier
> n'est ni déclaré ni supprimé. Sans conséquence : **git ne suit pas les dossiers vides**, donc rien
> n'atteint un commit ni la CI. Un `rmdir` suffit, et le problème disparaîtra dès que de vrais
> visuels seront déposés et la clé `images` restaurée dans `sites.json`.
> **Résolu depuis** : visuels déposés et clé `images` restaurée le 29/07 (lot 1d).

**Lot 3 — 30/07 — identité propre + essai carrousel.** Trois commits, mergés dans `main` le 02/08
via `36430caa` (branche `feat/rezo-sante-et-correctifs-heros`). Aucun impact sur les autres sites — le
premier commit **retire** même le couplage à parent62 :

| Commit | Changement | Gates au commit |
|---|---|---|
| `82669e97` | **Feuille de style propre** `src/index-rezo-sante-reunion.css` (165 lignes) + repointage de `sites.json`. Fin de l'héritage d'`index-parent62.css` et de ses ~60 lignes d'identité parent62 sans sélecteur correspondant ici (§7). Rien ne change à l'écran. | préflight 331 · audit RAS · rendu 14 pages / 40 sections |
| `306380c8` | **Fraunces** en `serif` de `theme.typography`, à la place du Baloo 2 hérité ; repli `sans-serif` → `serif` ; corps (Hanken Grotesk) et mono (Spline Sans Mono) inchangés (§7). | audit RAS · préflight 331 · rendu 14 pages / 40 sections |
| `f0e0893f` | **`hero-carousel` en tête de `/thematiques`** — 4 diapositives dérivées des héros `/theme/*`, `autoplay: false`. **PLACEMENT D'ESSAI, à confirmer** — pas une décision de design actée (§7.1, §13). Les 4 pages thématiques restent en place (ancres et URL intactes). | audit RAS · rendu 14 pages / **41/41 sections** · preload LCP émis sur `/thematiques` pour la seule diapositive 0, `imagesrcset` identique au rendu |

**État au 03/08 — synchronisation transverse (merge `fix/institut-bleu-ui`, `94251b7b`).** Rien de
spécifique à ce site dans les 17 commits mergés, mais deux faits l'atteignent :

- **SDK 1.0.172 publiée** (commit `09e145a0` du 03/08) — fini le `npm pack` local. Règle notamment la
  pose du scope costum côté admin (`setCostumScope`,
  [`../src/modules/admin/lib/ensureCostumScope.ts`](../src/modules/admin/lib/ensureCostumScope.ts)) —
  concerne directement les 9 onglets du back-office de ce site.
- **`VITE_SITE_PUBLIC_URL`** au déploiement (§8) — sans effet tant que `sites.json` ne déclare pas de
  `domain` pour ce site (repli `getServerUrl()`).

Gates rejoués le 03/08 après merge : typecheck ✅ · préflight **412/412 (22 fichiers)** ✅ ·
`config:validate` ✅ 14 pages · 41 sections.

| Gate | Résultat |
|---|---|
| `config:validate` | ✅ 14 pages · **41 sections** (rejoué le 03/08) |
| `audit:config` | ✅ RAS (dernière mesure : 30/07, commit `f0e0893f`) |
| `test:preflight` | ✅ **412/412 (22 fichiers)** (rejoué le 03/08, après merge `fix/institut-bleu-ui`) |
| `config:render` | ✅ 14/14 pages · **41/41 sections** avec contenu SSR (30/07, commit `f0e0893f`) |
| `config:probe` | ⛔ **0/9 périmètres** — le costum RÉSOUT désormais (lot 2), mais le périmètre est vide : aucune fiche ne porte encore `source.key`/`source.keys`/`reference.costum` = `EcosystemeSanteReunion` (§6bis) |

---

**Lot 4 — 26-27/08 — 6ᵉ thématique « Culture & Santé » + correctif de lisibilité des héros.**
Travail réalisé sur la branche `mira-dev`, **non commité** au moment de cette mise à jour
(modifications en working tree). Deux volets :

1. **Ajout de la thématique « Culture & Santé »**, en parité avec les 5 existantes — surfaces
   touchées : nav du header (dropdown Thématiques), colonne footer, home (CTA + `action-tiles`
   `home-thematiques`, 6ᵉ tuile en `accent`), hub `/thematiques` (carrousel + titre + grille
   `categories-grid`, colonnes 5→6), nouvelle page `/theme/culture-sante` (calquée sur le patron
   `hero-tinted-overlay` + `searchHeader` + `searchProStatic` des 4 pages illustrées), `tagColors`
   des **6** pages thématiques étendu à `culture-sante`, 3 facettes `dropdownFilters`
   (`/annuaire`, `/projets`, `/ressources`), et `/a-propos` (tags, stat « 5 »→« 6 », bloc
   `features-glass`). La FAQ éditoriale « Pourquoi santé globale plutôt que prévention ? » (argumentée
   sur cinq domaines imbriqués) a été **délibérément laissée telle quelle** sur décision explicite du
   client — la culture devient une 6ᵉ porte d'entrée pratique sans réécrire cet argumentaire.
   Tag de filtre `$in` écrit comme les 5 autres thématiques (§5). Icône
   `palette`, couleur `accent` (chart budget épuisé, §7). Visuel final : `hero-culture-sante-reunion.jpg`
   — cercle de danse et percussions traditionnelles en extérieur, lumière dorée, **fourni par le
   client** le 27/08, généré par IA comme les 5 autres visuels du site. Trois candidats Unsplash
   avaient été proposés entretemps (un premier écarté : verres de vin/bière visibles, à contre-emploi
   sur un site avec une page Addictions) avant que le client ne fournisse directement ce visuel final,
   plus cohérent avec le registre des 5 autres.
2. **Correctif `hero-text-shadow`** sur `HeroTintedOverlay.tsx`/`shared.css` — détail en §7 et §7.1.
   Composant **partagé avec `nos-commune`** : vérifié clair/sombre/mobile sur les deux configs.
3. **Suite du lot, même jour — visuel Addictions.** Le client a fourni `hero-addictions-sante-reunion.jpg`
   (cercle d'écoute et d'entraide en extérieur) : dernière des 6 pages thématiques à passer de
   `title` à `hero-tinted-overlay`, comblant la limitation documentée depuis le lot 1d. La diapositive
   Addictions a été ajoutée au `hero-carousel` de `/thematiques` (à sa place dans l'ordre des pages,
   entre Sommeil et Bien-être mental) — le carrousel couvre maintenant les 6 thématiques. Détail en
   §7.1.


Gates rejoués le 27/08 :

| Gate | Résultat |
|---|---|
| `config:validate` | ✅ **15 pages** · **44 sections** |
| `audit:config` | ✅ RAS |
| `typecheck` / `lint` | ✅ / ✅ (0 erreur, 21 warnings préexistants ailleurs, aucun sur les fichiers touchés) |
| `test:unit` (préflight inclus) | ✅ **2788/2794** (6 skip) |
| `test:preflight` (seul) | ✅ **532/538** (34 fichiers, 6 skip) |
| `config:render` | ✅ 15/15 pages avec contenu SSR |
| `test:integration` | ✅ une fois isolé des deux effets de bord d'environnement ci-dessus (non liés à ce lot) |
| `config:probe` | non rejoué — le périmètre était déjà à 0/9 avant ce lot (§6bis), rien ne l'a changé |

**Lot 5 — 08/09 — création de fiches : les 3 formulaires costum.** Demande client : un champ
**Bénéficiaires** à l'ajout de projet, et un champ **Thématique** sur les formulaires projets,
annuaire et ressources, dont la valeur alimente `tags` à l'enregistrement.

*Le point dur, et sa résolution.* Aucun des deux champs n'était écrivable : le contrat de base du
SDK ne connaît, pour `projects`, que `name / shortDescription / description / url / public / tags /
address / socialNetwork / profil_avatar`, et le costum ne déclarait AUCUNE extension (absent de
l'artefact bundlé comme du contrat live). Un champ inventé aurait été retiré en silence du
`element/save` par le `DraftProxy` du SDK. La réponse n'était donc pas dans `site-json` : elle était
**en base**, dans le `typeObj` du costum (§6bis.1). Une fois posé, `costum/co/resolved` le sert, le
SDK le digère automatiquement — un slug absent de l'artefact part en live sans qu'il faille
`VITE_COSTUM_FORCE_LIVE` — et les deux champs deviennent réels.

| Surface | Changement |
|---|---|
| `config.costumForms` | **créée** — `rezo-sante-acteur` (organizations), `rezo-sante-projet` (projects), `rezo-sante-ressource` (poi) ; layout `flat`, groupe d'adresse standard, image de profil |
| `profiles.{organizations,projects,poi}.editModals` | **créées**, chacune bornée par un `when` sur `sourceKeys` / `reference.costum` — sans quoi le formulaire s'ouvrirait sur toute entité du type (bug institutBleu, ~29 400 organisations) |
| `admin.tabs` | **inchangés** : les trois onglets étaient déjà en `create: "inherit"`, qui résout seul vers le form costum du bon `entityType` |
| `costumForms.*.fields.tags` | codecs `read`/`write` (`rezoSante:tagsHorsThematiques` / `…AvecThematiques`) — la réconciliation `tags` ⇄ `thematic`. **Aucune `mutation.stamps`** |
| `src/modules/profil/forms/costum/rezo-sante/fns.ts` (+ `registerSpecFns`) | **nouveau** — les 2 seules clés de code des 3 formulaires |
| `src/modules/profil/forms/rezo-sante.configDriven.test.ts` + `costum/rezo-sante/fns.test.ts` | **nouveaux** — 20 tests : pipeline d'écriture réel et helpers purs |
| `tests/preflight/stamps.test.ts` | sentinelle d'inventaire : le site **n'y figure pas**, avec le motif écrit sur place |
| `__contract__/costum-types.live.json` | entrée du costum ajoutée **à la main** — la régénération globale supprimait `associationEkilibre` et `saintpaulSport1`, que le backend local ne résout pas |

*Pourquoi la recopie vers `tags` n'est pas cosmétique.* Toute la surface de filtrage du site
interroge `tags` et jamais `thematic` : les 6 pages `/theme/*` (`defaultFilters.tags.$in`) comme les
filtres « Thématique » de `/projets`, `/annuaire` et `/ressources`. Sans elle, une fiche correctement
qualifiée n'apparaîtrait sur aucune page de thématique. Les 6 libellés sont donc un contrat avec ces
filtres — un test le vérifie contre les `defaultFilters` réels, sans recopier la liste.

*La réconciliation `tags` ⇄ `thematic`.* Elle vit dans les codecs `read`/`write` du champ `tags` :

```
lecture  (édition)   tags affichés = tags en base   −  thématiques de la fiche
écriture (save)      tags envoyés  = tags affichés  ∪  thématiques cochées
```

Les thématiques ne doublent donc pas dans « Mots-clés », cocher pose le tag, **décocher le retire**,
et un mot-clé libre reste supprimable.

> **Pourquoi pas une `mutation.stamps`.** Elle ne sait qu'AJOUTER : `op:"append"` fait
> `unionDedup(targetServerData, payload, valeur)` (`stamps.ts`), donc elle repose tout tag retiré
> dans le formulaire — thématique décochée comprise, et même un simple mot-clé libre. `op:"set"`
> n'est pas une issue : le préflight l'interdit sur un champ présent dans `fields`, et il écraserait
> les mots-clés libres. La réconciliation appartient au CHAMP. Garde de non-retour :
> `rezo-sante.configDriven.test.ts` vérifie qu'**aucun** des 3 formulaires ne porte d'estampille
> `tags`, et le motif est écrit dans la sentinelle de `tests/preflight/stamps.test.ts`, là où on
> s'étonnerait de ne pas trouver le site.

On soustrait les thématiques **réellement stockées sur la fiche**, pas les 6 options du formulaire :
une fiche importée taguée « Nutrition » sans `thematic` renseigné garde ce mot-clé, visible et
supprimable. Le masquer le rendrait invisible tout en le laissant en base — et l'écriture le
supprimerait à l'insu de tous. Deux clés de code, parce qu'un transform de CHAMP ne reçoit pas de
`params` : la règle ne peut pas se déclarer en JSON (même raison que `costum/structure/fns.ts`).

*Un champ retiré.* `email` était proposé au formulaire projet : `config:costum-drift` l'a désigné
fantôme (absent d'`ADD_PROJECT`, donc perdu au save). Retiré plutôt que livré silencieusement mort.

*Deux contraintes de `ADD_ORGANIZATION` que le formulaire annuaire devait satisfaire.* Toutes deux
vérifiées **côté client** par l'AJV du SDK : un manquement lève
`ApiValidationError: ADD_ORGANIZATION - Request validation failed` **sans qu'aucune requête ne parte**,
donc sans rien à lire côté serveur — d'où un diagnostic qui ne peut se faire qu'en rejouant la
validation (schéma de base ⊕ `properties` du costum ⊕ contexte, cf. `ApiClient.callEndpoint`).

| Contrainte | Symptôme | Correctif |
|---|---|---|
| `role` est **requis** (`enum: ["admin","member"]`) et n'a **aucun défaut** au schéma | échec systématique à la création | **champ du formulaire**, `default: "admin"` — c'est ainsi que fait le formulaire générique du parc (`addOrganization.descriptor.ts` + `inject.role`), qui posait déjà la question ; la remplacer par une modale costum ne devait pas l'escamoter |
| `email` est `{format:"email"}` **sans alternative `const:""`**, contrairement à `url` ou `geo` | échec dès que l'email est laissé vide | `write: "omitEmpty"` — clé partagée prévue pour « les champs optionnels que l'AJV ADD rejette si envoyés vides ». L'édition est inchangée : `emitEmpty` retransforme l'absence en clear typé, nécessaire pour vider l'adresse d'une fiche |

Les deux autres formulaires ne sont pas concernés : `ADD_POI` et `ADD_PROJECT` n'ont ni `role` ni
`email` requis, et la création de ressource fonctionnait déjà. Quatre assertions gardent le tout
(présence de `role`, email vide omis, email renseigné transmis, vidage en édition possible).

**Lot 6 — 08/09 — changement de slug du costum en production.** Le costum a été renommé côté prod :
`rezoSanteReunion` → **`EcosystemeSanteReunion`**. Le slug n'est pas une étiquette : c'est le
`VITE_SLUG` de `sites.json`, qui **charge l'entité porteuse au boot**, sert de `costumSlug` (porte de
validation), de `sourceKey` (périmètre de recherche), et de valeur testée par les prédicats `when`
des routes d'édition. Répercuté sur toutes ces surfaces :

| Surface | Occurrences |
|---|---|
| `sites.json` → `slug` | 1 (`VITE_SLUG`) |
| `pages[].sections[].props.baseParams` → `sourceKey[]` + `costumSlug` | 10 + 10 |
| `admin.tabs[].sections[].source.defaultFilters.$or` (`source.key` / `source.keys` / `reference.costum`) | 4 × 3 |
| `profiles.{organizations,projects,poi}.editModals[].when.or[].value` | 3 × 2 |
| `costumForms.*.costumSlug` | 3 |
| `commandPalette.entitySearch.params.sourceKey[]` | 1 |
| `__contract__/costum-types.live.json` (clé du costum) · `__effective__/rezo-sante-reunion.json` | fixtures resynchronisées |

**Inchangés, et c'est voulu** : la clé `images` de `sites.json` et le dossier
`public/images/rezoSanteReunion/` (le slug de costum et le dossier d'assets sont deux choses
distinctes) ; le nom du fichier de config, la feuille CSS, le domaine, l'app Coolify ; les
identifiants locaux des formulaires (`rezo-sante-*`) et les clés de transform (`rezoSante:*`), qui
sont des noms de config/registre et non le slug.

> ⚠ **Le backend local n'a pas suivi.** L'organisation porteuse y porte encore `slug:
> "rezoSanteReunion"` (base `prod270726`, instantané du 27/07). Tant qu'elle n'est pas renommée —
> dans `organizations` ET dans la collection `slugs` — le site ne résout plus son costum en local :
> `VITE_SLUG` ne trouve pas l'entité au boot. Sans effet sur la prod, où le renommage a eu lieu.

Gates rejoués le 08/09 :

| Gate | Résultat |
|---|---|
| `config:validate` | ✅ 15 pages · 44 sections |
| `config:costum-drift` | ✅ 0 fantôme sur les 3 formulaires (`_telSlot`/`_telRest` de l'acteur = faux positif du script, qui ne lit pas `field.group` ; les 2 formulaires organisations de sport-sante portent le même signalement) |
| `typecheck` / `lint` | ✅ / ✅ |
| `test:unit` (préflight inclus) | ✅ **3140/3146** (6 skip) — **aucun échec** |
| `config:surface --check` | ⛔ **rouge AVANT ce lot** : le fichier généré est périmé de 3 configs entières (`equipements-Sportifs-Scolaire`, `maison-sport-sante-la-tampon`, `relief`). Régénération volontairement laissée hors de ce lot — elle produit 800+ lignes étrangères. À traiter dans son propre commit |

**Lot 7 — 30/09 — annuaire des lieux de santé.** Demande : dans le menu « Le réseau », une entrée
« Annuaire des lieux de santé » ; une page qui liste les organisations taguées `lieux-sante`, avec une
recherche et une bascule vers la carte ; un bouton d'ajout (nom, description, adresse, mots-clés hors
`lieux-sante`, photo de profil) ; une fiche à l'ouverture d'un lieu. Le cahier des charges annoncé n'a
pas été reçu : le lot suit la demande telle que formulée, à rapprocher du CDC dès qu'il arrive.

| Surface | Ce qui a été posé |
|---|---|
| Menu & footer | enfant `/lieux-sante` (icône `hospital`) après « Annuaire des acteurs » ; lien dans la colonne « Explorer » du footer |
| Page `/lieux-sante` | `searchHeader` (recherche, bouton **Référencer un lieu de santé** → `modal: "add-rezo-sante-lieu"`) › `searchProStatic` : même périmètre que `/annuaire` **+ `defaultTags: ["lieux-sante"]`** ; liste par défaut, `enableMap` pour la bascule, carte `full` à pins photo (`marker.useItemImage`) ; cartes `profile` et popups de carte sans le tag d'annuaire (`tagColors.hideTags`) ; clic → fiche `/profil/<slug>` (`itemAction: profil`, liste et carte) |
| Formulaire `rezo-sante-lieu` | 5 champs visibles : photo, nom, description, localisation (groupe `address` + `geo`), mots-clés ; `type`/`role` injectés ; tag `lieux-sante` imposé par `serializeGroups.tags` → codec **`fixedTags`** (`params.fixed`) — jamais saisi, jamais retirable, jamais affiché dans « Mots-clés » |
| Fiche & édition | gabarit `profiles.organizations` existant ; route `edit-rezo-sante-lieu` **avant** celle de l'acteur, prédicat `tags contains lieux-sante` ET provenance (`sourceKeys` / `reference.costum`) |
| Exclusion des lieux de l'annuaire des acteurs (décision du 30/09) | `/annuaire` : `baseParams.defaultFilters.tags.$nin: ["lieux-sante"]` ; admin « Annuaire » : même `$nin` dans `source.defaultFilters` ; nouvel onglet admin **« Lieux de santé »** (`defaultTags`, `create: "add-rezo-sante-lieu"`, colonnes nom / commune / contact / mise à jour). Les 6 pages `/theme/*` l'excluent aussi (`$nin` ajouté à leur `defaultFilters.tags` après la revue) ; la palette de commandes, non (§11) |
| Effets de bord d'un 2ᵉ formulaire `organizations` | admin « Annuaire » : `create: "add-rezo-sante-acteur"` (l'`inherit` devenait ambigu, garde `edit-modal-scope`) ; profils citoyens : `addConfig.organization: false` + deux entrées `custom` (acteur, lieu), sinon `costumCreateKey` retombait sur la modale générique (vu dans la fixture `__effective__`) |
| Code moteur | codec de groupe générique `fixedTags:read/write` (`sharedCodecs.ts`, 8 tests) ; `CardProfile` honore `card.tagColors` (4 tests) — identité sans conf ; doc/28, doc/07, cartographie des codecs, référence de la skill config-assistant |
| Gardes | `rezo-sante.configDriven.test.ts` : 9 tests sur le lieu — tag posé à la création même sans mot-clé, masqué à l'affichage, mot-clé libre supprimable, un seul contrat tag ↔ `defaultTags` ↔ `hideTags` ↔ `$nin` (`/annuaire`, admin, 6 pages thématiques) ↔ `editModalMatch`, email/téléphone, scope constant et pays par défaut sur les 4 formulaires, bouton public (`requiresAdmin: false`), cache carte invalidé, `profile-tags.hideTags` |

**Périmètre.** Aucune organisation ne porte `lieux-sante`, ni en base locale (0 sur 0 fiche du costum —
le backend local est resté sur l'ancien slug, §11) ni, à vérifier, en production : la page démarre
vide et se peuple par le bouton.

**Mesure serveur de l'exclusion (backend local, 30/09).** `searchFilters` (SearchNew.php) traduit
`filters.tags.$nin` en égalité EXACTE (pas de regex, contrairement à `searchTags`), et `addQuery` empile
chaque clause en `$and` : sur les 4 214 organisations `franceTierslieux` du backend local, `$nin
[TiersLieux]` → **71** ; `[tierslieux]` (casse différente) → 4 213 ; `searchTags [Coworking]` = 1 477,
combiné au `$nin` → **20**. L'exclusion et les filtres thématiques se cumulent donc en ET, et elle ne
tient que sur la graphie exacte — celle que le formulaire écrit (`fixedTags`). `notags`
(`prepareTagsRequete`) n'est PAS utilisable : il n'est appelé que par Poi/Event/Cms, jamais par la
recherche d'organisations.

**Recette locale de Judi (30/09, soir) — trois constats, trois corrections.**

| Constat | Cause établie | Correction |
|---|---|---|
| « Je n'arrive pas à ajouter un lieu » — et la liste reste vide (annuaire et admin) | la création avait **réussi** (`Test lieu`, base locale, 19:34 UTC, tags `lieux-sante` + 3 mots-clés, `type: LocalBusiness`, créateur admin) mais **sans `source`** : sans bloc `scope`, la création repose sur le costum *ambiant* (`useCocolight().entity`), nul en local où le carrier ne se résout pas (slug `rezoSanteReunion`, §11). Sans `source.keys`, la fiche n'entre dans aucun périmètre (`sourceKey`) : invisible partout | `scope: {slugFrom: "constant", constant: "EcosystemeSanteReunion"}` sur les **4** formulaires (patron Ekilibre `structure`, sport-sante) — la création est scopée explicitement, et échoue **bruyamment** si le costum ne se résout pas, au lieu de produire une orpheline. Défaut hérité du lot 5 |
| « Sur l'adresse il n'affiche pas les villes » | le widget d'adresse ne cherche les villes qu'une fois un **pays** choisi (`EditLocationTab` : `if (!addressCountry) return []`) ; le champ caché `addressCountry` partait vide. Le backend local répond bien (`cityAutocompleteByCountry` : « Le Tampon » → 1 ville en `RE` comme en `FR`) | `fields.addressCountry.default: "RE"` sur les 4 formulaires — `buildConfigDefaults` applique le défaut des membres de groupe en création, et `address:read` garde le pays d'une fiche existante. `RE` = 4 345 des 4 360 organisations réunionnaises en base |
| « Ajoute un champ téléphone et mail » | — | section **Contact** du formulaire lieu : `email` (omis si vide, contrainte `format: email` d'ADD_ORGANIZATION) et `telephone` (groupe `telephone`, codec `telephone:read/write`), recopiés de l'acteur |

> ⚠ **En local, deux écritures en base restent à faire à la main** (le renommage du lot 6 n'y a jamais été
> répercuté, §11) : renommer l'organisation porteuse `rezoSanteReunion` → `EcosystemeSanteReunion` dans
> `organizations` ET dans `slugs`, puis rattacher (ou supprimer) `Test lieu`. Commandes dans le message de
> livraison du 30/09. Sans le renommage, la création échoue désormais avec une erreur explicite (costum
> introuvable), ce qui est le comportement voulu.

**Revue adversariale (30/09, 5 relecteurs puis 2 sceptiques par constat).** 36 constats, 26 confirmés,
10 réfutés. Tous les confirmés ont été instruits :

| Constat confirmé | Sort |
|---|---|
| Le bouton « Référencer un lieu de santé » n'était rendu qu'aux **admins du costum** (défaut `requiresAdmin` du moteur) | ✅ `requiresAdmin: false` |
| L'exclusion `$nin` de `/annuaire` **sautait dès qu'une thématique était cochée** (la facette écrasait la clé `tags`) | ✅ moteur : `mergeMongoFilters` compose les opérateurs d'une même clé (`{$nin, $in}`, forme que le serveur traite) — test `mongoFilters.test.ts` |
| `CardProfile` **plantait** sur un `tags` en objet (tableau PHP à trous), forme réelle en base | ✅ helper partagé `lib/normalizeTags` (valeurs pour `{"1": …}`, clés pour `{tag: true}`), repris par `useItem` — 3 tests |
| « Aucun tag » affiché quand tous les tags sont masqués (faux, non traduit) | ✅ tags masqués ≠ fiche sans tag : rien n'est rendu ; le repli historique reste pour une fiche sans tag |
| La **carte** de `/lieux-sante` ne se rafraîchissait pas après création (cache 30 min sous un autre préfixe) | ✅ `searchCostumStaticMapAll` ajouté aux `searchKeys` des 4 formulaires (patron sport-sante / Ekilibre) |
| La garde `__effective__` ne sondait jamais la route lieu (discriminant dans `when`) | ✅ `editModalMatch: {tags: "lieux-sante"}` + `when` pour la provenance ; la fixture sonde maintenant `edit-rezo-sante-lieu` |
| Toast « Organisation créée » au bout d'un parcours qui parle de lieu | ✅ clés `toast.add.poiSuccess/poiError` (« Lieu créé avec succès ») |
| Le texte d'aide du champ « Mots-clés » n'était **jamais affiché** (widget `tags` sans `hint`) — sur les 4 formulaires | ✅ moteur : `TagsWidget` → `FormFieldTags` rend `info` en `FormDescription` ; aide reformulée sans identifiant technique |
| Placeholder « une commune » sans recherche sur l'adresse | ✅ `address.addressLocality` ajouté à `searchBy` |
| Titres de section = libellés de champ (« Localisation / Localisation ») | ✅ « Où le trouver » / « Adresse », « Pour le retrouver » / « Mots-clés » |
| Anglais : « health venues », « health houses » | ✅ « health facilities », « health centres and clinics » partout |
| Masquage par **préfixe** (`hidePrefixes`) alors que le codec compare à l'égalité : « lieux-sante-mentale » aurait disparu | ✅ `tagColors.hideTags` (schéma + `decorateTags`, égalité stricte) — tests `colorBy` |
| Popup de carte : « #lieux-sante » en tête alors que la liste le masque | ✅ `MapPopupDefault` honore `tagColors` (conf de l'item, `itemRules` comprises) — 3 tests |
| Fiche : « lieux-sante » sous « Thématiques de santé » | ✅ `profile-tags.hideTags` (schéma + section), titre « Thématiques et mots-clés » |
| Les 6 pages `/theme/*` listaient les lieux tagués d'une thématique | ✅ `$nin` ajouté (décision « pas de lieux parmi les acteurs ») |
| 4ᵉ normaliseur « unknown → string[] » et 3ᵉ union dédupliquée | ✅ `coerceStringArray` (read par défaut du widget) + `unionDedup` exporté de `stamps.ts` |
| En-tête du test config-driven périmé ; doc en retard ; réserve typecheck/SDK fausse ; `useFilter` inerte | ✅ corrigés |
| Ciblage insensible à la casse (regex) vs exclusion exacte (`$nin`) | 🟡 **assumé** (§11 a) : le formulaire écrit le tag tel quel ; `$not` regex casserait la composition avec les facettes (une seule branche d'opérateur par clé côté serveur) |
| Publication immédiate, sans modération | 🟡 **assumé**, comme les 3 autres formulaires — question §13 |
| `useFilter` inerte sur les 10 autres sections du site | 🟡 lot dédié |

Réfutés (10) : entre autres « `defaultTags` écrase les tags cochés » (aucune facette de tags sur la page),
« contraste 4,45:1 des chips » (mesure hors périmètre du lot), « nommage français dans un module anglais »
(idiome du fichier), « bouton `/annuaire` en modale générique » (préexistant, hors lot).

**01/10 — deux précisions de Judi.** (1) *Les commandes Mongo sont-elles nécessaires en prod ?* **Non** :
elles ne visaient que la base LOCALE (porteuse restée sur l'ancien slug depuis le lot 6, `Test lieu` créé
sans provenance). En production, la porteuse s'appelle `EcosystemeSanteReunion` depuis le 08/09 et toute
fiche créée par le formulaire porte sa `source` grâce au `scope` — rien à écrire en base. (2) *Retirer
« Contacter » et « Suivre » des cartes de lieux* : nouvelle option `list.card.showActions` (absent =
affichés, aucun des 24 annuaires du parc ne change), posée à `false` sur `/lieux-sante`. Les cartes de
`/annuaire` les gardent — le CDC s'interroge sur « Contacter > ça fait quoi ? » : même clé si PSR tranche.

**07/10 — revue de la MR 76 (aboire, relue avec Claude Code) : 3 points bloquants, 6 à discuter,
4 de nettoyage — tous instruits.**

| Constat | Sort |
|---|---|
| **Projets et ressources créés sans organisation parente** : avec un `scope`, la création passe par `me.costum(slug)` et le parent n'est plus auto-injecté depuis `spec.target` | ✅ `inject.parent: true` sur `rezo-sante-projet` et `rezo-sante-ressource` — parent = l'organisation de la fiche d'origine, ou la porteuse (le tableau admin la transmet en `parent`). Garde dans le test config-driven |
| **`mergeMongoFilters` fusionnait trop large** : le serveur n'applique qu'une famille d'opérateurs par champ ; `{$exists}` + `{$in}` aurait fait ignorer la facette en silence | ✅ composition limitée à la paire `$in`/`$nin` (seule que la branche `$nin` traite ensemble) ; les autres familles gardent le remplacement historique — tests |
| **`tags` en objet PHP à trous non géré** par `fixedTags`, `editModalMatch` et le `enTableau` de l'acteur (« [object Object] », écrasement des mots-clés au save) | ✅ **helper source unique `helpers/toStringArray`** étendu aux objets (clés toutes entières → valeurs ; sinon clés), `lib/normalizeTags` supprimé ; repris par `useItem`, les cartes, la popup, le codec `fixedTags`, `rezo-sante/fns.ts` et `entityMatchData` (`tags` normalisé comme `source.keys`) |
| `$in` + `$nin` sur `tags` (pages `/theme/*`, facette de `/annuaire`) : dépend du correctif citizenToolKit `7b19f871` — déployé en prod ? | ✅ **mesuré en production le 07/10** (lecture anonyme, organisations `franceTierslieux`) : `$in [Coworking]` 1 468, `$nin [TiersLieux]` 70, les deux sur la même clé **20** → le correctif est en prod. Un `$and` brut, lui, fait 500 |
| Marqueur comparé de deux façons (inclusion par regex insensible à la casse, exclusions exactes) | ✅ inclusion passée en `defaultFilters.tags.$in` (branche `$in`, égalité exacte) sur `/lieux-sante` et l'onglet admin, à la place de `defaultTags` : toutes les comparaisons sont strictes, une graphie voisine n'est un lieu nulle part |
| Marqueur acceptable comme mot-clé libre dans les 3 formulaires acteur/projet/ressource (l'autocomplétion le proposera) | ✅ `rezoSante:tagsAvecThematiques` le retire à l'écriture (`MARQUEUR_LIEU`, test) : un acteur ne devient pas un lieu par un mot-clé |
| Heuristique clés/valeurs de `normalizeTags` fragile (`{"a": "true"}` → `["true"]`) | ✅ règle « clés toutes entières → valeurs, sinon clés », testée sur les deux formes |
| doc/28 parlait de `hidePrefixes` | ✅ corrigé (`hideTags`, `$in` exact) |
| Onglets admin Annuaire / Lieux : le filtre « en attente » (`$or`) écrasait le `$or` du périmètre — bug préexistant que le nouvel onglet reproduisait | ✅ `mergeMongoFilters` à la place d'`Object.assign` dans `AdminResourceTable` (ET des deux `$or`) ; commentaire de `validationFilter.ts` mis à jour, test de composition |
| Nettoyage : double `resolveAction` dans SearchMap ; pipeline des puces copié dans un 4ᵉ composant et `tagLimit` ignoré par `CardProfile` ; marqueur recopié ~14 fois en config | ✅ `selectedAction` résolu une fois ; `decorateItemTags` (colorBy) partagé par CardDefault, CardEventTimeline, CardProfile et MapPopupDefault, `card.tagLimit` honoré (défaut 3) ; **garde config-driven** : toute liste d'organisations de la config (pages et admin) doit cibler ou exclure le marqueur |

Gates rejoués le 30/09 :

| Gate | Résultat |
|---|---|
| `config:validate` | ✅ 16 pages · 46 sections |
| `audit:config` | ✅ RAS (icône `hospital` connue, aucune référence morte) |
| `config:render` | ✅ 16/16 pages, 46/46 sections avec contenu SSR — `/lieux-sante` 200, 2/2 sections |
| `config:probe --slug rezoSanteReunion` | ⛔ 11 périmètres VIDES — **attendu** : backend local sans fiche du costum (§11), inchangé depuis le lot 6 |
| `typecheck` / `lint` | ✅ 0 erreur (SDK **1.0.195**, installé le 29/09 — la réserve « aac/cagnotte » du lot 6 ne vaut plus) / ✅ 0 message sur le lot |
| unit `lib` · `search` · `profil` · `formEngine` · `admin` | ✅ **1963/1963** après la revue (dont `rezo-sante.configDriven` 22/22, `normalizeTags`, `mongoFilters`, `colorBy`, `CardProfile`, `MapPopupDefault`, `useItem`) |
| `test:preflight` | ✅ 764 passés · 6 skip · 0 échec — fixture `__effective__/rezo-sante-reunion.json` régénérée (diffs voulus : route `edit-rezo-sante-lieu`, `baseParams` de `/lieux-sante`, `builtins.organization` des citoyens → entrées `customs`) |
| Recette navigateur | ❌ **non faite** (clair/sombre, 375 px, lecteur d'écran, création de bout en bout) |

**Lot 8 — 01/10 — renommage de la marque.** Le site s'appelle désormais **Écosystème Santé de la
Réunion** (anciennement « RéseauSanté »). Le nom n'apparaissait que dans du texte **visible** — aucune
clé, aucun identifiant — d'où un renommage mécanique vérifié par recomptage, la structure de la config
restant identique au caractère près.

| Surface | Occurrences |
|---|---|
| `meta.title` · `header.logoTitle` · `footer.copyright` · `footer.contactSection` | 1 chacune (fr + en) |
| `pages[].title` et `pages[].seo.{title,description}` | 11 titres SEO, 5 titres de page, 4 descriptions (fr + en) |
| Prose des pages légales (`mentions-legales`, `confidentialite`), sous-titre d'accueil, FAQ | 5 blocs `html` + 3 chaînes (fr + en) |
| Commentaires de code nommant le site (`index-rezo-sante-reunion.css`, `HeaderTransparentScroll.tsx`, `.design-sync/previews/HeroCarousel.tsx`, `costum/rezo-sante/fns.ts`, `doc/07-module-search.md`, `search/lib/mongoFilters.test.ts`, `costum/sharedCodecs.ts`) | 1 chacun |

**64 occurrences dans la config, 7 dans le code.** Le périmètre couvre aussi le contenu du lot 7 — titre de la page `/lieux-sante` (fr + en) et trois commentaires nommant le site (`doc/07-module-search.md`, `search/lib/mongoFilters.test.ts`, `costum/sharedCodecs.ts`) — écrit avant le renommage. Inchangés : le slug
(`EcosystemeSanteReunion`, cf. lot 6), le nom du fichier de config, la feuille CSS, le dossier
d'assets, le domaine et l'app Coolify.

**La marque est TRADUITE, contrairement à l'ancienne.** `RéseauSanté` était un nom forgé, identique
dans les deux langues ; « Écosystème Santé de la Réunion » est descriptif, donc l'anglais porte
**« Réunion Health Ecosystem »** — registre déjà en place dans la config (« Réunion » sans « Island »,
« whole-person health » pour « santé globale »). Partage net et vérifié par recomptage : **32
occurrences `fr`** et **32 occurrences `en`**, aucune ailleurs. Les commentaires de code, eux, sont en
français et gardent le nom français.

Composés résultants : `meta.title` → `Réunion Health Ecosystem` ; `footer.copyright` →
`© 2026 Réunion Health Ecosystem — Réunion whole-person health network.` ; titres SEO →
`Nutrition — Réunion Health Ecosystem`. La prose des pages légales passe sans retouche
(« Réunion Health Ecosystem processes personal data in accordance with… »).

> ⚠ **Deux points de forme à arbitrer, non touchés.**
> 1. `header.logoTitle` est rendu en `truncate` (`HeaderTransparentScroll.tsx`) : le gabarit ne casse
>    pas, mais 29 caractères au lieu de 11 seront **coupés par une ellipse** sur les écrans étroits.
>    À vérifier au navigateur ; si c'est gênant, la forme courte va dans `logoTitle` et le reste dans
>    `logoSubtitle`, qui est là pour ça.
> 2. Le couple titre + sous-titre répète « Santé » et « Réunion » (« Écosystème Santé de la Réunion /
>    Santé globale à La Réunion »). Resserrer le sous-titre est une décision éditoriale, pas technique.
>
> `meta.keywords` n'a pas été enrichi du nouveau nom — ce serait du SEO non demandé.
> 3. Une phrase d'accueil répète l'île : « À La Réunion, Écosystème Santé de la Réunion relie… », et
>    son équivalent anglais à l'identique. C'est inhérent au nom choisi, présent dans les DEUX langues,
>    et relève de la relecture éditoriale — la prose du client n'a pas été réécrite.

Gates rejoués le 01/10 :

| Gate | Résultat |
|---|---|
| `config:validate` | ✅ 15 pages · 44 sections **à cette date** — 16/46 depuis le merge de `main`, qui apporte `/lieux-sante` (lot 7) |
| `audit:config` | ✅ **RAS** — parité fr/en conservée (les deux langues portent la même chaîne) |
| `test:unit` | ✅ **5472/5473** — l'unique échec, `bundle-size`, est **antérieur et sans lien** : il mesure un bundle construit le 30/09, qui ne contient aucune occurrence de la marque (la config n'est pas embarquée) |


**Lot 9 — 02-04/12 — charte Culture & Santé sur tout le site, filtres et formulaire projet.**
Référence graphique : le *Guide d'utilisation graphique* du label Culture & Santé (juin 2024) —
palette, logotype, typographies. Il s'applique désormais à l'ensemble du site, pas seulement à
`/theme/culture-sante`.

| Domaine | Ce qui change |
|---|---|
| Thème | `theme.colors` (clair + sombre) passe à la palette du guide : indigo `#51669c` en `primary`, corail `#ec6654` en `accent`, turquoise / ocre / ciel / vert d'eau en `chart*`, brume `#f3f4f9` en `muted`. Polices Google Fonts : Josefin Sans (titres), DM Sans (corps), Barlow Condensed (surtitres) — substituts des polices du guide, aucune police téléversée. `meta.themeColor` → `#51669c`. |
| Logos | En-tête : logo Écosystème Santé La Réunion (`logo_transparent_recadre.png`), variante **monochrome blanche** en mode sombre (`header.logoDark`), 72 px de haut (`header.logoSize: "xl"`). Logo du label (`cultureSante/logo-CS-fd.png`, blanc : `logo-CS-blanc.png`) sur la tuile Culture & Santé de l'accueil et de `/thematiques`, et sur `/theme/culture-sante`. Règles du guide respectées partout : couleurs jamais modifiées, monochrome sur fond foncé, au moins 100 × 70 px. |
| Pages | Accueil (bannière photo et pied de page conservés), `/thematiques`, les 6 `/theme/*`, `/a-propos`, bandeaux de `/annuaire` `/lieux-sante` `/projets` `/ressources` `/agenda`, pages légales et fiches profil : titres en capitales Josefin avec la vague du guide, surtitres Barlow, cartes arrondies à liseré, boutons en pilule. Tout le style propre au site vit dans `theme.customCSS`, ancré sur les `id` de section (les fiches profil, sans `id`, sur `main:has([id$="-trigger-about"])`). |
| Cartes de liste | `/annuaire`, `/lieux-sante`, `/projets` et `/theme/*` partagent la même carte : hauteur égale par rangée, pied (compteur + étiquettes) sous un séparateur, survol soulevé. Sur `/lieux-sante`, seule l'étiquette `lieux-sante` est masquée. |
| Pages thématiques | Filtre **Type** (« Tous / Acteurs / Projets », `field: "collection"`) rendu en rangée de boutons. `/theme/culture-sante` ne filtre que sur l'étiquette « Culture & Santé ». |
| `/projets` | Filtres dans un panneau à gauche (`gridLayout` : `filters` 1 colonne, liste 3 colonnes ; repli « Affiner la recherche » en mobile), « Thématique » ouvert par défaut. Quatre filtres ajoutés — Publics concernés (`publicCible`), Domaine principal (`domains`), Domaine(s) secondaire(s) (`domainsSecondary`), Type d'action (`typeAction`) — alimentés par 4 listes dynamiques `costum.lists` (`projetPublics`, `projetDomaines`, `projetDomainesSecondaires`, `projetTypesAction`, recettes `{collection: "projects", distinct, where: {"source.key": "EcosystemeSanteReunion"}}`). La liste « Thématique » des filtres de `/projets` et `/annuaire` contient « Culture & Santé » (l'aperçu affichait « Non précisé »). |
| Formulaire projet | `rezo-sante-projet` : formulaire en étapes (`layout.kind: "wizard"`, validation par étape) ; 5 sections ajoutées (Le projet culturel, Les publics, Déroulement et évaluation, Territoire, Équipe artistique), champs de l'appel à projets ; domaines, publics et type d'action en `valueSelect` sur les listes ci-dessus ; Oui/Non en `select`. Noms de champ écrits : `projectAimed`, `projectTakingPlaceRural`, `communicationStrategy`.  |
| Formulaire acteur | `rezo-sante-acteur` en étapes ; 4 sections ajoutées : Représentant légal (`representative*`), Suivi du dossier (`personInCharge` + coordonnées, affichées si « Une autre personne »), Direction artistique (`artisticDirector` + coordonnées, même condition), Demande et réseaux (`recurrence`, `affilieReseau`, `reseaux` affiché si « Oui »). Noms de champ = ceux de l'import. |
| Formulaire lieu de santé | `rezo-sante-lieu` : section « Structure et représentant » (`legalStatus` en liste, `representativeFirstName/Name/Email/Telephone`). |
| Profil organisation, onglet « Dossier » | Cartes « Représentant·e légal·e », « Suivi du dossier », « Responsable artistique » sorties de « À propos » vers un onglet `dossier`, placé après « À propos » avec la carte « Informations » en colonne droite, sous `condition.access: "admin"` (nouvelle option moteur, opt-in) : visible pour l'admin de la fiche ou du site seulement. Les données restent présentes dans la page (fiche sérialisée) : restriction d'affichage, pas de confidentialité. |
| Formulaire projet, montant | `amountApprovedCommitteeJune26` ajouté en dernière étape « Commission » (nombre, stocké en texte comme à l'import via `coerce:numString`), modifiable par quiconque peut éditer le projet (admin de la fiche ou du site). |
| Fiches | Projet : 6 blocs `profile-fields` (libellés de l'appel à projets), carte Informations avec **Porteur du projet** et **Lieu de santé** (`profile-info.linkedEntities`). Acteur : « Fréquence / récurrence », contacts en 3 blocs (Représentant·e légal·e, Suivi du dossier, Responsable artistique). Lieu de santé : bloc Représentant·e légal·e. Bouton **Supprimer** pour les admins d'une organisation ou d'un projet (retour `/annuaire` ou `/projets`). `/projets` ouvre l'aperçu dans un tiroir. |
| Costum (base locale `prod101126`) | `costum.lists` : 4 recettes ci-dessus. `costum.typeObj.projects` : 23 champs de l'appel à projets déclarés (sans quoi le formulaire ne peut pas les écrire). |

Impacts moteur — tous **opt-in**, sans effet sur un site qui ne déclare pas la clé :

| Ajout | Fichiers | Garde |
|---|---|---|
| `searchHeader.dropdownFilters[].display: "buttons"` | `modules/search/sections/SearchHeaderSection.tsx`, `lib/dropdownFilters.ts` (`partitionDropdownFilters`, `buttonFilterChoices`) | `lib/dropdownFiltersButtons.test.ts` ; sans `display`, barre, compteur et pastilles inchangés |
| `header.logoSize: "xl"` (72 px, servi net par l'optimiseur) | `components/layout/header/logoSize.ts`, `HeaderMegaMenu.tsx`, `HeaderTransparentDark.tsx` | entrées ajoutées aux tables `Record<LogoSize>` (typecheck) |
| `profile-info.linkedEntities` | `modules/profil/components/sections/ProfileInfoLinkedEntities.tsx`, `lib/linkedEntities.ts` | `lib/linkedEntities.test.ts` ; absent = aucun rendu |
| `profile-header.showDeleteButton` + `deleteRedirectPath` | `modules/profil/actions/…` | `tests/preflight/profile-delete-button.test.ts` (inventaire des sites qui l'activent) |
| `profiles.*.tabs[].condition.access: "admin"` | `modules/profil/lib/tabVisibility.ts` (`isProfileOrSiteAdmin`), `templates/ProfileTemplateDynamic.tsx` | `lib/tabVisibility.test.ts` ; absent = onglet inchangé ; masqué au SSR |

Documentation moteur : [`doc/02-configuration.md`](../doc/02-configuration.md) (`logoSize`),
[`doc/07-module-search.md`](../doc/07-module-search.md) (filtre en boutons),
[`doc/08-module-profil.md`](../doc/08-module-profil.md) (fiches liées, suppression, onglet réservé aux admins).

Données : l'import du 04/12 (31 projets, sans doublon) écrit `projectAimed` et
`projectTakingPlaceRural`, les noms lus par la fiche, le formulaire et le `typeObj`.
Les dates importées portent l'heure de l'import.

Vérifié le 04/12 dans le navigateur, avec un compte super-admin : onglet « Dossier » visible après
« À propos » (trois cartes et « Informations »), absent en visiteur déconnecté ; formulaires ouverts
en édition depuis `/admin` et pré-remplis avec les données importées — projet en 9 étapes (montant
à l'étape « Commission »), acteur en 8 étapes (coordonnées du suivi et de la direction artistique
masquées quand ce n'est pas « Une autre personne »), lieu avec « Structure et représentant ».
Enregistrement réel des trois formulaires (montant du projet, fonction du représentant d'un acteur,
prénom du représentant d'un lieu) : `element/save` accepté, valeur relue en base, puis rétablie ;
seul le champ modifié est envoyé (le lieu renvoie aussi son adresse, remise au format du formulaire).
Reste à revalider : calendrier de `/agenda` rempli
(aucun événement en base locale).

Gates rejoués le 04/12 :

| Gate | Résultat |
|---|---|
| `config:validate` | ✅ 16 pages · 52 sections |
| `audit:config` | ✅ **RAS** |
| `typecheck` | ✅ hors 9 erreurs de `src/modules/aac`, antérieures et sans lien |
| `lint` (fichiers du lot) | ✅ |
| `test:unit` (par dossier) | ✅ 9 813 tests passants — search 1 138, profil 976, components 194, lib 436, modules restants 6 781, hooks/helpers 193, server 95 |
| `test:preflight` | ✅ 945/954, 8 ignorés ; 1 échec antérieur et sans lien (`site-assets` : dossier `public/images/kiltirlab1` non déclaré) |
| `test:integration` | 1 039/1 095 ; les 2 échecs SSR (`<title>`, copyright) attendent le site par défaut alors que le `.env` local active `VITE_SLUG=EcosystemeSanteReunion` |

---

## 10. Checklist d'avancement

| # | Fonctionnalité | État | Détail |
|---|---|---|---|
| 1 | Thème & identité | ✅ | light + dark en parité (40 tokens), 6 thématiques dont 5 en `chart1..5` + 1 en `accent` (budget épuisé, §7) ; depuis le 30/07 : feuille propre `index-rezo-sante-reunion.css` + titres **Fraunces** (lot 3) ; depuis le 27/08 : héros `hero-tinted-overlay` lisibles sur photo claire (`hero-text-shadow`, lot 4) |
| 2 | Chrome (header/footer) | 🟡 | nav regroupée en 4 entrées (Thématiques passe à 6 enfants au lot 4) ; cloche de **notifications active** (`header.utilities.notifications`, jamais consignée avant le 27/08) ; **coordonnées de contact « à compléter »** ; **2 logos partenaires** posés dans `footer.partners` (ARS La Réunion, Promotion Santé La Réunion), servis depuis `public/images/rezoSanteReunion/` |
| 3 | Home | ✅ | 6 sections, `action-tiles` des thématiques à 6 tuiles depuis le lot 4 |
| 4 | Thématiques (hub + 6) | ❌ | rendent, mais **le vocabulaire de classification n'existe pas** : les tags mesurés donnent 1 à 13 fiches, ou 1 348 hors sujet (§5.2). En attente des « sujets pratiqués ». Hub : `hero-carousel` en tête depuis le 30/07 — **essai à confirmer** (§7.1) |
| 5 | Annuaire | 🟡 | rend ; périmètre vide |
| 6 | Projets | 🟡 | 04/12 — 31 projets importés ; filtres en panneau gauche dont 4 sur listes dynamiques, formulaire complété (§9 lot 9). **Production** : `costum.lists` (4 recettes) et `costum.typeObj.projects` (23 champs) à reporter, sans quoi filtres vides et champs non enregistrés |
| 7 | Ressources | 🟡 | rend ; **convention de sous-type à arrêter** (§11) |
| 8 | Agenda | 🟡 | rend ; périmètre vide |
| 9 | À propos | ✅ | 6 sections, alternance des registres |
| 10 | Socle légal | 🟡 | 2 pages ; marqueurs « à compléter » à renseigner |
| 11 | Back-office + import | 🟡 | **9 onglets** (mesuré 03/08 : dashboard, membres, annuaire, projets, agenda, ressources, validation, import-export, référencement) ; le costum résout depuis le 30/07, le périmètre reste à peupler |
| 12 | Création de fiches | 🟡 | **3 `costumForms` livrés le 08/09** (`rezo-sante-acteur` / `-projet` / `-ressource`) : les onglets admin Annuaire, Projets et Ressources ouvrent le formulaire costum au lieu de la modale générique (`create: "inherit"` les résout seul). Champs **Thématiques** (6, synchronisées avec `tags`) et **Bénéficiaires** (10, projets). Reste : appliquer le `typeObj` au backend de DÉPLOIEMENT (§6bis.1), et la création publique (`floatingActionButton`), non demandée à ce stade |
| 13 | Actions d'engagement | ❌ | **hors config** — chiffrage §4.3 |
| 14 | Partenariat inter-orga | ❌ | **hors config** — chiffrage §4.3 |
| 15 | Annuaire des lieux de santé `/lieux-sante` | 🟡 | 30/09 — livré (menu, page, formulaire, fiche, carte), gates verts (§9 lot 7) ; création locale d'un lieu vérifiée par Judi le 30/09 ; **MR 76 en revue**, constats du 07/10 instruits (§9) ; `type: LocalBusiness` confirmé ; lieux exclus de `/annuaire` et de l'admin Annuaire, onglet admin « Lieux de santé » ; CDC PSR reçu et rapproché (§4.4 : Antennes et Agenda des lieux hors config) |

---

## 11. Points d'attention / limitations

- **Lieux de santé (lot 7).** (a) Exclus de `/annuaire` et de l'admin « Annuaire » par `$nin` **exact**
  (mesuré §9 lot 7) : une fiche importée avec une autre graphie (« Lieux-Sante ») serait comptée comme
  acteur ET listée par `/lieux-sante` (dont le `defaultTags` est insensible à la casse) — assumé : le
  formulaire écrit le tag tel quel. Les 6 pages `/theme/*` excluent les lieux (`$nin`) ; la palette de
  commandes, non. (b) La fiche
  `/profil/<slug>` ne montre plus le marqueur : `profile-tags.hideTags` (clé ajoutée à la revue), section
  retitrée « Thématiques et mots-clés ». (c) Tout lieu est créé en `type: LocalBusiness` — un centre
  hospitalier public ou une association y sera classé « Professionnel & entreprise » dans le filtre
  « Type d'acteur » de `/annuaire`. (d) Le périmètre est vide : rien n'a été observé sur des données
  réelles, ni la création (le backend local ne connaît pas le costum, §11 lot 6). (e) **Publication
  immédiate** : un lieu créé par un utilisateur connecté entre dans l'annuaire sans passer par l'onglet
  « Validation » (aucun `preferences.toBeValidated` posé) — comme les 3 autres formulaires du site ; à
  trancher (§13).
- **Le backend LOCAL n'a pas suivi le renommage de slug (lot 6) — et c'est ce qui a fait échouer la recette du 30/09** (§9 lot 7, création sans `source`). L'organisation porteuse y
  porte encore `slug: "rezoSanteReunion"` (base `prod270726`, instantané du 27/07). Tant qu'elle
  n'est pas renommée dans `organizations` ET dans la collection `slugs`, `VITE_SLUG` ne trouve plus
  l'entité au boot et le costum ne résout pas en local. Sans effet sur la prod, où le renommage a eu
  lieu.
- **Le costum est créé (30/07, §6bis) mais son périmètre est VIDE.** `sourceKey[]=EcosystemeSanteReunion`
  renvoie 0 résultat sur les deux backends : aucune fiche ne porte encore
  `source.key`/`source.keys`/`reference.costum` = `EcosystemeSanteReunion`. Le blocage n°1 est désormais le
  **peuplement** (référencement à l'unité §5.6, ou import).
- **Création de fiches : les 3 formulaires existent depuis le 08/09** (§9 lot 5), et les onglets du
  back-office les ouvrent. **Deux restes.** (a) Le `typeObj` doit être appliqué au backend de
  déploiement, sans quoi `thematic`/`beneficiaires` y seront retirés en silence du save (§6bis.1 —
  lire les deux pièges avant d'écrire). (b) La création **publique** n'est pas activée : le bouton
  flottant n'accepte **qu'un seul** `modal`, on ne peut donc pas proposer « créer un acteur » *et*
  « créer un projet » par ce biais — et un `modal: "add-X"` sans document `costumForms.X` rend
  `null` en silence (constat d'audit `ref-morte`). Non demandé à ce stade.
- **Le filtre « Format » de `/ressources` reste non remplissable.** Il porte sur `category`, qui
  n'est ni au contrat d'écriture POI ni déclaré au `typeObj` : aucune fiche créée depuis le site ne
  pourra le renseigner. Le formulaire ressource expose `type` à la place (Lien / Vidéo / Document /
  Outil). Trois issues possibles, à trancher : déclarer `category` au `typeObj`, basculer le filtre
  sur `type`, ou le basculer sur `tags`. **Rien n'a été changé sur la page** — décision client.
- **Convention de sous-type des ressources à arrêter.** Il n'existe aucune collection « ressource » :
  dans le parc, c'est un POI sous-typé (parent62 utilise `type: "recoveryCenter"`). Le formulaire du
  08/09 ne tranche PAS : il laisse l'utilisateur choisir `type` parmi 4 valeurs, sans `presetValue`
  ni `identity`, précisément pour ne pas figer la convention par effet de bord. Le sous-type doit
  être décidé **avant** que les `itemRules` soient figées, puisqu'il est testé dans les prédicats.
- **CTA de la preview `resource` figé.** Les libellés d'action sont câblés sur quatre valeurs
  françaises (`lien`, `video`, `document`, `compte-rendu`). Des catégories nommées autrement
  (« Outil », « Guide », « Protocole ») ne produiront **aucun bouton d'action principal**, et aucune
  clé de config ne corrige cela — seules les icônes sont surchargeables.
- **Visuels : les 6 thématiques ont désormais leur image (lot 4, 27/08).** `/theme/addictions` était
  la seule sans visuel ; c'est réglé, la planche des 6 thématiques est homogène. Il manque encore
  l'image « communauté » (le `community-healthcare` de la maquette) qui porterait la section
  communauté de la home. Les 7 visuels du site sont **générés par IA** (les 6ᵉ et 7ᵉ,
  `hero-culture-sante-reunion.jpg` et `hero-addictions-sante-reunion.jpg`, fournis le 27/08 lot 4) —
  à remplacer par de vraies photos du réseau avant mise en ligne (enjeu de crédibilité pour un
  annuaire d'acteurs).
- **Chart budget épuisé (lot 4).** `chart1..chart5` sont tous pris ; la 6ᵉ thématique réutilise
  `accent`. Si une 7ᵉ thématique arrivait, il faudrait soit ajouter `chart6` au schéma (`site-schema.ts`
  — hors config, changement moteur), soit choisir une autre couleur du thème déjà validée
  (`primary`/`destructive`), soit accepter une teinte dupliquée. Décision à prendre le moment venu,
  pas anticipée ici.
- **Trois tags orphelins** : `Ecran`, `Santé Sexuelle`, `sédentarité` (ce dernier rattaché à
  l'activité physique). Faut-il des pages dédiées ?
- **Socle légal incomplet, volontairement.** Tous les champs d'identité sont marqués « à compléter » —
  aucune raison sociale, SIRET, adresse, hébergeur ni directeur de publication n'a été inventé. Le
  parc a un précédent fâcheux de gabarit légal dupliqué avec un placeholder parti en production.
- Les données de santé relèvent de l'**article 9 du RGPD**. La politique de confidentialité précise
  que l'annuaire ne recueille pas de données de santé individuelles — à faire relire.

---

## 12. Dépendances SDK ↔ cocolight-api-client

SDK installé : **1.0.195** (`package.json` `^1.0.195`, mesuré le 30/09 — 1.0.189 documenté par erreur jusque-là ; 1.0.172 documenté le 03/08, commit `09e145a0`,
est désormais périmé — dérive constatée le 27/08, bump transverse du monorepo sans lien avec ce
projet).

| Demande | État | Preuve / substitut |
|---|---|---|
| Verbes d'engagement typés (`like`, `partenaire`, `soutien`, `intéressé`, `réutilise`) | ❌ absent | `ENTITY_ACTION_CONFIG` fermé ; `vote()` limité à `news`/`comments` |
| Émetteur = organisation | ❌ absent | `BaseEntity.follow()` code en dur `childType: "citoyens"` |
| Lien orga↔orga symétrique | ❌ absent | `_buildLinkFilters` : `linkType ∈ memberOf \| projects \| events` |
| Compteur d'engagement sur une entité | ❌ absent | `voteCount` n'existe que sur `news`/`comments` |
| Import de masse | ✅ présent | `entity.previewImport` (géocodage + warnings) puis `entity.importElements` (chunké) |
| Pose du scope costum côté admin (référencement, validation…) | ✅ réglé en **1.0.172** | `setCostumScope` — [`../src/modules/admin/lib/ensureCostumScope.ts`](../src/modules/admin/lib/ensureCostumScope.ts) ; concerne les 9 onglets du back-office de ce site |

---

## 13. Évolutions à prévoir & questions en attente

| Question | Responsable |
|---|---|
| ~~Créer le costum `EcosystemeSanteReunion`~~ **fait le 30/07 (§6bis)** → reste le **peuplement** : qui référence/importe les premières fiches, et quand ? | PSR / admin Communecter |
| **Essai `hero-carousel`** (30/07, complété à 6 diapositives le 27/08) : confirmer ou non son maintien en tête de `/thematiques`, et arbitrer le portage en home voulu par la maquette Lovable (coût mesuré : ratio 16:9 vs 3:2 → bascule du candidat LCP) | Client + Thomas |
| **Vocabulaire des « sujets pratiqués »** : quelle liste, saisie où, renseignée quand ? Sans elle, les 5 pages thématiques n'ont rien à filtrer | Tibor + PSR (@Pierre, @duvardfrancois, @SebastienPSR) |
| Reprise des **1 088 fiches `#santé`** : qui trie, selon quels critères d'inclusion ? | PSR |
| **Doublon PSR** (`PromotionSanteLaReunion` / `promotionSanteLaReunion`) : lequel fait foi ? | PSR |
| Plateforme **méta multi-sources** : quels partenariats signés en premier (CPTS, MSS, Thésis, ARS) ? Déclenche le passage de `sourceKey` en tableau | Tibor |
| **Réplication Mayotte (PSM)** : config sœur ou même config multi-slug ? À trancher avant de spécialiser quoi que ce soit | Tibor + PSR |
| Qui émet une action d'engagement : le citoyen ou l'organisation ? | Client (cadrage §4.3) |
| Cinq liens distincts, ou un lien à valeur ? | Client + dev backend |
| Partenariat symétrique (avec acceptation) ou déclaration unilatérale ? | Client |
| Sous-type POI retenu pour les « ressources » | Client + intégrateur |
| Pages dédiées pour `Ecran` et `Santé Sexuelle` ? | Client |
| Visuels du site (photos réelles du réseau) | Client |
| Champs d'identité du socle légal | Client |
| Formulaires costum annoncés : quelles collections (acteur ? projet ? ressource ?), et quels champs — au-delà des « sujets pratiqués » ? | Tibor + PSR |
| Un seul bouton flottant est possible : quel formulaire y met-on, et comment atteint-on les autres ? | Client + intégrateur |
| **Chart budget épuisé** (`chart1..5` tous pris, 6ᵉ thématique en `accent`) : si une 7ᵉ arrive, ajouter `chart6` au schéma moteur ou réutiliser une teinte du thème ? | Tibor + dev moteur |
| **Lieux de santé** : facette « Commune » sur `/lieux-sante` (comme `/annuaire`), onglet admin dédié, alerte « lieu déjà existant » (`duplicateCheck`, livré sur tiers-lieux le 29/09) ? | Client |
| **CDC — « Les Antennes » d'un lieu** (§4.4) : adresses secondaires, structures rattachées, autre chose ? Rien ne le rend aujourd'hui | PSR + dev moteur |
| **CDC — « Agenda » de l'annuaire des lieux** (§4.4) : agenda des événements des lieux ? Un événement ne porte pas le tag de son organisateur — taguer les événements, ou filtrer par organisateurs ? | PSR + intégrateur |
| **CDC — onglet « Membres » à renommer « Communauté »** (acteurs et lieux) : un libellé de config, à poser dès que PSR confirme | PSR |
| **Lieux de santé** : les exclure aussi de la palette ⌘K (les pages `/theme/*` les excluent depuis la revue) ? | Client |
| **Modération a priori** des lieux — et des acteurs — créés depuis le site : poser `mutation.inject.extraFieldsUnlessCostumAdmin: {preferences: {toBeValidated: true}}` (l'onglet « Validation » existe déjà) ou assumer la publication immédiate ? | PSR |
