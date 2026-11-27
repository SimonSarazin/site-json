[← Index des projets](README.md) · [← Doc technique](../doc/README.md)

# Projet Open Atlas — site de la communauté et des projets

> **Document de travail du projet de configuration.** Il porte le contexte, le modèle de données
> réel, les choix et l'avancement du site **`openAtlas`**. **À tenir à jour à chaque lot livré**,
> selon le formalisme du skill [`doc-projet`](../.claude/skills/doc-projet/SKILL.md).
>
> Voir aussi : [Module AAC](../doc/34-module-aac.md) · [Module Search](../doc/07-module-search.md) ·
> [Module Profil](../doc/08-module-profil.md) · [Module Compact](../doc/42-module-compact.md) · dossier voisin [Fédération des CAE](federation-des-cae.md)
> (même gabarit, AAC en service). Mémoire : `[[project-open-atlas]]`.

Dernière mise à jour : **2026-11-05** (fiche des projets : un bloc « Indicateurs d'impact » réel dans
l'aside de « La fiche », §10 — commité sur `aac-dev` le 06/11, non poussé). Précédent : **2026-10-23** (suites de la revue de la MR `aac-dev`, commitées et poussées : statut
« terminée » lu sans tenir compte de la casse, date des actions dans la langue active, §10. Le
formulaire de contact n'a toujours **pas de destinataire** tant que `costum.contactMail` n'est pas
renseigné, cf. §13).
Dernière mise à jour : **2026-11-24** (page `/compact` — tableau de bord de pilotage des membres,
section `compactDashboard` — en revue dans la MR `compact-dev` → `main` : elle dépend de backends
legacy hors dépôt, **à vérifier en PROD avant de déployer**, §9, §12. Le formulaire de contact n'a
toujours **pas de destinataire** tant que `costum.contactMail` n'est pas renseigné, cf. §13).

---

## 1. Contexte du projet

**Open Atlas** développe des outils sociaux et territoriaux libres (Communecter, Oceco, CoForm,
Cocolight…). Le site doit présenter la **communauté** d'Open Atlas, ses **projets** portés par un
**Appel à Communs (AAC)**, puis des pages statiques pour **décrire et faire découvrir chacun des
outils**, dont le contenu reste à produire (éventuellement généré par IA).

Demande de départ : un site-json « sur un template rezo », avec dans un premier temps la
communauté, les projets par AAC, et plus tard les pages d'outils.

### Identité

| | |
|---|---|
| Slug (`sites.json`) | `openAtlas` |
| Config | [`../config.prod.open-atlas.json`](../config.prod.open-atlas.json) |
| Feuille CSS | [`index-open-atlas`](../src/index-open-atlas.css) — **propre au site** depuis le 09/10 (base reprise d'`index-rezo-la-mer`, sans sa couche océan) ; couleurs dans `config.theme`, jetons `--oa-*` et blocs `oa-*` des sections `html` dans la feuille |
| Images | `public/images/openAtlas/` — 8 fichiers dérivés du logo fourni (§8) |
| Entité Cocolight | `organizations` / `555eba56c655675cdd65bf19` — « Open Atlas » (`type: LocalBusiness`), **identique en DEV et en PROD** |
| Costum backend | embarqué sur l'entité : `costum.slug: "OpenAtlas"` (O majuscule), hôte `www.open-atlas.org`, **aucun SSO**. `COSTUM_RESOLVED("openAtlas")` → `sourceKey: ["openAtlas"]`, `typeObj` : projects, events, proposals, crowdfunding, donation, organization |
| Formulaire des projets | `618b7b4abc572b35b4505da3` — « OCECO : GOUVERNANCE & PROJET » (`type: aap`, **sans `aapType`**), config OCECO partagé `618b7afe0ee16538e8282a21` ; fourni par Francki le 01/10 (§6) |
| Backends | DEV `http://communecter74-dev` · PROD `https://www.communecter.org` |
| Langues | `fr` (défaut) + `en` |
| Header / Footer | `transparent-scroll` (logo complet) / `sidebar-columns` (gabarit Rézo la mer) |
| Mode par défaut | **sombre** depuis le lot 5 (clair au lot 1) — bascule clair/sombre conservée |
| SDK | `@communecter/cocolight-api-client` **1.0.210** (lu dans `node_modules` le 23/11 ; ≥ 1.0.210 exigé par `/compact`) |
| Branche | `openatlas` (créée depuis `fdev` le 01/10) — `465ed7e8` module AAC (`choose` optionnel), `371cdd73` le site, `8d60acf1` lot 4 (commit de Francki), lot 5 en deux commits, lot 6 `1268781a` : tout est fusionné dans `main`. Depuis le 16/10, le site évolue aussi sur `aac-dev` : `03d8d203` interface AAC `editorial` (dans `main`), suites du 20-21/10 non commitées. Page `/compact` sur **`compact-dev`** (`9a025486`, 22/10), `main` fusionné dedans (`673797c1`), MR vers `main` en revue |

### Historique des chantiers

| Date | Intervenant | Chantier |
|---|---|---|
| 30/09 | Francki + Claude | Sondage backend (entité, costum, formulaires, périmètres), création de la config, lot 1 (accueil, communauté, pages légales), création de ce dossier |
| 01/10 | Francki + Claude | Lot 2 : bloc `aac` sur le formulaire OCECO, page `/projets`, bande et aperçu sur l'accueil ; sondage de la visibilité publique (§6, §13) |
| 01/10 | Francki + Claude | Lot 3 (moteur) : `choose` n'est plus deviné par le module AAC — un AAP n'en a pas ; retiré de cette config. Revue `revue-fonctionnalite` : 1 majeur (étape d'évaluation rouverte à l'auteur) et 7 mineurs, tous corrigés (§10) |
| 02/10 | Francki + Claude | Lot 4 : accueil recomposé d'après une maquette HTML reçue d'un ami de Francki (structure et textes repris, palette rouge du logo conservée, police Sora) ; pages `/accompagnement` et `/contact` ; nav et footer refaits (§10) |
| 02/10 | Claude | Trois directions d'accueil proposées sur un canvas de design (A fidèle, B nuit, C éditorial) |
| 05/10 | Francki | Commit du lot 4 (`8d60acf1`) ; direction **B — Nuit** retenue et retouchée par Simon (export HTML) |
| 14/10 | Francki + Claude | Suites de la revue MR 94 : étape masquée seulement si TROUVÉE (`evalStepKeyFound`), `.text-primary` sombre cède au survol, comptes de tuiles allégés et partagés, `AnimatedNumber` sans retour à 0, namespace i18n `components/sections`, gardes `choose` (Zod + `config:probe`), état SSR aux parents factorisés (`/communaute` 3,5 → 1,86 Mo) |
| 15/10 | Francki + Claude | Suites de la revue MR 97 : l'étape de dépôt n'est jamais prise pour l'étape d'évaluation, compte des tuiles au cache des listes et invalidé avec elles, `group-hover:text-primary` sombre cède à un `hover:text-*` propre, état SSR sérialisé en un seul passage (72 ms au lieu de 170 sur `/communaute`) + test E2E de restitution, `config:probe` sans faux échec sur un site AAC sans périmètre |
| 09/10 | Francki + Claude | Lot 6 : page `/outils` d'après une maquette reçue en capture (pas de HTML source) — sections `html` + feuille `oa-*`, accents cyan et vert ajoutés ; nav « Nos outils » (§10) |
| 06/10 | Francki + Claude | Lot 5 : intégration de la maquette B — thème sombre par défaut, accueil en sections `html` stylées par `customCSS`, tuiles de chiffres vivantes (moteur : `stats` `design: "tiles"`, source `aacCommuns`) (§10) |
| 16/10 | Anatole | Interface AAC `editorial` pour l'annuaire et la fiche (`03d8d203`) : `aac.directory.defaultCardVariant` / `defaultShellVariant` et `aac.detail.pageVariant` à `editorial`, `demoBlocks` non posé |
| 16/10 | Aboire | Entrée de déploiement dans `sites.json` sur `main` (`a84735a3`) : Coolify `site-json-open-atlas`, domaine `open-atlas.00.re` — pas encore dans `aac-dev` |
| 20/10 | Anatole + Claude | Fiche des projets sans actions : `cagnotteModuleConfig.defaultType: "aac"` ; enveloppe lue sur le formulaire du projet et sa seule réponse ; verrou du double clic « Activer financement » ; correctifs backend des doublons (§10) |
| 21/10 | Claude | Revue avant commit : le champ coform des dépenses lit aussi le formulaire rendu, l'enveloppe attend l'id de la réponse, commentaires condensés — non commités |
| 22/10 | Claude | Suites du 20-21/10 commitées et poussées sur `aac-dev` ; fusion à blanc avec `main` sans conflit, portes vertes sur le résultat |
| 23/10 | Claude | Suites de la revue de la MR `aac-dev` : « terminée » lu sans tenir compte de la casse du statut (compteurs, filtre, « Clôturer ») ; date des actions dans la langue active ; dépendance backend notée en doc/34 §9 — commitées et poussées (§10) |
| 05/11 | Anatole + Claude | Fiche (interface `editorial`) : « Indicateurs d'impact » calculés — personnes impliquées, bénévoles, structures utilisatrices ; le bloc apparaît sans `demoBlocks` — commité sur `aac-dev` le 06/11 (§10) |
| 07/10 → 22/10 | Philippe (Radamanirina) | Module `compact` (portage du bloc CMS costum `compactDashboard` du legacy) et page `/compact` du site (`9a025486`, 22/10) ; endpoints `/costum/compact/*` et `/co2/action/*` côté legacy, méthodes du SDK |
| 22/10 → 12/11 | Anatole | Modales d'action et de jalon (`actionEditor`), « Nouvelle action » pré-remplie, « Terminé » par `/costum/compact/done` et garde de clôture, vue « Avancement », dépôt d'une sous-tâche par `declare` |
| 19/11 → 20/11 | Philippe + Claude | Assignation d'une action sur une plage du calendrier, curseur main sur ce qui s'ouvre, personnes à assigner dans l'ajout en lot, mise en conformité du module (clés de requête, champs `@/components/ui`, mutations, fenêtres en lazy, hydratation, gardes de type) — `14cbf179` |
| 23/11 | Claude | Suites de la revue de la MR `compact-dev` : SDK 1.0.210 installé en local (typecheck à 0), doc du module [`doc/42-module-compact.md`](../doc/42-module-compact.md) et son entrée dans `doc/README.md`, ce dossier (§10) |

---

## 2. Objectifs de la configuration

1. Présenter Open Atlas et sa mission (accueil).
2. Offrir l'**annuaire de la communauté** : les personnes et les organisations membres.
3. **Projets** : annuaire, fiche d'un projet (paliers, financement, cofinanceurs, galerie) via le
   module AAC. Branché et public : 144 projets titrés (PROD, 01/10).
4. **Pages d'outils** : une page par outil (description, découverte) — **lot ultérieur**, contenu à
   produire.
5. **Tableau de bord de pilotage** (`/compact`) pour les membres connectés : communauté, projets,
   jalons, heures, fil, actions, pastilles personnelles et calendrier de l'équipe — portage du
   `compactDashboard` du costum legacy.

---

## 3. Architecture générale

```
config.prod.open-atlas.json
   ├── bloc `aac`          → module AAC (doc/34) — formId 618b7b4a… (OCECO)
   ├── page /              → hero-parallax · cta-card-grid · content · categories-grid · aac-highlight
   │                          · aac-directory (aperçu) · content · action-tiles · cta
   ├── page /projets       → aac-directory (complet, sans bouton de dépôt)
   ├── page /communaute    → searchHeader · tabs
   │                             ├── Membres       searchProStatic (citoyens)
   │                             └── Organisations searchProStatic (NGO, LocalBusiness, Group, …)
   │                          périmètre = links.memberOf.<openAtlas>, hors invitations — PAS sourceKey
   ├── page /accompagnement → content · features-glass · content · cta
   ├── page /contact       → content · contactForm (CONTACT_SEND → costum.contactMail)
   ├── pages /mentions-legales · /confidentialite → html (socle légal, à compléter)
   ├── page /compact       → compactDashboard (membres connectés ; nav « Compact » en auth: required)
   │                          données /costum/compact/* + /co2/action/* (backends legacy, doc/42)
   ├── /aac · /aac/commun/:answerId → module AAC (annuaire nu, fiche d'un projet)
   ├── /profil/:slug       → module profil (fiche « À propos » = /profil/openAtlas)
   └── /login · /register  → module auth
```

Deux chaînes de données indépendantes :

- **communauté** : les **liens** de l'entité (`notSourceKey: true` + `defaultFilters`), parce que le
  périmètre `sourceKey` est quasi vide (§6) ;
- **projets** : l'endpoint `directoryproposal` du formulaire OCECO. Formulaire **AAP**, sans étape de
  sélection : la config ne déclare pas `choose`, donc **aucune restriction** de visibilité — toute
  réponse titrée est publique, sans badge « En attente » ni bouton « Ajouter à l'annuaire ».

---

## 4. Ce que la config met en œuvre

| Page | Sections | Détail |
|---|---|---|
| `/outils` | 10 | Maquette « Nos outils » (lot 6), toutes en `html` : `#nos-outils` héro (retour, surtitre, « Nos outils. », accroche tricolore, ancre → `#familles`, symbole atténué, 3 atouts) · `#familles` (titre, 4 ancres de familles) · `#creer` / `#recolter` / `#decider` / `#cooperer` (01-04 : COstum, COcity, COevent · COForm, Observatoire · Appel à projets, OCECO, Smarterre · Communecter, Cocolight, COTOOLS — icône, accroche, texte, 3 points, volet repliable « En savoir plus sur … ») · `#relie` (données reliées, carte Communecter → communecter.org) · `#methode-coeur` (5 étapes) · `#usages` (4 terrains) · `#accompagner` (→ `/accompagnement`) |
| `/` | 9 | Maquette « B — Nuit » (lot 5). `html` `#accueil` héro scindé : surtitre, titre à moitié rouge, boutons « Découvrir Communecter » (→ `#outils`) et « Nous écrire » (→ `/contact`), grand symbole du logo · `html` `#outils` « Un logiciel, une instance centrale » (2 cartes, 6 étiquettes, → dépôt Git et communecter.org) · `html` `#reseau` « Les projets et la communauté » (→ `/projets`, `/communaute`) · `stats` `#chiffres` en `design: "tiles"` : projets publiés (`aacCommuns`, tuile rouge), membres et organisations (`searchCount` sur le périmètre de la communauté) — **comptés en direct** · `aac-directory` `preview` 3 projets · `html` `#approche` 4 principes numérotés · `html` `#reseaux` schéma « Communecter.org au cœur » (SVG + 4 liens) · `html` `#accompagnement` (encart prestataires, 5 étapes) · `html` `#rejoindre` (3 boutons → `/contact`, `/communaute`) |
| `/projets` | 1 | `aac-directory` `full` — recherche, tags, tri ; **pas** de filtres usage/maturité (champs absents du formulaire), **pas** de bouton de dépôt (formulaire fermé) |
| `/accompagnement` | 4 | `content` (présentation) · `features-glass` « Ce que nous proposons » (5 services) · `content` « Un réseau, pas un guichet » (OPTEOS, CoRD en tags) · `cta` → `/contact` |
| `/contact` | 2 | `content` (intro) · `contactForm` : nom, e-mail, sujet (Adhérer · Discuter d'un projet · Contribuer au logiciel · Autre), message, consentement — **envoi sans destinataire configuré**, cf. §13 |
| `/communaute` | 2 (+2 listes imbriquées) | `searchHeader` · `tabs` Membres / Organisations, cartes `profile`, aperçu en tiroir, recherche par liste |
| `/mentions-legales` | 1 | `html` — LCEN, faits établis seulement, le reste en `[à compléter]` |
| `/confidentialite` | 1 | `html` — RGPD, même règle, ancre `#cookies` |
| `/compact` | 1 | `compactDashboard` `#compact` (page `fullwidth`, `hideFooter`) : `defaultActionFilter: "all"`, `actionEditor` activé avec jalons, **tous les champs** (`milestone`, `dates`, `status`, `importance`, `contributors`, `max`, `timeSpent`, `subtasks`, `candidatures`, `captures`, `comments`) et `closingGuard`. Réservé aux membres de l'entité : un visiteur voit une invitation à se connecter. Détail : [doc/42](../doc/42-module-compact.md) |

Bloc `aac` :

| Clé | Valeur | Pourquoi |
|---|---|---|
| `formId` | `618b7b4abc572b35b4505da3` | formulaire fourni par Francki |
| `directory.fields` | `title` `answers.aapStep1.titre` · `description` `…description` · `tags` `…tags` · `depense` `…depense` — **pas de `choose`** | clés OCECO standards — les mêmes que `parsePropositionData` lit côté serveur ; explicites pour ne pas dépendre de l'heuristique (`form.mapping` est absent sur ce formulaire). `choose` omis : un AAP n'a pas d'étape de sélection (son `aapStep2` ne porte qu'un `decide`) |
| `detail.gallery` | `aapStep1.image` | sous-clé des images d'un projet |

Blocs racine : `version`, `meta`, `theme`, `header`, `footer`, `profiles` (`default` + `projects`),
`aac`, `pages`, `cagnotteModuleConfig` (`defaultType: "aac"` seul, depuis le 20/10). **Absents** :
`auth`, `admin`, `commandPalette`, `costumForms`, `blog`.

Header : logo complet (`logo.png` en clair, `logo-dark.png` en sombre, `logoClass` en hauteur
seule), nav Nos outils (`/outils`, depuis le lot 6 — remplace l'entrée externe Communecter.org) ·
Projets · Communauté · Accompagnement · Compact (`/compact`, **connecté seulement** :
`visibility.auth: "required"`), bouton
« Nous écrire » → `/contact` ; utilitaires `themeSwitch`, `langSwitch`, `auth`, `notifications`.
`piggyBank`/`pledge` **coupés**.

Footer (`sidebar-columns`) :

| Colonne | Liens |
|---|---|
| Outils | Nos outils (`/outils`) · Communecter (logiciel) → dépôt Git · Communecter.org (instance) |
| Association | Accompagnement · Projets · Communauté · Nous contacter (`/contact`) |
| Références | tiers-lieux.org · parent62.00.re · lescommuns.tiers-lieux.org · equipements-sportifs-974.00.re |
| Développeurs | Dépôt Git · Documentation API · Code du client · Docker du serveur · Soutien NLnet |
| *bas de page* | `legalLinks` : Mentions légales · Confidentialité — `bottomLinks` : Se connecter / Créer un compte **(anonyme)** · Mon profil **(connecté)** |

---

## 5. Cahier des charges (intégré)

Pas de CDC formel : la demande tient en trois points (communauté, projets par AAC, pages d'outils).
Arbitrages avec Francki :

| Date | Question | Décision |
|---|---|---|
| 30/09 | Thème | **Clair par défaut**, mode sombre disponible |
| 30/09 | Langues | **FR + EN** |
| 30/09 | Pages d'outils | **Pas dans le lot 1** — à faire quand le contenu existe |
| 30/09 | Projets sans formulaire AAC | Pas de page Projets avant d'avoir un formulaire |
| 01/10 | Formulaire des projets | **Le formulaire OCECO `618b7b4a…`** (« basé sur aap, un peu le même que l'AAC ») plutôt qu'un AAC neuf |
| 01/10 | Sélection des projets | « Un AAP n'a pas cette partie de `choose` » : `choose` **optionnel**, et sans valeur, ni statut « en attente » ni restriction ⇒ les projets titrés sont publics |
| 02/10 | Maquette d'accueil (reçue d'un ami) | **Palette rouge du logo conservée** (pas le teal/jaune de la maquette) ; structure, textes et police Sora repris |
| 02/10 | Cible de « Nous écrire », « Adhérer », « Discuter d'un projet » | **`contactForm`** (page `/contact`, un champ « Sujet ») |
| 02/10 | « Ils nous font confiance » | **Pas encore de logos** ⇒ section non posée (`logoCloud` exige des logos ; afficher des institutions demande aussi leur accord) |

---

## 6. Modèle de données réel

Sondé en lecture seule, sans authentification, sur les deux backends (30/09 et 01/10).

### Périmètre costum (`sourceKey: ["openAtlas"]`)

Les éléments créés sous le costum portent `source: {key: "openAtlas", keys: ["openAtlas"],
insertOrign: "costum"}`. La clé est le slug de l'entité, **pas** `costum.slug` (`"OpenAtlas"` →
0 résultat partout). Aucun élément ne porte `reference.costum: "openAtlas"`.

| Type | DEV | PROD |
|---|---|---|
| Organisations | **0** | **0** |
| Citoyens | 14 | 26 |
| Projets | 1 (`as2`) | 1 |
| Événements / POI | 1 / 1 | 1 / 1 |

⇒ inutilisable pour un annuaire. La communauté se lit par les **liens** de l'entité.

### Liens de l'entité (périmètre de la communauté)

| Périmètre | DEV | PROD |
|---|---|---|
| `links.memberOf.555eba…` — citoyens | 97 | 96 |
| … hors invitations en attente (**liste Membres**) | **92** | **91** |
| … organisations (**liste Organisations**) | **18** | **18** |
| Projets `parent.555eba…` | 220 | 222 |
| Projets `links.contributors.555eba…` | 230 | 232 |

Filtre des invitations **prouvé par A/B** (`config:probe`, 30/09) : `links.memberOf.<id>.isInviting:
{$exists:false}` retire 5 invitations (97 → 92 en DEV, 96 → 91 en PROD). `toBeValidated` est honoré
(contrôle `zzzBogus` → 0) mais ne concerne personne aujourd'hui ; il est gardé pour l'avenir.

### Formulaire des projets — `618b7b4abc572b35b4505da3`

« OCECO : GOUVERNANCE & PROJET », `type: aap` **sans `aapType`**, parent Open Atlas, étapes
`aapStep1`→`aapStep4`, config OCECO partagé `618b7afe…` (rattaché à une autre organisation).

| Mesure (`directoryproposal`, anonyme) | DEV | PROD |
|---|---|---|
| Réponses | 343 | 345 |
| … avec un titre (ce que l'annuaire garde) | 142 | **144** |
| … sélectionnées par Open Atlas (sans objet depuis le lot 3 : pas de `choose`) | 0 | 0 |
| Contrôle (`zzzBogus`) | 0 | 0 |

Réglages du formulaire (PROD, 01/10) :

| Réglage | Valeur | Effet sur le site |
|---|---|---|
| `access.formStatus` / `access.canAnswer` | `closed` / `false` (`reason: form_closed`) | dépôt refusé au save ⇒ bouton de dépôt **masqué** |
| `params.onlymemberaccess` | `true` | **ignoré** par le module, qui lit `onlymemberaccess` à la **racine** du form (§13) |
| `params.adminabsoluteaccess` | `true` | — |
| `coremu` (racine) | absent | sans effet : la fiche montre le financement dès qu'une étape de financement existe (`hasFundingStep`) |
| `mapping` | absent | d'où les `directory.fields` explicites |

Contenu : clés `aapStep1` = `titre`, `description`, `tags`, `depense` (avec `financer[]` et `payment`),
`image`, parfois `urgency`. Ce sont des projets **internes et clients** d'Open Atlas (Corner Dev,
costum parent62, Equipements Sportifs 974 Costum, MSS Tampon, COForm, ocecoMobi…), avec **budgets et
versements nominatifs** (ex. un palier de 3 000 € financé par un client), des **doublons** (« MSS
Tampon », « Corner Dev » ×2) et beaucoup de fiches sans description ni image.

---

## 7. Fichiers concernés

| Domaine | Fichiers |
|---|---|
| Config | [`../config.prod.open-atlas.json`](../config.prod.open-atlas.json) |
| Déclaration du site | [`../sites.json`](../sites.json) — entrée `openAtlas` (sans `coolifyApp`/`domain` sur `aac-dev` ; posés sur `main` le 16/10, `a84735a3`) |
| Assets | `../public/images/openAtlas/` : `logo.png`, `logo-dark.png`, `logo-symbol.png`, `logo-symbol-dark.png`, `logo-symbol-neutral.png`, `favicon.png`, `logo-symbol-lg.png` + `logo-symbol-dark-lg.png` (lot 5 : symbole du héro, 380 px recadrés du logo complet à sa résolution native) |
| CSS | [`../src/index-open-atlas.css`](../src/index-open-atlas.css) — jetons `--oa-*`, encre `.text-primary` en sombre, blocs `oa-*` de l'accueil et de `/outils`, icônes en masque. Avant le 09/10 : `index-rezo-la-mer` partagée + `theme.customCSS` |
| Code moteur (lot 5) | [`../src/components/sections/StatsSection.tsx`](../src/components/sections/StatsSection.tsx) (design `tiles`, chiffres comptés) · [`../src/components/sections/statSourceState.ts`](../src/components/sections/statSourceState.ts) (état d'une source compté : `value`, `unavailable`) · `../src/types/site-schema.ts` · tests `StatsSection.test.tsx`, `statSourceState.test.ts` · registre `../scripts/lib/prop-descriptions.ts` · story `../.design-sync/previews/StatsSection.tsx` · `../doc/34-module-aac.md` |
| Code moteur (20-21/10, fiche des projets) | `../src/modules/cagnotte/hooks/useFundingEnvelope.ts` (option `form`) · `../src/modules/cagnotte/constants/queryKeys.ts` · `../src/modules/aac/hooks/useCommunFundingContext.ts` (`formId`) · lecteurs de la fiche (`useCommunDetailController`, `useCommunObjectivesController`, `useCommunDeletionPlan`, `CommunFinancingCard` → `CagnotteDialog` `envelopeForm`) · `../src/modules/coform/components/MilestoneListField.tsx` · `../src/modules/search/components/card/CardFunding.tsx` · tests `useFundingEnvelope.test.tsx`, `useCommunFundingContext.test.tsx`, `CardFunding.test.tsx` |
| Code moteur (`/compact`) | [`../src/modules/compact/`](../src/modules/compact/) — section `sections/CompactDashboardSection.tsx`, données `hooks/`, clés `constants/queryKeys.ts`, lecture des réponses `lib/apiResponse.ts` ; modales d'action et de jalon de `../src/modules/cagnotte/components/editors` · doc [`../doc/42-module-compact.md`](../doc/42-module-compact.md) |
| Tests | `../tests/preflight/__effective__/open-atlas.json` (instantané du préflight — ne projette pas le bloc `aac`) · `../src/modules/compact/**/*.test.ts(x)` |

---

## 8. Choix techniques et justifications

| Choix | Pourquoi |
|---|---|
| Config écrite à la main, pas `config:init` | `config:init` ne part que d'un archétype du manifest ; ni Rézo la mer ni la Fédération des CAE n'en sont. Chrome repris de Rézo la mer, bouts AAC/annuaire de la Fédération |
| Header `transparent-scroll` + footer `sidebar-columns` | Le « template rezo » demandé. Lot 5 : le header porte le **logo complet** (comme la maquette) via `logoClass` (hauteur seule, largeur libre) ; le footer garde le symbole + titre (son logo est un carré de 32 px) |
| Sombre par défaut (lot 5) | La maquette retenue est la direction « Nuit » : le logo blanc et rouge est dessiné pour un fond sombre. Palette `dark` = valeurs exactes de la maquette (fond `#0F121A`, bandes `#161B24`, cartes `#1B212C`, texte `#EEF0F4` / `#A3A9B5`, boutons `#CC2443`) ; la palette claire du lot 1 reste pour la bascule |
| `.text-primary` repeint en sombre (`customCSS`) | Le rouge des boutons `#CC2443` tient 5,4:1 sous du blanc mais seulement **3,5:1 en texte** sur la nuit. Les aplats gardent `primary` ; tout texte `text-primary` passe au rouge clair de la maquette `#F75B6B` (5,9:1) |
| Accueil en sections `html` + `customCSS` | Aucune section du catalogue ne rend le héro scindé, les colonnes numérotées, le schéma réseau ou l'accompagnement en deux colonnes de la maquette. Le HTML ne porte que des classes `oa-*` ; la feuille n'utilise **que des tokens** (`var(--primary)`…), d'où un mode clair correct sans rien de plus. Précédent : julie-pot-vin (21 sections `html`) |
| Chiffres en tuiles **comptés**, pas écrits (moteur) | Une rangée « Le réseau en direct » avec des nombres écrits serait fausse en quelques semaines. `stats` gagne `design: "tiles"` et `items[].source` (même contrat que `cta-card-grid`) ; nouvelle source `aacCommuns` = le décompte du médaillon d'`aac-highlight`. Squelette en SSR, tiret si le compte échoue |
| `#outils` en lien d'ancre natif (lot 5) | Dans une section `html`, le lien est un `<a>` natif : le navigateur défile (mesuré : `#outils` arrive à 88 px du haut, `scroll-margin-top` sous le header collant). Le défaut relevé au lot 4 ne touche que les liens `<Link>` du routeur |
| `/outils` en sections `html` (lot 6) | Même raison que l'accueil : aucune section du catalogue ne rend ces cartes à liseré par famille, la frise COEUR ou la grille d'usages. Une section par bloc, pour que chaque famille soit une ancre (`#creer`…) |
| Accents cyan et vert (lot 6) | Couleurs de la maquette (`#3BC7E5`, `#A2CC56`) en sombre ; en clair, assombries à `#0A6F86` / `#47720E` pour tenir 5:1 sur blanc. Tokens `--oa-cyan` / `--oa-lime` ; le rouge reste `--oa-ink` (le `#FF6A7E` de la maquette en est à un cheveu) |
| Icônes en masque CSS (lot 6) | La config entière est **embarquée dans chaque page** : en SVG inline, les 19 icônes Lucide répétées (74 coches) coûtaient 35 Ko de plus sur TOUTES les pages. Tracés définis une fois dans la feuille (`.oa-i-<nom>`), `<i class="oa-ico oa-i-check">` dans le HTML : config 148 → 126 Ko |
| Volets en `<details>` natif (09/10) | S'ouvre sans JavaScript (servi tel quel par le SSR), au clavier et annoncé par les lecteurs d'écran sans ARIA à écrire. Fermées, les cartes d'une rangée gardent la même hauteur (volet calé en bas) ; dès qu'un volet s'ouvre (`:has([open])`), chaque carte reprend sa hauteur au lieu d'étirer ses voisines d'un vide |
| Pas de `page.customCSS` | ⚠️ `page.customCSS` existe dans le schéma mais **aucun code ne l'applique** (seul `theme.customCSS` est injecté, `SiteTheme.tsx`) : une page qui s'y fierait perdrait ses styles en silence |
| Symbole du héro recadré à 380 px | `logo-symbol-dark.png` (256 px) aurait été agrandi à 380 px ; recadré depuis `logo-dark.png` à sa résolution native |
| 6 variantes du logo | Le logo fourni a le mot « Open Atlas » **en blanc** : invisible sur fond clair. `logo-symbol.png` (encre bleu nuit) en clair, `logo-symbol-dark.png` (blanc d'origine) via `header.logoDark`. Le footer n'a **pas** de `logoDark` : `logo-symbol-neutral.png` (encre gris-bleu) reste lisible sur les deux fonds |
| `primary` = `oklch(0.57 0.21 18)` | Rouge du logo (`#E2334E` ≈ `oklch(0.60 0.209 18)`) assombri pour tenir **4,99:1** avec le blanc ; en sombre `oklch(0.66 0.20 18)` avec encre bleu nuit (5,66:1). Toutes les paires porteuses ≥ 4,5:1 |
| Encre `oklch(0.22 0.017 264)` | Bleu nuit du logo, neutre froid de toute la palette |
| Police Sora (lot 4) | Celle de la maquette d'accueil ; remplace Urbanist |
| Feuille propre `index-open-atlas.css` (09/10) | Le site vivait sur la feuille PARTAGÉE de Rézo la mer, repeinte en rouge par 27 Ko de `theme.customCSS` : la config étant sérialisée dans chaque page, ces 27 Ko étaient payés partout, et `:root:root` servait à battre les turquoises de Rézo. La feuille propre ne garde de Rézo que la base générique et les utilitaires réellement employés par des composants (`animate-in`, `fade-in`, `slide-in-from-bottom-4`, `.prose`…), redéfinit seulement `--gradient-section` (bandeau des `searchHeader`), et porte les blocs `oa-*` hors `@layer` pour battre les utilitaires comme avant. Config 126 → 99 Ko, chaque page ≈ −75 Ko de HTML ; rendu identique au pixel sur les 8 pages, clair et sombre |
| Halo des titres de héro coupé en clair par `:root:not(.dark) .text-shadow-glow` (lot 4 — **retiré au lot 5**, plus de `hero-parallax`) | ⚠️ La surcharge de `--text-shadow-glow` posée au lot 1 n'a **jamais agi** : la variable est déclarée en `@theme`, Tailwind fige sa valeur dans la classe au build (mesuré le 02/10 : variable à `none`, halo toujours rendu). Seule une règle sur la classe l'éteint. Gardé en sombre |
| ~~Principes en `categories-grid`~~ (lot 4, remplacé au lot 5) | `features-glass` plafonne à 3 colonnes et `cards` coupe les textes ; le lot 5 les rend en `html` |
| ~~Bouton « Découvrir Communecter » → communecter.org~~ (lot 4) | Un `<Link>` vers `#outils` ne fait pas défiler la page ; au lot 5 le bouton est un `<a>` natif qui défile |
| Liens externes en `cta-card-grid` / `action-tiles` | Ces sections passent par `<Link>` : les URL `https://` partent en navigation classique, **dans le même onglet** |
| Communauté par `links.memberOf` + `notSourceKey` | Le périmètre `sourceKey` compte 0 organisation (§6) |
| Deux onglets plutôt qu'une liste | Recette `page-communaute-onglets` : une carte de personne et une carte d'organisation n'ont pas le même contrat |
| Page `/projets` plutôt que `/aac/communs` | Le vocabulaire du site est « projets » ; la route de module `/aac` reste montée |
| `showDepositButton: false` | Le formulaire est **fermé** : le bouton s'afficherait (le module ne garde que `form.active`) et le dépôt échouerait au save |
| Filtres `usage` et `maturity` coupés | Pas de catalogue d'usages ni de champ de maturité sur ce formulaire |
| ~~`aac-highlight` en ton `muted`~~ (lot 2, retiré de l'accueil au lot 5) | En ton `primary`, la feuille Rézo force `text-foreground` sur `h2`/`p` (§13) ; le chiffre vit désormais dans la tuile `aacCommuns` |
| `choose` réservé à la config (moteur) | Le module devinait `aapStep2.choose` sur tout formulaire : sur un AAP, chaque projet était « en attente » et l'annuaire public, restreint aux sélectionnés, sortait vide. Un AAC le déclare désormais (Fédération des CAE déjà ; `config.dev.acc.json` ajouté) |
| `piggyBank`/`pledge` coupés | Le financement reste visible sur la fiche d'un projet ; on n'ajoute pas d'entrée de cagnotte au header tant que la publication n'est pas décidée |
| `/compact` en `fullwidth` + `hideFooter` | Le tableau de bord est une application d'un écran : à partir de `xl`, la section prend la hauteur de l'écran sous l'en-tête et seuls ses panneaux défilent ; un footer en dessous ferait défiler la page |
| `actionEditor` complet + `closingGuard` sur `/compact` | Les membres pilotent leurs actions depuis le tableau de bord comme dans le legacy : fiche complète, « À tester » et « Terminé » exigeant échéance et temps déclaré (règle de la fiche legacy) |
| Entrée de nav « Compact » en `auth: required` | Les endpoints compact refusent un visiteur ; l'entrée n'apparaît qu'aux connectés |
| `cagnotteModuleConfig.defaultType: "aac"` (20/10) | Sans lui, la cagnotte part en type `standard` et cherche les ressources par **projet**, la fiche par **réponse** : jalons à 0/0 tâche, liste d'actions vide. Réglage de config, pas de type forcé dans le module (doc/34) |

---

## 9. Étapes de mise en place

1. **Local** : `VITE_SLUG=openAtlas npm run dev` (le `.env` peut rester sur un autre site : le slug
   de `sites.json` apporte config et CSS). Pour les projets, préférer le backend **PROD**
   (`VITE_BASE_URL_BACKEND=https://www.communecter.org`) : en DEV, `getformbyid` sur l'`aapConfig`
   répond 500 (§12).
2. **Publication des projets** : plus d'étape manuelle — sans `choose`, tout projet titré du
   formulaire est public. Pour retirer un projet du site, il faut aujourd'hui agir sur la réponse
   elle-même (titre, suppression) : le site n'a pas de filtre de publication propre à un AAP.
3. **Déploiement** : entrée Coolify (`coolifyApp`, `domain`) à ajouter dans `sites.json` ; nom de
   domaine à décider (le costum legacy occupe `www.open-atlas.org`).
4. **Avant de déployer `/compact`** : vérifier que la PROD a les backends de la page — costum MR 420
   (`/costum/compact/*`) et citizenToolKit MR 103 (`/co2/action/*`) du legacy. En local, sur `master`
   des deux modules, tout répond 200 ; sans eux en PROD, chaque membre voit « Réponse invalide »
   (§12, doc/42 §1).

---

## 10. Impacts des modifications

### 30/09 — création (lot 1)

- **Ajouts seuls** : nouvelle config, nouvelle entrée `sites.json`, nouveau dossier d'images. Aucun
  fichier de code ni aucune autre config touchés ; la feuille partagée n'est **pas** modifiée.
- Gates : `config:validate` ✅ · `audit:config` ✅ RAS · `config:render` ✅ 4/4 · `config:probe` ✅ 2/2
  (92 · 18) · `test:preflight` 🟡 2 échecs antérieurs et locaux (`config.dev.json` du `.env`,
  dossier `public/images/franckiOrga`).

### 01/10 — projets (lot 2)

- **Config seule** : bloc `aac`, page `/projets`, 2 sections sur l'accueil, liens nav + footer,
  mention des projets dans les deux pages légales. Aucun code touché.
- **Gates** (01/10) :

| Gate | Résultat |
|---|---|
| `config:validate` | ✅ 5 pages, 10 sections |
| `audit:config` | ✅ RAS |
| `config:render` | ✅ 5/5 pages, 10/10 sections avec contenu SSR |
| `test:preflight` | 🟡 780 ✅ · 1 ❌ **antérieur et local** : dossier `public/images/franckiOrga` non déclaré |
| Rendu navigateur, anonyme, DEV **et** PROD | ✅ rend — mais **« 0 résultat »** et médaillon à 0 : aucun projet sélectionné (§13) |
| Contrôle positif (local) | ✅ en retirant, dans le navigateur de test seulement, la restriction « sélectionnés » de la requête : **144 résultats** sur PROD, cartes et fiche détail (paliers, financement, cofinanceurs) rendues. Ce qu'un admin verra |

### 01/10 — `choose` optionnel (lot 3, moteur)

- **Code** : `src/modules/aac/lib/resolveAacCardFields.ts` (`choose` résolu par la config SEULEMENT —
  ni `form.mapping`, ni scan, ni défaut ; un chemin sans `answers.` est refusé) ;
  `pages/AacCommunDetailPage.tsx` (l'étape masquée au non-admin à l'édition suit l'étape
  d'**évaluation**, plus `choose`) ; JSDoc de `schema.ts`, commentaires de `aacQueryParams.ts`,
  `useAacDirectoryContext.ts`, `queryKeys.ts`, `useAacFacets.ts`. Doc `doc/34` §3.1, skill
  `config-assistant`.
- **Configs** : `config.prod.open-atlas.json` perd `choose` ; `config.dev.acc.json` (AAC tiers-lieux,
  `aapStep2.choose` = `chooseProposal` réel) le **déclare** pour garder son comportement ;
  `config.prod.federationDesCae.json` le déclarait déjà — inchangée.
- **Régression évitée** (revue, majeur) : la première version liait le masquage de l'étape
  d'évaluation à `choose` ; sur le form OCECO, l'auteur non admin aurait vu l'étape « Bilan » et pu
  voter sur sa propre proposition. Corrigé, avec test.
- **Gates** :

| Gate | Résultat |
|---|---|
| `vitest src/modules/aac` | ✅ 54 fichiers, 556 tests (+4 : `choose` jamais deviné, ni par `mapping`, chemin mal formé refusé, étape d'évaluation masquée sur un AAP) |
| `typecheck` | 🟡 3 erreurs **antérieures** dans `cagnotte/hooks/useSaveCagnotteContribution.ts` (SDK 1.0.191 sans `addFinancer`/`payFinancer`) |
| `eslint` (fichiers touchés) | ✅ |
| `test:preflight` | 🟡 780 ✅ · 1 ❌ **antérieur** (`public/images/franckiOrga`) |
| `config:validate` | ✅ open-atlas, federationDesCae, dev.acc |
| Rendu anonyme PROD (revue) | ✅ Open Atlas : `/projets` 144 résultats, 0 « En attente », fiche sans statut ni bouton, médaillon 144 · Fédération des CAE : 7 résultats, filtre `$or` toujours envoyé, fiche « Sélectionné » — **inchangé** · aucune erreur d'hydratation |

### 02/10 — accueil d'après la maquette (lot 4, config seule)

- **Config** : accueil recomposé (9 sections), pages `/accompagnement` et `/contact`, nav, bouton
  « Nous écrire », footer à 4 colonnes + liens légaux et de compte en bas, meta, police Sora, règle CSS
  du halo ; la politique de confidentialité déclare le formulaire de contact (données, finalité).
- **Gates** (02/10, backend PROD — le backend DEV renvoie une erreur sur la résolution du slug ce jour-là) :

| Gate | Résultat |
|---|---|
| `config:validate` | ✅ 7 pages, 20 sections |
| `audit:config` | ✅ RAS (icônes connues, ancres et liens résolus, i18n fr/en complète) |
| `config:render` | ✅ 7/7 pages, 20/20 sections avec contenu SSR |
| `test:preflight` | 🟡 780 ✅ · 1 ❌ **antérieur** (`public/images/franckiOrga`) |
| Rendu navigateur | ✅ clair, sombre, mobile 375 px (aucun débordement horizontal), `/accompagnement`, `/contact` ; aucune erreur console ni d'hydratation ; halo du titre `none` en clair |

### 09/10 — page « Nos outils » (lot 6, config seule)

- **Config** : page `/outils` (10 sections `html`), bloc « Nos outils » ajouté à `theme.customCSS`
  (+ 19 règles d'icônes en masque), nav « Nos outils » en tête, lien « Nos outils » en tête de la
  colonne Outils du pied de page, carte Communecter de l'accueil → « Voir le détail des
  fonctionnalités → » `/outils` (le texte de la maquette Nuit). Traductions anglaises écrites par
  Claude — à relire.
- **Feuille propre** (même jour) : `theme.customCSS` retiré de la config ; `src/index-open-atlas.css`
  créée et déclarée dans `sites.json` (`css`). Vérifié par comparaison au pixel avant/après des 8
  pages en clair et en sombre : identiques (écart max 2/255 dans le dégradé du bandeau de
  `/communaute`).
- **Écarts assumés avec la maquette** : en-tête et pied de page du site gardés (la maquette avait les
  siens : « Accueil · Nos outils · Être accompagné », « 1 + 1 = 3 — L'intelligence collective au
  service du citoyen »).
- **Volets « En savoir plus sur … »** (même jour, 2e capture qui les montre ouverts) : un `<details>`
  natif en pied de chaque carte (classe `oa-tool__more`, chevron en masque `oa-i-chevron-down`),
  fermé par défaut ; textes FR repris de la capture, anglais écrit par Claude — à relire. +10 Ko de
  config (§13).
- **Gates** (09/10, backend PROD) :

| Gate | Résultat |
|---|---|
| `config:validate` | ✅ 8 pages, 30 sections |
| `audit:config` | ✅ RAS (ancres `#familles`, `#creer`… résolues) |
| Feuille propre | ✅ 16 captures avant/après identiques au pixel ; `config:render` 8/8 ; config 99 Ko |
| Volets « En savoir plus » | ✅ 11 volets FR et EN ; ouverture au clavier (Entrée) ; sombre et clair 1440 px, mobile 390 px sans débordement, 0 erreur console ; audit RAS ; `config:render` 8/8 ; config 109 Ko |
| `config:render` | ✅ 8/8 pages, 29/30 sections avec contenu SSR (`aac-directory` de l'accueil : client, comme avant) |
| `test:preflight` | 🟡 779 ✅ · 2 ❌ **hors lot** : `franckiOrga` (antérieur) et snapshot `header-transparent-scroll` — l'exemple a été modifié dans l'arbre de travail en dehors de ce lot |
| Rendu navigateur | ✅ sombre et clair 1440 px, mobile 375 px sans débordement, 0 erreur console ; icônes peintes ; ancre `#decider` à 88 px sous le header |

### 06/10 — accueil « Nuit » (lot 5, config + moteur)

- **Config** : thème sombre par défaut et palette `dark` de la maquette ; header au logo complet, nav
  réordonnée ; footer à 4 colonnes de la maquette (Outils, Association, Références, Développeurs) ;
  accueil réécrit (7 sections `html`, 1 `stats`, 1 `aac-directory` à 3 projets sans titre ni lien
  « voir tout » — les boutons de l'en-tête de bande y mènent) ; `customCSS` : feuille `oa-*`, encre
  `text-primary` en sombre, teintes océan sombres alignées sur la palette ; règles du héro du lot 4
  retirées. Deux images ajoutées (symbole 380 px).
- **Moteur** : section `stats` — `design: "tiles"`, `items[].source` (compte vivant), `items[].highlight`,
  `value` devenu optionnel (refine `value` ou `source`) ; `StatDynamicSource` + `aacCommuns`. Le
  chiffre passe par un composant partagé `StatValue` (`stats` **et** `cta-card-grid`), aiguillé par
  type de source : compte → chiffre écrit → squelette (attente, et toujours en SSR) / tiret (absence,
  tranchée **après hydratation**). Garde AAC partagée avec le médaillon (`useAacCommunsCountState`).
- **Correctifs issus de la revue** (06/10 — 4 majeurs, 6 mineurs, tous traités) :
  1. tuiles de recherche à « 0 » en SSR et pour toujours après un échec — `useSearchAllResults.total`
     valait le 0 d'attente de `totalCount` : il vaut désormais `null` tant que le `count` n'est pas
     arrivé (corrige aussi `cta-card-grid` de SSBE et maison-sport-santé, préexistant) ;
  2. erreur d'hydratation quand le serveur n'a pas résolu l'entité (tiret côté serveur, squelette
     côté client) — le tiret attend l'hydratation ;
  3. `aacCommuns` en `cta-card-grid` : squelette perpétuel — même `StatValue` partout ;
  4. `membersCount` : « 0 » inventé sur échec — `hasCount` exposé par `useInfiniteEntityQuery` ;
  5-10. garde AAC dédoublonnée, hooks montés par source seulement, tiret/squelette nommés pour les
     lecteurs d'écran (clés fr/en), HTML valide, tests une couche plus bas (SSR compris), docs
     (`doc/05`, `doc/34`, registre), diff parasite retiré.
- **Contre-revue** (06/10 — 0 majeur, 4 mineurs) : entité nulle ⇒ tiret (le client résout la sienne
  avant son 1er rendu), un refetch en échec ne masque plus un nombre de membres connu, tuile AAC en
  chunk `lazy` (build prod : 0 chunk AAC préchargé sur SSBE, contre 3), doc `cta-card-grid` alignée.
  Le fichier `useStatDynamicValue.ts`, qui ne contenait plus ce hook, est devenu `statSourceState.ts`
  (revue MR 94, 14/10). Reste : `aac-highlight` tranche encore son médaillon dès le SSR sur un serveur sans
  entité (préexistant, hors périmètre).
- **Gates** (06/10, backend PROD) :

| Gate | Résultat |
|---|---|
| `config:validate` | ✅ 7 pages, 20 sections |
| `audit:config` | ✅ RAS |
| `config:render` | ✅ 7/7 pages, 19/20 sections avec contenu SSR — `aac-directory` de l'accueil rendu côté client (comme au lot 4) |
| `config:probe` | ✅ 4/4 périmètres — tuiles membres 91 · organisations 18 (= onglets de `/communaute`) |
| `vitest` unitaires | ✅ 5232 (nouveaux : `StatValue.test.tsx`, `useAacCommunsCountState.test.ts`, `useStatDynamicValue.test.ts` réécrit, `StatsSection.test.tsx`) · 1 ❌ **antérieur** (`franckiOrga`) |
| `typecheck` | 🟡 3 erreurs **antérieures** (`cagnotte/hooks/useSaveCagnotteContribution.ts`) |
| `eslint` (fichiers touchés) | ✅ |
| `test:preflight` | 🟡 780 ✅ · 1 ❌ **antérieur** (`public/images/franckiOrga`) |
| Rendu navigateur | ✅ sombre et clair 1440 px, mobile 375 px sans débordement ; tuiles 144 · 91 · 18 ; aucune erreur console ; `#outils` défile |
| SSR des tuiles | ✅ 3 squelettes, aucun « 0 » ni tiret — y compris serveur à backend injoignable (navigateur sain : 144 · 91 · 18, aucune erreur d'hydratation) |
| Build prod (copie temporaire, sans `tsc` bloqué par les 3 erreurs antérieures) | ✅ Open Atlas `144 · 91 · 18`, 0 erreur ; SSBE : 4 squelettes en SSR (au lieu de 4 × « 0 »), 0 chunk AAC préchargé |
| Revue `revue-fonctionnalite` (partie moteur) | 4 majeurs + 6 mineurs → corrigés ; contre-revue 0 majeur, 4 mineurs → 3 corrigés, 1 en attente de décision (nommage) |

### 20-21/10 — fiche des projets : type `aac`, formulaire de l'enveloppe, double clic (`aac-dev`, commité le 22/10)

- **Constat (20/10)** : aucune action n'apparaissait sur la fiche d'un projet. Deux causes :
  - pas de `cagnotteModuleConfig` : la cagnotte partait en type `standard` (ressources par projet,
    fiche par réponse) → `cagnotteModuleConfig.defaultType: "aac"`, config seule, comme la Fédération
    des CAE et projets.re ;
  - l'hôte Open Atlas porte trois formulaires AAP et `getFormData` lisait le premier, le plus récent
    (« OCECO » `6375be76…`), pas celui des projets (`618b7b4a…`) → option `form` de
    `useFundingEnvelope` : la fiche, `CagnotteDialog` et `useCommunDeletionPlan` passent le formulaire
    du projet et sa seule réponse (doc/34 §9). Côté backend, une réponse dont un `financer` est stocké
    en objet faisait échouer `getEnvelopeFormData` (§12).
- **Doublons** : « Activer financement » (`generateproposition`) pouvait partir deux fois sur un
  double clic — doublon « Corner Dev », deux réponses à 32 ms d'écart → verrou synchrone dans
  `CardFunding` (+ test) ; côté backend, proposition idempotente et nettoyage
  `/co2/admin/aapduplicates` (§12, §13).
- **Revue avant commit (21/10)** : le champ coform des dépenses (`MilestoneListField`) lit aussi le
  formulaire qu'il rend ; le contrôleur des paliers attend l'id de la réponse avant de lire
  l'enveloppe ; date des actions lue en secondes ; dialogues d'action montés par la page.
- **Gates** (21/10, local) :

| Gate | Résultat |
|---|---|
| `config:validate` | ✅ 8 pages, 30 sections |
| `typecheck` | ✅ |
| `eslint` (fichiers touchés) | ✅ 0 erreur · 1 avertissement antérieur (`useAacFundingResource.ts:98`) |
| `vitest` unitaires + préflights | ✅ 6 469 (558 fichiers) · 1 ❌ **local** (`site-assets` : dossiers vides sous `public/images/`) |
| `npm run build` | ✅ ; `lazy-entry-facades`, `aac-variants`, `i18n-files` ✅ sur ce build |
| Rendu navigateur | non fait — à voir en connecté sur un projet avec jalons et actions |

### 23/10 — suites de la revue de la MR `aac-dev` (commité et poussé)

- **Statut « terminée »** : l'adaptateur de la cagnotte recopiait le statut d'une action tel que le
  backend le renvoie. Une action en « Done » s'affichait cochée, mais n'était ni comptée ni masquée par
  « Masquer les terminées », et elle bloquait « Clôturer » sur son palier. L'adaptateur
  (`normalizeRawAction`) ramène désormais le statut à `todo` | `done`, pour toutes les vues : fiche
  (deux interfaces), carte de financement, formulaire des dépenses.
- **Date des actions** : dans la langue active (`i18n.language`) ; en français, toujours « 15/11/2023 ».
- **Backend** : `params.answerId` est géré depuis citizenToolKit `a897bcae` (avril). La fiche de la
  réponse `6a21b925…` (`financer` stocké en objet) attend `43a52369` (§12) ; d'ici là, elle retombe
  sur `getEnvelopeData`, sans actions (doc/34 §9).
- **Gates** (23/10, local) :

| Gate | Résultat |
|---|---|
| `config:validate` | ✅ 8 pages, 30 sections |
| `typecheck` | ✅ |
| `lint` | ✅ 0 erreur · 23 avertissements antérieurs, aucun dans les fichiers touchés |
| `vitest` unitaires + préflights | ✅ 8 611 (657 fichiers), 1 ignoré · 1 ❌ **local** (`site-assets` : `public/images/proceco/`, dossier vide non suivi) |
| Rendu navigateur | non fait — actions visibles en connecté seulement |

### 05/11 — « Indicateurs d'impact » sur la fiche des projets (commité le 06/11)

- Le chantier vient de projets.re : il est décrit dans [projetsre.md](projetsre.md) §10, et la
  définition est dans doc/34 §3.4. L'interface `editorial` étant commune, open-atlas en profite.
  L'aside de « La fiche », absent jusqu'ici faute de `demoBlocks`, porte maintenant le bloc.
- Mesuré sur 6 projets (serveur de prod local, visiteur anonyme) :
  - « Personnes impliquées » de 3 à 12, et « Bénévoles » de 3 à 11. Les contributeurs du projet OCECO
    y sont comptés ;
  - « Structures utilisatrices » est à 0 partout, donc masqué.
- Point vu au passage, sans lien avec le bloc : en mobile (390 px), deux longues URL codimd du
  descriptif d'« Appel à projet générique » font déborder la page horizontalement.

### 22/10 → 23/11 — page `/compact` (MR `compact-dev` → `main`, en revue)

- **Config** : page `/compact` (1 section `compactDashboard`) et entrée de nav « Compact » réservée aux
  connectés. Les autres pages ne changent pas.
- **Moteur** : nouveau module `src/modules/compact` ; les modales d'action et de jalon de cagnotte y
  sont réutilisées (gagnées au passage : sous-tâches à la création, vue « Avancement », captures,
  commentaires, garde de clôture), ce qui touche aussi la fiche des projets — à revalider en connecté
  (checklist n° 12).
- **Dépendances hors dépôt** (relevées par la revue) : `/costum/compact/*` (costum MR 420) et
  `/co2/action/*` (citizenToolKit MR 103) du legacy, SDK ≥ 1.0.210 — repris de `main` (`da793476`).
  Seule, la branche donnait 33 erreurs de typecheck sur la 1.0.209.
- **Doc** : [`doc/42-module-compact.md`](../doc/42-module-compact.md) (prérequis, endpoints, clés de
  requête, ce qu'ouvre `actionEditor`) et sa ligne dans `doc/README.md`.
- **Retours de la relecture** (24/11) :
  - temps d'une action : la première sous-tâche ajoutée en édition efface le temps saisi à la main
    (`actionTasks.ts`), comme à la création ;
  - caches : créneaux et « Terminer » relisent aussi l'éditeur accosté (`invalidateActionWrite`) ;
  - captures : un collage n'est pris que dans la modale de l'éditeur, pas dans les fenêtres voisines ;
  - préchargement SSR de la section rétabli : les `lazy()` des fenêtres de l'en-tête sont déclarés
    hors de son chunk (`lazyDialogs.ts`), comme `aac/variants/lazyVariants.ts`.
- **Gates** (24/11, local, après fusion de `main`, SDK 1.0.210 et retours de relecture) :

| Gate | Résultat |
|---|---|
| `config:validate` | ✅ 9 pages, 31 sections |
| `typecheck` | ✅ 0 erreur |
| `lint` | ✅ 0 erreur |
| `vitest` compact + cagnotte | ✅ 996 tests |
| préflights | ✅ 928 · 1 ❌ hérité de `main` (`bundle-size` : bundle principal 2,10 Mo pour 2 Mo, déjà 2,09 Mo sur `main` `da793476`, +12 Ko par la branche) · 2 ❌ **locaux** (`environment` : `VITE_BASE_URL_BACKEND` du `.env` ; `site-assets` : dossiers d'images non suivis) |
| `npm run build` | ✅ ; les 6 fenêtres de l'en-tête de compact dans leurs propres fichiers (chargées à l'ouverture), la section garde sa clé de manifest (`lazy-entry-facades` ✅) |
| Rendu navigateur | non fait sur cette version — section en connecté seulement |
| Backends en PROD | **à vérifier** (§9 étape 4) |

---

## 11. Checklist d'avancement

| # | Fonctionnalité | État | Détail |
|---|---|---|---|
| 1 | Accueil | ✅ | maquette « B — Nuit » (lot 5), chiffres vivants ; « Ils nous font confiance » en attente de logos |
| 1b | Accompagnement | ✅ | page dédiée |
| 1c | Contact | 🟡 | formulaire posé ; **aucun destinataire** tant que `costum.contactMail` est vide (§13) |
| 2 | Communauté — membres | ✅ | 92 (DEV) / 91 (PROD) |
| 3 | Communauté — organisations | ✅ | 18 |
| 4 | Pages légales | 🟡 | structure posée, mentions `[à compléter]` |
| 5 | Thème clair/sombre + logo | ✅ | sombre par défaut depuis le lot 5 |
| 6 | Projets — branchement | ✅ | formulaire OCECO, annuaire, fiche |
| 7 | Projets — publication | ✅ | 144 projets titrés publics (pas de sélection sur un AAP) |
| 8 | Projets — dépôt | ❌ | formulaire fermé |
| 9 | Pages d'outils | 🟡 | page `/outils` (lot 6) avec ses volets « En savoir plus » ; anglais à relire, date de création à trancher (§14) |
| 10 | Déploiement | 🟡 | entrée Coolify `site-json-open-atlas` et domaine `open-atlas.00.re` posés sur `main` le 16/10 (`a84735a3`) ; mise en ligne à confirmer |
| 11 | Commit | 🟡 | lots 1-6 et interface `editorial` (`03d8d203`) fusionnés dans `main` ; suites du 20-21/10 (fiche des projets) commitées sur `aac-dev` le 22/10, MR vers `main` à ouvrir ; suites de la revue (23/10) commitées et poussées |
| 12 | Fiche des projets — jalons et actions | 🟡 | type `aac`, enveloppe du formulaire du projet (20/10) ; tests ✅ ; **à voir en connecté** sur un projet avec jalons et actions |
| 13 | Fiche des projets — indicateurs d'impact | 🟡 | calculés sur les liens du projet (05/11) ; vus sur 6 projets en local ; commité sur `aac-dev` le 06/11, non poussé |
| 14 | Tableau de bord `/compact` | 🟡 | page et module livrés sur `compact-dev`, gates ✅ (23/11) ; MR vers `main` en revue ; **backends à vérifier en PROD** avant déploiement ; rendu à revoir en connecté |
| 15 | Doc du module compact | ✅ | `doc/42-module-compact.md` + `doc/README.md` (23/11) ; le tableau des modules du `CLAUDE.md` (gitignoré) est mis à jour par le relecteur après fusion |

---

## 12. Dépendances SDK ↔ cocolight-api-client

| Sujet | État |
|---|---|
| `GET_COFORM_BY_ID` ne renvoie jamais `aapType` (même sur le form de la Fédération) | constaté le 30/09 ; sans effet bloquant |
| `getformbyid` sur un `aapConfig` → **500 en DEV**, OK en PROD | correctif legacy (doc/34 §3) **non déployé en DEV** ; l'annuaire rend quand même (`useAacConfig` best-effort), erreur visible en console |
| Poids SSR de `/communaute` | voir §13 |
| Backends de `/compact` : `/costum/compact/*` (costum **MR 420**) et `/co2/action/*` (citizenToolKit **MR 103**) du legacy | répondent 200 en local sur `master` des deux modules ; **déploiement en PROD à vérifier** avant de déployer la page |
| Méthodes compact du SDK (22 méthodes `endpointApi.*`, captures d'action, `updateStatus` avec `at` et `source`) | publiées en **1.0.210**, reprises de `main` (`da793476`) ; absentes de la 1.0.209 |
| Backend « projets et jalons en double » (21/10) : verrou de `generateproposition`, `generateDepenses`, `getEnvelopeFormData` tolérant un `financer` en objet, `/co2/admin/aapduplicates` | commités et poussés sur `master` (citizenToolKit `43a52369`, survey `7b2da776`, co2 `3006b218b`, costum `1bc6b1feb`) ; **déploiement à confirmer**, avant tout `op=apply` en PROD |

---

## 13. Points d'attention / limitations

- **Tout projet titré du formulaire est public** (144 en PROD au 01/10), fiches détail comprises.
  ⚠️ **Contenu sensible** : budgets et versements nominatifs de projets clients (ex. un palier de
  3 000 € financé par un client), doublons, fiches sans description ni image. Décision de
  publication prise par Francki le 01/10 (« un AAP n'a pas de `choose` »). L'API `directoryproposal`
  servait déjà toutes ces réponses à un appel anonyme sans filtre : le site rend visible une
  exposition qui existait au niveau du backend.
- **`onlymemberaccess` ignoré** : il est rangé dans `params` sur ce formulaire, le module le lit à la
  racine (`resolveAacConfig`). Sans effet visible ici (lecture publique voulue), mais un formulaire
  réservé aux membres serait traité comme public. À vérifier côté legacy (`Form.php:1869`).
- **Bug moteur `aac-highlight` + feuille Rézo** : en ton `primary`, la section pose
  `text-primary-foreground` sur son conteneur, mais `index-rezo-la-mer.css` force `text-foreground`
  sur `h1`–`h6` et `p` ⇒ texte sombre sur fond de marque. Touche aussi la Fédération des CAE (même
  feuille, même ton). Contourné ici par le ton `muted`.
- La doc du module (doc/34 §6) dit le financement gardé par `coremu` ; le code le montre dès qu'une
  étape de financement existe (`hasFundingStep`). Le code fait foi — doc à resynchroniser.
- **`/communaute` pèse 1,86 Mo de HTML** (3,5 Mo avant le 14/10). Chaque carte embarquait `parent`,
  une copie sérialisée de l'entité Open Atlas (~44 Ko, `links` compris), soit 1,8 Mo répétés sur 42
  cartes : l'état SSR range désormais chaque parent distinct une fois (`src/lib/ssrStatePacking.ts`,
  doc/14), pour tous les sites, en un seul passage JSON (72 ms à chaud, moins que l'état non emballé),
  restitution couverte par `e2e/hydration.spec.ts`. Reste ~1,45 Mo de données de cartes (les `links` des membres) —
  une projection `defaultFields` les réduirait, à condition de savoir ce que lisent cartes et fiches.
- `costum.slug` vaut `"OpenAtlas"` alors que la clé de source est `"openAtlas"` : ne jamais écrire
  `sourceKey: ["OpenAtlas"]` (0 résultat).
- **Vitrine des projets de l'accueil** (lot 5) : l'aperçu montre les 3 premiers projets du
  formulaire tels quels — au 06/10 « MSS Tampon » (deux fois) et « SPORTS PEI », sans description ni
  image. C'est la donnée, pas le rendu : à nettoyer côté réponses, ou à trier autrement.
- **Tuiles comptées côté client** : le HTML serveur porte un squelette à leur place (pas de
  préchargement SSR des comptes).
- **Actions d'un projet en connecté seulement** : l'enveloppe (`useFundingEnvelope`) ne se lit
  qu'avec un utilisateur connecté ; un visiteur anonyme voit les jalons (repli sur la réponse), sans
  actions. Une action sans jalon n'apparaît nulle part : seules celles du jalon d'une dépense
  remontent (`useCagnotteAdapter`).
- **Doublons de projets** (ex. « Corner Dev », deux réponses créées à 32 ms d'écart) : à retirer
  par `/co2/admin/aapduplicates` (super-admin, `op=report` puis `apply`) **après** déploiement du
  backend, sinon le legacy recrée des copies. En attendant, la liste des actions de la fiche et
  l'avancement de la carte de financement comptent chaque action une fois ; les jalons en double
  restent affichés.
- **Poids de la config dans chaque page** : la config entière est sérialisée dans le HTML de chaque
  page ; les sections `html` bilingues s'y paient partout (109 Ko de config au 09/10 après sortie des
  styles, dont ~44 Ko pour `/outils` avec ses volets). Problème moteur — une config par page ou un
  chargement paresseux des sections `html` le réglerait.
- **`/compact` réservé aux membres de l'entité** : les endpoints refusent les autres comptes, et la
  page n'a pas de rendu serveur de ses données (squelette, puis chargement côté client une fois la
  session connue). Sans les backends legacy en PROD, la section affiche « Réponse invalide » à
  chaque membre.
- **`/communaute` : erreur SSR `COSTUM_RESOLVED - Request validation failed`** à chaque rendu serveur
  (6/6 le 09/10), visible aussi en console navigateur ; la page rend quand même. Reproduite sur le
  commit `b4f7f9f8` (4/4) : **antérieure** à la feuille propre et à `/outils`. Cause (instruite le 14/10) : un membre importé en 2016 (`5761377a40bb4ecd65630b74`) porte `source.key: ["crowdfunder"]`, un TABLEAU ; le SDK le passait tel quel au préchargement des costums (`prefetchCostums`), la validation de `COSTUM_RESOLVED` le refusait et `safeCall` journalisait l'erreur. Sans effet sur le rendu. Corrigé dans cocolight-api-client (`src/costum/runtime.ts` : seules les clés à la forme d'un slug partent) — en attente de commit et de publication du SDK, puis de la montée de version ici.

---

## 14. Évolutions à prévoir & questions en attente

| Question | Responsable |
|---|---|
| **À trancher par qui porte le site** (remonté par la revue de la MR 94 : le site rend visible et indexable ce qui n'était lisible qu'en API) — faut-il **écarter** certains projets du site public (projets clients, budgets nominatifs, doublons) ? Aujourd'hui, pas de filtre de publication sur un AAP : nettoyer les réponses, ou définir une règle (tag, statut) à porter en config | Francki / admins Open Atlas |
| Rouvrir le formulaire pour permettre le dépôt depuis le site ? (aujourd'hui `closed`) | Francki |
| Liste des outils à décrire et mode de production du contenu des pages d'outils | Francki |
| Mentions légales : forme juridique, immatriculation, siège, directeur de publication, hébergeur, contact. Candidats **à confirmer** lus sur la fiche de l'entité : 56 rue Andy, 97460 Saint-Paul ; `contact@communecter.org` | Open Atlas |
| **Renseigner `costum.contactMail`** du costum `openAtlas` en base (sondé le 02/10 en PROD : ni `contactMail` ni `admin.email`) — sans lui, le formulaire `/contact` n'atteint personne | admin Open Atlas |
| Confirmer les affirmations de la maquette : « Association loi 1901 » (badge du héro, footer) alors que la base porte « Constitution du capital social de la SCIC Open Atlas » et `scicOpenAtlas` ; « 14 ans », « 10 ans autour des tiers-lieux » ; OPTEOS et CoRD comme prestataires | Francki |
| Logos (et accord) des structures « Ils nous font confiance » : ANCT, France Tiers-Lieux, Réseau Français des FabLabs, CEDTM, Ville de Saint-Denis, CRESS Réunion, Technopole de la Réunion, ministère de la Transition écologique | Francki |
| « Depuis 2008 » (`/outils`) contre « depuis maintenant 14 ans », soit 2012 (accueil) : quelle date retenir ? | Francki |
| Domaine et entrée Coolify | Francki |
| Les backends de `/compact` (costum MR 420, citizenToolKit MR 103) sont-ils déployés en PROD ? À confirmer **avant** de déployer la page | Philippe / équipe backend legacy |
| Liens d'ancre de page (`#id`) qui ne font pas défiler ; tokens `@theme` de `shared.css` (`--text-shadow-glow`, sans doute `--shadow-glow`) figés au build, donc non surchargeables par thème ; bug `aac-highlight` ton `primary` sur feuille Rézo ; `onlymemberaccess` lu à la racine ; poids SSR des listes ; `<title>` SSR d'une fiche = nom du FORMULAIRE (corrigé à l'hydratation) ; compteur « 0 RÉSULTAT » pendant le chargement de l'annuaire (relevés par la revue du 01/10, antérieurs) | moteur |
