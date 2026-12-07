[← Retour à l'index](README.md)

# Module Search

**Sommaire**

- [Vue d'ensemble](#vue-densemble)
- [Architecture interne](#architecture-interne)
- [Sections JSON exposées](#sections-json-exposées)
  - [`searchPro` — avec synchronisation URL](#searchpro--avec-synchronisation-url)
  - [`searchProStatic` — sans synchronisation URL](#searchprostatic--sans-synchronisation-url)
    - [Vue observatoire — le tableau de bord dans la section](#vue-observatoire--le-tableau-de-bord-dans-la-section)
  - [`cardCountCT` — compteurs par type](#cardcountct--compteurs-par-type)
  - [`thematics` — filières dynamiques](#thematics--filières-dynamiques)
  - [`filters` — sidebar de filtres partagée](#filters--sidebar-de-filtres-partagée)
  - [`searchHeader` — header de filtres horizontal](#searchheader--header-de-filtres-horizontal)
  - [`coform-resource-directory` — annuaire à plat de ressources CoForm](#coform-resource-directory--annuaire-à-plat-de-ressources-coform)
- [Context et filtres page-scoped (`pageFilters.ts`)](#context-et-filtres-page-scoped-pagefiltersts)
- [Helpers purs partagés (`lib/`)](#helpers-purs-partagés-lib)
  - [buildSearchPayload](#buildsearchpayload)
  - [searchByFieldsToQuery](#searchbyfieldstoquery)
  - [computeFiltersFromUrl](#computefiltersfromurl)
  - [computeUrlFromFilters](#computeurlfromfilters)
  - [answerFilterClause — filtrer une liste d'answers (filterTarget)](#answerfilterclause--filtrer-une-liste-danswers-filtertarget)
  - [canonicalBaseParams](#canonicalbaseparams)
  - [mongoFilters — fusion des filtres $or](#mongofilters--fusion-des-filtres-or)
  - [schedules — regroupement des créneaux CoForm](#schedules--regroupement-des-créneaux-coform)
  - [coformAnswer — parser partagé carte + détail](#coformanswer--parser-partagé-carte--détail)
- [Hooks](#hooks)
  - [useSearchQuery](#usesearchquery)
  - [useAutocomplete](#useautocomplete)
  - [usePageFiltersUrlSync](#usepagefiltersurlsync)
  - [useSearchFilters](#usesearchfilters)
  - [useFiltersByAnswersQuery](#usefiltersbyanswersquery)
  - [useFiltersByPathQuery](#usefiltersbypathquery)
  - [useFilterEntitiesQuery](#usefilterentitiesquery)
  - [useSearchZoneQuery](#usesearchzonequery)
  - [useCsvExport](#usecsvexport)
  - [useZonesQuery](#usezonesquery)
  - [useItem](#useitem)
  - [useSearchProps](#usesearchprops)
- [Composants principaux](#composants-principaux)
  - [SearchPro vs SearchProStatic](#searchpro-vs-searchprostatic)
  - [SearchListView](#searchlistview)
  - [Cartes (card variants)](#cartes-card-variants)
    - [CardPoiAmenities — POI avec aménagements (`card.type: "poi-amenities"`)](#cardpoiamenities--poi-avec-aménagements-cardtype-poi-amenities)
    - [CardProfile — authentification requise](#cardprofile--authentification-requise)
  - [Mode détails — conteneur (`detailsMode`) vs contenu (`preview.type`)](#mode-détails--conteneur-detailsmode-vs-contenu-previewtype)
    - [PreviewPoiAmenities — fiche détail POI (`preview.type: "poi-amenities"`)](#previewpoiamenities--fiche-détail-poi-previewtype-poi-amenities)
    - [Liens croisés équipement ↔ organisation usagère](#liens-croisés-équipement--organisation-usagère)
  - [Facettes cliquables & navigation par filtre (`dropdownFilters`)](#facettes-cliquables--navigation-par-filtre-dropdownfilters)
  - [Cartes news dans la recherche (CardNews et PreviewNews)](#cartes-news-dans-la-recherche-cardnews-et-previewnews)
  - [Cartes et previews génériques config-driven (testimonial, resource)](#cartes-et-previews-génériques-config-driven-testimonial-resource)
  - [Rendu PAR ITEM des listes hétérogènes (`list.itemRules`)](#rendu-par-item-des-listes-hétérogènes-listitemrules)
  - [SearchMap et vue carte](#searchmap-et-vue-carte)
  - [SearchBubbleChart](#searchbubblechart)
  - [FranceRegionsMap](#franceregionsmap)
  - [Preview et MapPopup](#preview-et-mappopup)
  - [ActiveFiltersBar et FilterDropdown](#activefiltersbar-et-filterdropdown)
  - [AddEntityModal](#addentitymodal)
  - [SwitchDetailsMode](#switchdetailsmode)
- [SSR — Prefetch](#ssr--prefetch)
- [Flux « Design A » — filtres hero → liste cohérente](#flux-design-a--filtres-hero--liste-cohérente)
- [Variantes de carte JSON (`list.card.type`)](#variantes-de-carte-json-listcardtype)
- [Variante SDK `searchVariant`](#variante-sdk-searchvariant)
- [i18n](#i18n)
- [Exemples de configuration JSON](#exemples-de-configuration-json)
- [Pièges connus](#pièges-connus)
- [Voir aussi](#voir-aussi)

---

## Vue d'ensemble

Le module **Search** (`src/modules/search/`) implémente l'interface de recherche avancée de SiteForge. Il expose plusieurs sections JSON, gère la pagination infinie, les filtres multidimensionnels (tags, types, zones géographiques, réponses CoForm), la vue carte (MapLibre GL), l'export CSV, et les graphiques en bulles.

**Type de module** : `core` (module.config.ts présent). Pas de routes propres — le module expose des **sections** chargées lazily par `SectionRenderer` et monte automatiquement un `PageFiltersProvider` via `module.config.PageProvider`.

**Particularité** : `SearchPro` synchronise ses filtres avec les URL query params (navigable, partage de lien). `SearchProStatic` utilise un état local — plusieurs instances peuvent coexister sur la même page.

---

## Architecture interne

```
src/modules/search/
├── SearchPro.tsx                  # Composant principal (sync URL)
├── SearchProStatic.tsx            # Version sans sync URL (multi-instances)
├── schema.ts                      # Zod : FiltersSectionSchema, SearchProSectionSchema,
│                                  #   SearchProStaticSectionSchema, CardCountCTSectionSchema,
│                                  #   ThematicsSectionSchema, FilterGroupSchema,
│                                  #   FilterGroupsSchema, FiltersByAnswersSchema,
│                                  #   FiltersByPathSchema, IconNameSchema, SearchBaseParamsSchema,
│                                  #   SearchHeaderSectionSchema, ListConfSchema, CardConfSchema,
│                                  #   PreviewConfSchema, TestimonialConfSchema, ResourceConfSchema,
│                                  #   ListItemRuleSchema, ListItemActionSchema (+ types dérivés)
├── styles.css                     # Styles spécifiques (carte, overrides popup/marqueurs MapLibre)
├── module.config.ts               # type: "core", PageProvider: PageFiltersProvider
├── index.ts                       # Exports publics (incl. useAutocomplete, buildSearchPayload)
│
├── sections/
│   ├── SearchProSection.tsx        # Wrapper section → SearchPro
│   ├── SearchProStaticSection.tsx  # Wrapper section → SearchProStatic
│   ├── CardCountCTSection.tsx      # Section compteurs (CT)
│   ├── ThematicsSection.tsx        # Section filières dynamiques
│   ├── FiltersSection.tsx         # Section sidebar de filtres partagée (PageFilters)
│   └── SearchHeaderSection.tsx    # Header horizontal : titre + dropdownFilters + types,
│                                  #   alias rétro-compat "searchHeader"
│
├── components/
│   ├── SearchTextInput.tsx        # Champ de recherche texte
│   ├── SearchListView.tsx         # Liste des résultats (grille responsive + infinite scroll)
│   ├── SearchListSkeleton.tsx     # Skeleton loading liste
│   ├── SearchCard.tsx             # Dispatcher → variante de carte
│   ├── SearchCardDetailed.tsx     # Vue "detailed" d'une carte (layout étendu)
│   ├── SearchCardSkeleton.tsx     # Skeleton loading carte individuelle
│   ├── SearchFilters.tsx          # Panneau de filtres (tags, types)
│   ├── ActiveFiltersBar.tsx       # Barre des filtres actifs (chips supprimables)
│   ├── FilterDropdown.tsx         # Dropdown sélection filtre individuel
│   ├── Preview.tsx                # Dispatcher → variante de preview
│   ├── ClickableFacet.tsx        # Primitive : valeur cliquable → filtre (dérivé du field)
│   ├── SwitchDetailsMode.tsx      # Ouvre la fiche en drawer ou dialog
│   ├── SearchMap.tsx              # Carte MapLibre GL (react-map-gl) — clusters supercluster + popups React
│   ├── SearchMapMarkers.tsx       # PointMarker/ClusterMarker + dispatcher de vue marqueur (→ mapMarker/)
│   ├── SearchMapPopup.tsx         # Dispatcher popup (switch popup.type → mapPopup/, lazy)
│   ├── SearchMapWrapper.tsx       # Wrapper (charge la carte client-only via useClientModule)
│   ├── FranceRegionsMap.tsx       # Carte choroplèthe régions France (type: "regions")
│   ├── SearchBubbleChart.tsx      # Graphique en bulles (enableGraph: true)
│   ├── ThematicCards.tsx          # Grille cards thématiques (defaultViewMode: "thematics")
│   ├── renderMapPopup.tsx         # Dispatcher → variante de popup carte
│   ├── AddEntityModal.tsx         # Modal création entité depuis la recherche
│   │
│   ├── card/                      # Variantes de cartes (noms DESIGN)
│   │   ├── CardDefault.tsx        # Carte générique (type: "default")
│   │   ├── CardOverlay.tsx        # Carte avec image en overlay (type: "overlay")
│   │   ├── CardImageCover.tsx     # Image pleine largeur (type: "image-cover")
│   │   ├── CardImagePanel.tsx     # Image en panneau latéral (type: "image-panel")
│   │   ├── CardEvent.tsx          # Événement (type: "event")
│   │   ├── CardEventFeatured.tsx  # Événement mis en avant (type: "event-featured")
│   │   ├── CardFunding.tsx        # Financement/cagnotte (type: "funding")
│   │   ├── CardResourceBooking.tsx # Réservation de ressource (type: "resource-booking")
│   │   ├── CardPoiAmenities.tsx   # POI avec aménagements (type: "poi-amenities")
│   │   ├── CardContact.tsx        # Carte contact (type: "contact-card")
│   │   ├── CardProfile.tsx        # Profil générique (type: "profile")
│   │   ├── CardAnswer.tsx         # Réponse CoForm (type: "card-answer")
│   │   ├── CardNews.tsx           # Actualité éditoriale text-first (type: "news")
│   │   ├── CardTestimonial.tsx    # Coque témoignage (type: "testimonial") → dispatch design
│   │   ├── testimonial/
│   │   │   └── CardTestimonialBubble.tsx  # Design "bubble" (config-driven)
│   │   ├── CardResource.tsx       # Coque ressource (type: "resource") → dispatch design
│   │   ├── resource/
│   │   │   └── CardResourceCard.tsx        # Design "card" (image-first, config-driven)
│   │   └── CardCountCT.tsx        # Compteur Commune Transparente
│   │
│   ├── detailsMode/               # Variantes de CONTENEUR (card.detailsMode)
│   │   ├── DetailsModeDialog.tsx  # Dialog centré
│   │   └── DetailsModeDrawer.tsx  # Drawer latéral droit
│   │
│   ├── mapMarker/                 # Variants de vue marqueur (dispatcher non-lazy, perf : rendu par point)
│   │   ├── MapMarkerPin.tsx        #   goutte (pin) — défaut
│   │   ├── MapMarkerCircle.tsx     #   pastille ronde (style: "circle")
│   │   ├── MapMarkerIcon.tsx       #   icône custom (iconUrl)
│   │   └── MapMarkerAvatar.tsx     #   vignette ronde de l'item (useItemImage)
│   │
│   ├── mapPopup/                   # Variants de popup (dispatcher lazy SearchMapPopup, comme SearchCardDetailed)
│   │   └── MapPopupDefault.tsx    # Popup marqueur carte (défaut)
│   │
│   └── preview/                   # Variantes de CONTENU détail (preview.type)
│       ├── PreviewDefault.tsx     # Prévisualisation standard (type: "default")
│       ├── PreviewPoiAmenities.tsx # Fiche détail POI aménagements (type: "poi-amenities")
│       ├── PreviewCoformAnswer.tsx # Fiche détail réponse CoForm (type: "coform-answer")
│       ├── PreviewEvent.tsx        # Fiche détail événement (type: "event")
│       ├── PreviewFacets.tsx       # Preview générique data-driven (type: "facets")
│       ├── PreviewNews.tsx         # Détail actualité — NewsDetailPage embedded (type: "news")
│       ├── PreviewStructure.tsx    # Fiche détail organisation (type: "structure")
│       ├── PreviewTestimonial.tsx  # Coque témoignage (type: "testimonial") → dispatch design
│       ├── testimonial/
│       │   └── PreviewTestimonialBubble.tsx  # Design "bubble"
│       ├── PreviewResource.tsx     # Coque ressource (type: "resource") → dispatch design
│       └── resource/
│           └── PreviewResourceCard.tsx        # Design "card"
│
├── contexts/
│   ├── pageFilters.ts             # PageFilters (createPageActionsState) + usePageFilters
│   ├── previewNav.ts              # PreviewNavContext (previewParam + closeRaw) — facettes
│   ├── SearchPropsContext.tsx     # Context des props de configuration
│   └── SearchPropsProvider.tsx   # Provider du context
│
├── hooks/
│   ├── useSearchQuery.ts          # Query principale (infinite + normalisation)
│   ├── useAutocomplete.ts         # Suggestions de recherche (DANS le module, ex-src/hooks/)
│   ├── usePageFiltersUrlSync.ts   # Applicateur headless URL → PageFilters
│   ├── useSearchFilters.tsx       # Gestion locale des filtres (non-URL)
│   ├── useFiltersByAnswers.ts     # Filtres dérivés des réponses CoForm (SSR-ready)
│   ├── useFiltersByPath.ts        # Filtres par thématique CoForm (coformFilterByPath)
│   ├── useFilterEntities.ts       # Entités pour groupes entityList (réseaux régionaux)
│   ├── useSearchZone.ts           # Zones géographiques (SSR-ready)
│   ├── useCsvExport.ts            # Export CSV des résultats actuels
│   ├── useZonesQuery.ts           # Query zones pour le ZoneSelector
│   ├── useItem.tsx                # Fusion données serveur + defaults
│   ├── useSearchProps.tsx         # Accès typé aux props via SearchPropsContext
│   ├── useDropdownFilterNav.ts   # Navigation par facette route-aware (même/cross-route)
│   ├── useTestimonialData.ts     # Normalise un item → TestimonialData (config-driven)
│   ├── useResourceData.ts        # Normalise un item → ResourceData (config-driven, split medias)
│   ├── useResourceEntity.ts      # Charge le POI complet → galerie/documents/audio/vidéo
│   └── loadLeaflet.ts             # Import dynamique Leaflet (client only — carte profil)
│
├── lib/
│   ├── buildSearchPayload.ts      # SOURCE UNIQUE : baseParams → payload searchCostum
│   ├── searchByFieldsToQuery.ts   # searchByFields → { filters, locality, sourceKeys, searchTarget }
│   ├── computeFiltersFromUrl.ts   # URL query params → mutations PageFilters
│   ├── computeUrlFromFilters.ts   # PageFilters → URL query params (miroir, inverse du précédent)
│   ├── answerFilterClause.ts      # ANSWER_PATH_TYPE / answerGroupFieldPath / answerFilterClause /
│   │                              #   answerToggleArgs — facettes sur une liste d'answers (filterTarget)
│   ├── mongoFilters.ts            # orClausesOf / mergeMongoFilters — fusion des `$or` de defaultFilters
│   ├── canonicalBaseParams.ts     # canonicalSearchProStaticBaseParams()
│   ├── filterToggles.ts           # Logique des toggles de filtres
│   ├── schedules.ts               # groupSchedules — créneaux CoForm groupés par jour (Lun→Dim)
│   ├── coformAnswer.ts            # parseCoformAnswer / getStatusStyle — partagé Card+Preview
│   ├── dropdownFilters.ts        # helpers purs facettes cliquables (resolve/normalize/owner/toState)
│   ├── resolveListItemConf.ts     # conf `list` EFFECTIVE d'un item (règles `itemRules`)
│   ├── itemAction.ts              # resolveItemLink / resolveItemClick — gabarits :slug / :id
│   └── testimonial.ts             # valueColor/bubbleTint/firstMediaUrl/hostname — partagé testimonial+resource
│
├── prefetch/
│   ├── prefetchSearchResults.ts   # prefetchSearchQuery (SSR)
│   ├── prefetchFilters.ts         # prefetchFilterSection, prefetchSearchZones,
│   │                              #   prefetchFiltersByAnswers, prefetchFiltersByPath,
│   │                              #   prefetchFilterEntities, findFiltersSections (générique)
│   ├── facetCache.ts              # mémo SERVEUR des facettes (SSR_FACET_CACHE_TTL_MS, défaut 5 min)
│   └── index.ts
│
├── constants/
│   ├── queryKeys.ts               # SEARCH_QUERY_KEYS
│   └── index.ts
│
└── i18n/
    ├── fr.json
    └── en.json
```

---

## Sections JSON exposées

### `searchPro` — avec synchronisation URL

Section full-featured avec synchronisation des filtres dans les query params de l'URL. Utilisation principale : pages de recherche publiques partageables.

Schéma principal (`SearchProSectionSchema`) — props clés :

| Prop | Type | Défaut | Description |
|------|------|--------|-------------|
| `placeholder` | LocalizedString | — | Texte du champ de recherche |
| `useFilter` | boolean | `true` | Activer le panneau de filtres |
| `showMap` | boolean | `false` | Afficher la carte par défaut |
| `enableMap` | boolean | `true` | Activer le toggle carte |
| `defaultViewMode` | `"list"\|"map"\|"graph"` | — | Vue par défaut |
| `showActiveFiltersTypes` | boolean | `true` | Afficher les filtres types actifs |
| `showActiveFiltersTags` | boolean | `true` | Afficher les filtres tags actifs |
| `disableInfiniteScroll` | boolean | — | Désactiver le scroll infini |
| `showDetailedViewToggle` | boolean | — | Bouton bascule vue détaillée |
| `searchVariant` | `"default"\|"navigator-tl"` | — | Variant SDK backend (cf. §Variante SDK) |
| `customHeader` | objet | — | En-tête personnalisé (titre + lien + icône) |
| `filters` | `Record<string, TagsFilter>` | — | Filtres tags/type (structure héritée) |
| `baseParams` | objet | — | Paramètres API (types, tags, tri, champs, locality…) |
| `list.card.type` | string | `"default"` | Variante de carte |
| `list.card.detailsMode` | `"drawer"\|"dialog"` | `"drawer"` | Mode ouverture détails |
| `list.itemRules` | `ListItemRule[]` | — | Rendu PAR ITEM d'une liste hétérogène (cf. §dédiée) |
| `list.itemAction` | objet | — | Action au clic par défaut (`preview`/`profil`/`link`) |
| `map.initialZoom` | number | — | Zoom initial de la carte |

**`customHeader`** : `{ title?, linkText?, linkHref?, linkIcon? }`. `linkIcon` est typé `IconName` (via `IconNameSchema`). Le champ `showMapButton` a été **supprimé** — le bouton carte est toujours présent quand `enableMap: true`.

**`baseParams.searchBy`** : contrôle les champs de recherche texte. Valeurs : `"ALL"` (tous les champs), `"name,slug,tags"` (CSV), ou `["name", "address.addressLocality"]` (array de paths). Fix SDK v1.0.132 : pagination cohérente pour les 3 formes.

**`baseParams.notSourceKey`** : accepte `boolean` ou `number` (compat historique). `true` désactive le filtrage par sourceKey.

### `searchProStatic` — sans synchronisation URL

Même structure que `searchPro` mais avec état local. Plusieurs instances peuvent coexister sur une même page sans conflits de query params. Champs supplémentaires :

| Prop | Type | Défaut | Description |
|------|------|--------|-------------|
| `showSearch` | boolean | `false` | Afficher le champ texte |
| `enableGraph` | boolean | `false` | Activer le graphique en bulles |
| `graphCategories` | string[] | — | Catégories pour le graphique |
| `graphDefaultGroupMode` | `"country"\|"category"` | — | Mode de groupement graphique |
| `graphDetailsMode` | `"drawer"\|"dialog"\|"link"` | `"drawer"` | Mode ouverture depuis graphique |
| `enableRegions` | boolean | `false` | Activer la carte des régions France |
| `regionsTarget` | `{ path, filterId }` | — | Cible de navigation au clic sur une région |
| `defaultViewMode` | `"list"\|"map"\|"graph"\|"regions"\|"thematics"\|"split"` | — | Vue par défaut |
| `thematicSource` | `{ thematicPath, finderPath?, notSourceKey? }` | — | Source pour la vue thematics (coformFilterByPath) |
| `thematicsTarget` | `{ path, filterId }` | — | Cible de navigation au clic sur une card thématique |
| `addButton` | `AddButtonConfig` | — | Bouton « Ajouter » (show, label, types) ; `coform` (id de form, prioritaire) crée une réponse CoForm, `adminOnly: false` l'ouvre à tous, `successMessage` dit la suite après l'ajout (cf. [AddEntityModal](#addentitymodal)) |
| `zoneSelector` | `ZoneSelectorConfig` | — | Sélecteur de zones géographiques |
| `tagSelector` | `TagSelectorConfig` | — | Sélecteur de tags prédéfinis |
| `csvButton` | `CsvButtonConfig` | — | Export CSV (colonnes configurables). `adminOnly: true` (opt-in) réserve le bouton aux admins du site, comme `addButton` ; `fields` ajoute aux `baseParams.defaultFields` des champs chargés au seul clic (ex. e-mail, téléphone : ils ne partent pas vers chaque visiteur de la liste) |
| `customHeader` | objet | — | En-tête (titre + lien + icône). Affiche aussi un lien « voir sur la page complète » qui reporte les filtres courants et la recherche texte (`?search=`) via `linkText`/`linkHref`/`linkIcon`. Titre et boutons sont alignés sur les bords de la grille de résultats (sans `container` ni marge latérale, `mb-3`) |
| `bg` | string | — | Fond de section |
| `width` | `"container"` | — | Contrainte de largeur |
| `observatory` | `ObservatoryPanelConf` | — | Tableau de bord (KPI + graphes) en 3ᵉ vue, à côté de liste et carte — cf. [§Vue observatoire](#vue-observatoire--le-tableau-de-bord-dans-la-section) |
| `baseParams.contextId` + `contextType` | string | — | Scope de recherche à une entité |
| `baseParams.costumSlug` + `costumEditMode` | string | — | Config multi-costum |
| `baseParams.sourceKey` | string[] | — | Filtrer par sourceKey |
| `list.layout` | `"grid"\|"timeline"\|"grouped"` | `"grid"` (code) | Disposition des résultats : `timeline` = frise verticale (bulle-date, cartes alternées) ; `grouped` = grille découpée en blocs titrés — cf. [§SearchListView](#searchlistview) |
| `list.groupBy` | `{ field, order?, itemsSortBy?, emptyLabel? }` | — | Blocs de `layout: "grouped"` : `field` = chemin `serverData` du regroupement, `order` = ordre des blocs, `itemsSortBy` = tri client des fiches dans chaque bloc |

**Lien « voir sur la page complète »** : si `customHeader.linkText` est renseigné, un bouton `<Link>` est rendu dans le cluster du `customHeader`. La href est construite depuis `customHeader.linkHref` (défaut `/lieux`) en recopiant les query params courants (`useSearchParams`) PLUS `?search=` si une recherche texte est active — de sorte que les filtres posés par le hero (typologies, services) et le texte saisi soient tous transportés vers la page de liste.

**Lecture de `?search=`** : c'est `FiltersSection` (ligne ~190) qui lit `searchParams.get("search")` pour reporter la recherche texte dans son champ local quand on arrive depuis un lien — voir [§`filters` — sidebar de filtres partagée](#filters--sidebar-de-filtres-partagée).

#### Vue observatoire — le tableau de bord dans la section

`props.observatory` ajoute une **troisième vue** au couple liste / carte : les graphes prennent la place de la carte, la liste des résultats reste à gauche. Sa seule présence affiche le bouton de bascule (icône camembert) dans l'en-tête, standard comme `customHeader`.

```jsonc
"map": { "layout": "split", "marker": { "style": "pin", "color": "primary" } },
"observatory": {
  "dimensions": { "type": { "paths": ["equip_type_name"], "label": { "fr": "Type" } } },
  "kpis":   [{ "kind": "count", "label": { "fr": "Équipements" }, "icon": "activity" }],
  "charts": [{ "kind": "donut", "dimension": "type", "layout": "full" }]
}
```

Le vocabulaire (`dimensions`, `kpis`, `charts`) est EXACTEMENT celui de la section `data-observatory` — cf. [doc/27](./27-module-observatoire.md). Ce qui change est la provenance des données :

- **le panneau n'a pas de périmètre à lui.** Il lit les résultats que la section a déjà chargés — les mêmes que la carte (`useSearchAllResults`, périmètre complet, même cache). Bascule carte ↔ observatoire instantanée, et surtout : les chiffres suivent la recherche et les filtres courants. Deux requêtes donneraient deux totaux sur le même écran ;
- **tout champ lu par une dimension doit être dans `baseParams.defaultFields`.** Un champ non projeté n'est pas dans le document : la dimension le lira vide, sans le moindre signal ;
- **ni filtres, ni table, ni export** : ce sont ceux de la section hôte. Pour une page dont le tableau de bord EST le sujet, c'est la section `data-observatory` qu'il faut.

Le rendu vit dans `observatoire/components/ObservatoryPanel.tsx`, monté en `lazy()` : le chunk recharts n'est téléchargé qu'au premier clic sur le bouton. Sur mobile, la colonne latérale disparaît (comme pour le split carte) et le tableau de bord prend toute la largeur.

**Agencement** — calqué sur la page observatoire : les KPI en BANDEAU pleine largeur (une colonne étroite les tasse sur plusieurs lignes), puis liste à gauche et graphes à droite. C'est `ObservatoryPanel` qui le rend, la section lui passant SA liste par `renderList` — il porte le raffinement, il doit donc pouvoir filtrer la liste comme les graphes (cf. [doc/27](./27-module-observatoire.md#panneau-réutilisable--lobservatoire-dans-une-autre-section)).

**Sélection et drill-down** — `observatory.select` (`titleDimension` + `dimensions`, mêmes règles que `list.selectDimensions` de la section `data-observatory`) : le clic sur une carte RESTREINT le tableau de bord à sa famille, et `SearchListView` ajoute alors sur chaque carte un bouton « Fiche » qui, lui, ouvre le détail — sans quoi la fiche deviendrait inaccessible. `observatory.drilldown` fait de même depuis une part ou une barre de graphe. Chaque raffinement actif est rappelé par une puce retirable au-dessus des deux colonnes : sans elle, un filtre posé d'un clic serait invisible. Sans `select`, rien ne change — le clic ouvre la fiche, et pas de bouton. **Limite :** la sélection au clic ne vaut qu'en vue grille et pour les cartes qui rendent ce bouton (`lib/cardSheetButton.ts`, aujourd'hui `poi-amenities`) ; avec un autre variant ou une vue groupée/détaillée/timeline, le clic garde l'ouverture de la fiche.

**Qui commande la hauteur** : les GRAPHES. Ils se déroulent entièrement, sans scroll propre — on doit pouvoir tous les lire d'une traite. C'est la LISTE qui s'adapte : colonne `relative` + contenu en `absolute inset-0 overflow-y-auto`. Mécanique non devinable mais nécessaire : un enfant flex simplement étiré grandit avec son contenu et `overflow-y` n'y fait rien ; l'absolu lui donne une hauteur DÉFINIE, celle de sa colonne. Même mécanique que le split de la page observatoire. Le split CARTE, lui, garde une hauteur EXPLICITE sur ses deux colonnes — l'écran visible sous la barre de navigation (cf. [§SearchMap et vue carte](#searchmap-et-vue-carte)) : la carte a besoin d'une hauteur définie pour cadrer son `fitBounds`.

**Bascules depuis une vue plein panneau** (`panelViewSwitch`) : avec un `customHeader`, l'en-tête de la section — et donc les boutons de vue — n'est rendu QUE dans la vue liste. Carte et observatoire portent donc leurs propres sorties : vers l'autre vue plein panneau, et vers la liste. Seule exception, le split CANONIQUE (`defaultViewMode: "split"`) n'offre pas de sortie liste — il n'y a pas de « retour » à proposer.

**Liste à gauche de la carte** : `map.layout: "split"` (+ `map.splitRatio`) existait déjà — la vue « Carte » devient liste + carte synchronisées (clic carte → `flyTo`, clic marqueur → highlight). Les deux vues partagent la même colonne de gauche et le même jeu de résultats. `splitRatio` accepte désormais `"30-70"` (liste resserrée) : à cette largeur, la colonne est trop étroite pour une carte pleine. Ses cartes y passent automatiquement en mode DENSE (`card.compact` — mêmes informations, vignette et interlignes réduits) **et PLIABLE, repliée par défaut** (`card.collapsible`) : une ligne titre + sous-titre, la lecture de la liste de `data-observatory`, qu'un chevron déplie en carte complète. Le clic sur la ligne ouvre la fiche comme ailleurs ; seul le chevron plie (`stopPropagation`). Les ratios historiques gardent la carte pleine et dépliée, leur rendu ne bouge pas.

### `cardCountCT` — compteurs par type

Section de compteurs pour Commune Transparente. Affiche une grille de cartes avec un chiffre par type d'entité.

```json
{
  "type": "cardCountCT",
  "props": {
    "title": { "fr": "En chiffres" },
    "bg": "gradient-teal",
    "baseParams": { "defaultTypes": ["organizations", "citoyens"] },
    "cards": [
      { "countKey": "organizations", "label": { "fr": "Associations" }, "icon": "building-2", "href": "/recherche" }
    ]
  }
}
```

**`bg`** : accepte les tokens sémantiques (`default`, `card`, `muted`, `primary`, `secondary`, `accent`, `transparent`) OU des gradients spécifiques (`gradient-teal`, `gradient-blue`, `gradient-indigo`, `gradient-cyan`) OU une classe Tailwind brute (chaîne libre).

### `thematics` — filières dynamiques

Affiche les filières de l'entité courante sous forme de liens de navigation. Les filières sont lues depuis le champ statique `entity?.serverData?.filiere` de l'entité Cocolight déjà initialisée — aucune requête API supplémentaire n'est effectuée.

```json
{
  "type": "thematics",
  "props": {
    "title": { "fr": "Filières" },
    "subtitle": { "fr": "Naviguez par thème" },
    "emptyMessage": { "fr": "Aucune filière disponible" }
  }
}
```

### `filters` — sidebar de filtres partagée

Section sidebar qui pilote le `PageFiltersContext` partagé. Doit être montée dans le même `PageFiltersProvider` que les `SearchProStatic` consommateurs (via `gridLayout` ou `profile-tab-layout`).

**Rendu PAR GROUPE configurable** — du plus déployé au plus compact. `select`
s'applique aux **trois familles** de groupes (`filterGroups[]` statiques /
scopeList / entityList, `filtersByAnswers`, `filtersByPath`) ; `optionStyle`
ne joue qu'en mode accordéon (`filterGroups[]`) :

| Config du groupe | Widget rendu |
|---|---|
| *(rien)* | accordéon + cases à cocher (défaut) |
| `"optionStyle": "check"` | accordéon + lignes à coche à DROITE (look SelectItem) |
| `"select": {}` | Select simple (Radix) |
| `"select": {"multiple": true}` | combobox multi coche-à-droite (`ui/multi-combobox`) |
| `"select": {"searchable": true}` | recherche + sélection unique (MultipleSelector, remplace) |
| `"select": {"multiple": true, "searchable": true}` | recherche + badges multi (MultipleSelector) |

**Ordre des options** : par défaut TOUTES les options d'un groupe sont triées
par libellé localisé (`localeCompare`). `"keepOptionOrder": true` sur le groupe
conserve l'**ordre déclaré** — indispensable quand l'ordre porte du sens
(tranches de prix croissantes de `coform-resource-directory`, étapes, etc.).

Mobile (< `lg`, le breakpoint d'empilement du gridLayout) : champ de
recherche AU-DESSUS d'un bouton « Filtres » + compteur ouvrant un Sheet bas —
bascule pur CSS (pas de flash). Desktop : sidebar. Les champs compacts
(`SelectField`/`MultiCheckboxField`/`MultiField`) vivent dans
`components/filterFields.tsx`, partagés avec l'observatoire ; le multi
coche-à-droite est le composant générique `src/components/ui/multi-combobox.tsx`
(consommé aussi par le searchHeader et FilterDropdown).

**Chargement par groupe** : les groupes `scopeList` (zones), `entityList`
(réseaux) et « par réponses » (CoForm) alimentent leurs options par une query.
Tant qu'elle est en vol et sans options, le groupe **garde sa place et son
libellé** — squelette de champ (mode compact) ou en-tête + spinner (mode
accordéon) — au lieu de disparaître puis surgir. La boucle « par réponses »
itère sur les **clés de config** (et non sur le résultat) pour ça. En
chargement direct, les filtres sont **préchargés en SSR** (`prefetchFilters`)
→ cache React Query rempli, pas de flash ; le squelette ne s'observe que sur
navigation client-side / cache expiré. Chaque `Collapsible` est **par groupe**
(et non un `Accordion` partagé) pour interleaver librement champs compacts,
accordéons et boutons valeur-unique sans casser Radix. Les groupes statiques
(`type: "filters"` avec options en config) rendent immédiatement.

Les schémas de filtres (`FilterGroupSchema`, `FilterGroupsSchema`, `FiltersByAnswersSchema`, `FiltersByPathSchema`) sont extraits dans `schema.ts` comme exports partagés — réutilisés par `FiltersSectionSchema` ET par les sections hero qui déclarent des filtres (ex. section hero de la home avec `filterGroups`/`filtersByAnswers`).

```json
{
  "type": "filters",
  "id": "sidebar-filtres",
  "props": {
    "title": { "fr": "Filtres" },
    "defaultOpenGroups": ["categories"],
    "filterGroups": [
      {
        "id": "categories",
        "label": { "fr": "Catégories" },
        "type": "filters",
        "field": "type",
        "options": [
          { "id": "orga", "label": { "fr": "Associations" } }
        ]
      },
      {
        "id": "zones",
        "label": { "fr": "Zone" },
        "type": "scopeList",
        "config": { "countryCode": ["RE"], "level": ["1"] }
      },
      {
        "id": "reseauxRegionaux",
        "label": { "fr": "Réseaux régionaux" },
        "type": "entityList",
        "filterType": "sourceKey",
        "baseParams": { "defaultTypes": ["organizations"], "costumSlug": "mon-reseau" }
      }
    ],
    "filtersByAnswers": {
      "thematique": {
        "label": { "fr": "Thématique" },
        "forms": "monFormId",
        "path": "thematique",
        "filterTarget": "linkedElements"
      }
    },
    "filtersByPath": {
      "reseauxThematiques": {
        "label": { "fr": "Réseaux thématiques" },
        "thematicPath": "reseaux.thematiques"
      }
    }
  }
}
```

Les filtres `scopeList` chargent les zones géographiques via `useSearchZoneQuery`. Les `filtersByAnswers` chargent les options depuis les réponses CoForm via `useFiltersByAnswersQuery`. Les `filtersByPath` chargent les options via `useFiltersByPathQuery` (`coformFilterByPath`). Les `entityList` peuplent leurs options dynamiquement via `useFilterEntitiesQuery`.

**`filterTarget` — sur quel document porte la sélection** (clé des groupes `filtersByAnswers` **et** `filtersByPath`, `schema.ts:125` / `schema.ts:158`) : `"linkedElements"` (défaut historique) filtre les éléments **LIÉS** aux réponses — `_id: {$in: orgaNameArray}`, le cas `/lieux` de l'exemple ci-dessus ; `"answers"` filtre les **RÉPONSES elles-mêmes**, par un prédicat sur le chemin déclaré (`path` / `thematicPath`), pour une liste sœur en `baseParams.defaultTypes: ["answers"]` (`/creneaux` de `maison-sport-sante-la-tampon`) ; `"parentId"` filtre des documents **RATTACHÉS** aux éléments liés — `parentId: {$in: orgaNameArray}` (facette thématique de `coform-resource-directory`, ressources rattachées à leur lieu porteur) :

```json
"filtersByAnswers": {
  "ald": {
    "label": { "fr": "Affection longue durée (ALD)" },
    "forms": "6a85af345d898a57cb49f029",
    "path": "associationEkilibre…_0.multiCheckboxPlusassociationEkilibre…ald",
    "filterTarget": "answers"
  }
}
```

> ⚠️ Poser une facette sur une liste d'`answers` **sans** cette clé est une panne **SILENCIEUSE** : le groupe s'affiche avec ses options, se coche, et **vide la liste**. Le défaut `linkedElements` vit dans le **code** (la config n'est jamais parsée par Zod au runtime) → la clé doit être écrite explicitement. Prédicat émis, table « type d'input → prédicat », piège du libellé à point et gardes preflight : [§answerFilterClause](#answerfilterclause--filtrer-une-liste-danswers-filtertarget).

`FiltersSection` utilise `computeFiltersFromUrl` pour lire les query params d'URL et appliquer les filtres correspondants au montage et à chaque changement d'URL — la même logique que `usePageFiltersUrlSync` (source unique).

`FiltersSection` lit également `?search=` pour reporter la recherche texte dans son champ local quand on arrive depuis un lien.

**Synchro URL bidirectionnelle.** Au-delà de la lecture, `FiltersSection` écrit aussi l'URL au clic (miroir en `replace`, le `PageFiltersContext` reste la source) via `computeUrlFromFilters` (inverse exact de `computeFiltersFromUrl`). Tous les types de filtres de la sidebar sont couverts dans les deux sens : recherche texte (`?search=`), groupes « tag » (`selectedFilters`), `entityList` / `scopeList` / `searchTargets`, groupes « champ » (`group.field`), `dateRange` et `filtersByAnswers`-`filtersByPath` (`searchByFields`) — couverture détaillée et format de chaque param en [§computeUrlFromFilters](#computeurlfromfilters). Résultat : un clic produit un permalien partageable et le bouton retour restaure l'état précédent.

Trois garde-fous évitent toute boucle avec l'effet de lecture (continu) :
- **echo guard** (`lastSyncedSearch`) — l'effet de lecture ignore les écritures que la section vient elle-même de faire ;
- **`urlHydrated`** — l'écriture ne démarre qu'après la 1ʳᵉ lecture, sinon l'état vide du montage effacerait un deep-link `?reseauxRegionaux=…` avant son hydratation ;
- **options non chargées** (entités / zones / CoForm en vol) — le param correspondant est préservé, jamais effacé.

> Note : `scopeList` (pays / régions) range sa sélection dans `searchByFields` (encodage zone → `locality`). La lecture URL le reconstruit à l'identique du clic ; auparavant elle le rangeait par erreur dans `selectedFilters`, ce qui l'envoyait comme **tag** au lieu d'un filtre de localité.

### `searchHeader` — header de filtres horizontal

Section bandeau de filtres **horizontal** (variante de `FiltersSection` présentée en haut de page). Même `PageFiltersContext` — peut cohabiter avec `SearchProStatic` dans le même provider. Alias rétro-compat : `searchHeader` (9 configs existantes, même composant `SearchHeaderSection.tsx`).

**Schéma** (`SearchHeaderSectionSchema`, type : `searchHeader`) — props :

| Prop | Type | Défaut | Description |
|------|------|--------|-------------|
| `headline` | LocalizedString | — | Titre principal `h1` |
| `headlineFromFilter` | string | — | `id` d'un `dropdownFilters` dont la **valeur sélectionnée remplace** le `headline` (qui reste le repli quand rien n'est sélectionné). Pour une page dont l'identité EST ce filtre (`/theme?theme=…`, `/public/*?public=…`). Le filtre visé est cherché dans la liste **complète**, donc il peut être `hidden` ; plusieurs valeurs sont jointes par « · », **dans l'ordre des options** (pas des clics), et une valeur dont l'option n'existe plus est ignorée. Logique pure : `lib/headlineFromFilter.ts`. ⚠️ Le titre devient le **libellé de l'option** : il doit donc être traduit dans toutes les locales déclarées, sans quoi le `h1` diverge du `<title>` |
| `subhead` | LocalizedString | — | Sous-titre |
| `headlineClassName` | string | `"text-foreground"` | Override classe couleur du `h1`. Utile sur fonds sombres fixes (`bg-ocean-gradient`) : `"text-white dark:text-foreground"` |
| `subheadClassName` | string | `"text-foreground"` | Override classe couleur du sous-titre. Mettre `""` pour hériter sans forcer `text-foreground` |
| `filtersClassName` | string | `"flex flex-col lg:flex-row lg:items-center"` | Override du conteneur flex de la rangée filtres (texte + dropdowns). Ex. : `"flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:justify-center"` |
| `types` | `Array<{id, label}>` | — | Onglets/badges de type d'entité (bascule `selectedFilters.type`) |
| `dropdownFilters` | `TitleWithFiltersDropdownSchema[]` | — | Dropdowns de filtres multi-sélection. `match: "token"` pour un champ multi-valeurs, `options[].values` pour une option qui interroge plusieurs valeurs (cf. « Champs multi-valeurs » et « Option à plusieurs valeurs » plus bas) |
| `slotFilter` | `SlotFilterSchema` | — | Filtre « créneau » : retire les ressources réservées sur une plage horaire, des jours de la semaine et une période facultative (cf. « Filtre créneau » ci-dessous) |
| `usageFilter` | `UsageFilterSchema` | — | Filtre « statut d'ouverture » : ouvert, non ouvert, sans planning, d'après la mesure d'usage (cf. « Filtre statut d'ouverture » ci-dessous) |
| `reservationFilters` | `ReservationFiltersSchema` | — | Filtres d'un annuaire tirés des réservations : activité, équipement, jour de pratique, créneaux (cf. « Filtres d'un annuaire tirés des réservations » ci-dessous) |
| `buttons` | `ActionButtonSchema[]` | — | Boutons d'action (modal, lien, rejoindre…) via `ActionButtonGroup` |
| `showSearch` | boolean | — | Afficher le champ de recherche texte (lié au `PageFiltersContext.searchQuery`) |
| `searchPlaceholder` | LocalizedString | — | Placeholder du champ de recherche |

**Filtre en boutons (`dropdownFilters[].display: "buttons"`, opt-in)** : le filtre sort de la barre et de la Sheet mobile pour une **rangée de boutons à choix unique** sous la barre, visible à toutes les largeurs — « Tous » (`allLabel`, sinon « Tous ») puis une entrée par option. Le bouton pressé (`aria-pressed`) tient lieu de pastille : le filtre n'entre ni dans `activeFilterTags` ni dans le compteur, mais « Réinitialiser » l'efface comme les autres. Pour 2 à 4 options (ex. « Acteurs / Projets » sur `field: "collection"`). Sans `display` (défaut `"dropdown"` côté code), rendu historique inchangé. Logique pure : `partitionDropdownFilters` et `buttonFilterChoices` (`lib/dropdownFilters.ts`).

**Comportement mobile des `dropdownFilters`** : sur mobile (`lg:hidden`), les dropdowns sont regroupés derrière un unique bouton `SlidersHorizontal` qui ouvre une `Sheet` latérale du bas (`side="bottom"`). La Sheet affiche tous les dropdowns en liste, un badge avec le compteur de filtres actifs, un bouton « Réinitialiser » (si filtres actifs) et un bouton « Voir les résultats » (SheetClose). Sur desktop (`lg:flex`), les dropdowns s'affichent inline dans la barre. Le compteur `activeFilterCount` compte les valeurs sélectionnées (autant que de pastilles). Le filtre créneau (`slotFilter`) partage tout cela : même rangée, même Sheet, même compteur (1 quand il est appliqué), même réinitialisation.

```json
{
  "type": "searchHeader",
  "id": "header-equipements",
  "props": {
    "headline": { "fr": "Équipements sportifs" },
    "headlineClassName": "text-white dark:text-foreground",
    "subheadClassName": "",
    "showSearch": true,
    "searchPlaceholder": { "fr": "Rechercher un équipement..." },
    "filtersClassName": "flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:justify-center",
    "dropdownFilters": [
      {
        "id": "equip_type_name",
        "label": { "fr": "Type d'équipement" },
        "allLabel": { "fr": "Tous les types" },
        "field": "equip_type_name",
        "options": [
          { "id": "terrain-football", "label": { "fr": "Terrain de football" } }
        ]
      }
    ]
  }
}
```

#### Filtre créneau — `slotFilter`

Retire de la liste les ressources **réservées** sur un créneau hebdomadaire : une plage horaire, des jours de la semaine et, au besoin, une période — la forme même d'une réservation. Les réservations sont les réponses d'un formulaire CoForm — des créneaux hebdomadaires valables sur une période, le modèle de la section réservations de la fiche (cf. [« Liens croisés équipement ↔ organisation usagère »](#liens-croisés-équipement--organisation-usagère)). On cherche donc comme on réserve : « chaque lundi et chaque jeudi de 15 h à 18 h, du 17/08/2026 au 12/08/2027 ». Une ressource sans réservation enregistrée reste dans la liste.

```json
"slotFilter": {
  "id": "creneau",
  "label": { "fr": "Créneau disponible", "en": "Available slot" },
  "reservations": {
    "form": "<ObjectId du formulaire>",
    "step": "<clé d'étape>",
    "fields": { "finder": "…", "user": "…", "activity": "…", "slots": "…", "periodStart": "…", "periodEnd": "…" }
  },
  "amplitude": { "startHour": 8, "endHour": 22 }
}
```

Chaque borne horaire se choisit en deux listes, l'heure puis la minute au quart d'heure (`SLOT_QUARTERS` : 00, 15, 30, 45) ; sans heure, pas de borne. Une minute venue d'un lien plus ancien (17 h 10) reste proposée telle quelle (`minuteOptions`).

| Saisie | Créneau vérifié |
|---|---|
| heures + jours | la plage, **chacun** des jours choisis : une réservation sur l'un d'eux suffit à exclure |
| aucun jour | les 7 jours de la semaine |
| début seul | du début jusqu'à `amplitude.endHour` (22 h par défaut) |
| fin seule | de `amplitude.startHour` (8 h par défaut) jusqu'à la fin |
| aucune heure | toute l'amplitude |
| période (facultative) | bornes incluses ; début absent → aujourd'hui, fin absente → sans limite. Sans période, une réservation **terminée** ne gêne donc plus, une réservation **à venir** gêne déjà |
| période de moins d'une semaine | seuls les jours qu'elle contient (le 14/11 seul : un samedi) |

Une borne horaire hors de l'amplitude l'emporte sur elle (un début à 22 h 30 vaut jusqu'à minuit). Le formulaire refuse — et l'URL ignore — des heures inversées, une période qui finit avant son début (aujourd'hui s'il est vide) ou qui ne contient aucun des jours choisis. Le bouton affiche les jours et la plage **résolus** (« Lun, Jeu · 15:00–18:00 », « Tous les jours · 14:00–22:00 ») : la règle se lit à l'écran. La pastille y ajoute la période saisie, dans la formulation des fiches (`formatReservationPeriod` : « Du 17 août 2026 au 12 août 2027 »).

**Mécanique** — glue `hooks/useSlotFilter.ts`, logique pure `lib/slotFilter.ts` :

- **occupé** = une réservation dont un créneau chevauche la plage **l'un des jours cherchés**, sur une **période** — celle du créneau, sinon celle de la réservation — qui recouvre celle de la recherche. C'est la détection de conflit de la prise de réservation (`reservationConflicts`), le créneau cherché tenant lieu de réservation envisagée (un créneau par jour), avec ses règles : bornes de période incluses, créneaux semi-ouverts (18 h–20 h ne gêne pas 20 h–21 h) ;
- l'entrée publiée dans `searchByFields`, sous la clé `${id}:${valeur d'URL}`, porte les ressources occupées en `type: "exclude"` (`EXCLUDE_TYPE`), que `searchByFieldsToQuery` traduit en `{ _id: { $nin } }`. Le filtre se combine donc en ET avec les autres, et la liste, son compteur, la carte, l'observatoire intégré et l'export CSV le suivent sans le connaître. Les identifiants sont gardés au format ObjectId : le backend convertit chaque valeur de `_id.$nin` (`SearchNew`) et échouerait sur une valeur malformée ;
- **URL** : `?<id>=<jours>_<heures>_<période>`, chaque partie facultative, les vides de fin omis — `monday.thursday_15h00-18h00`, `_18h00-20h00` (tous les jours), `monday_15h00-` (début seul), `monday.thursday_15h00-18h00_2026-08-17-2027-08-12`, `__-2027-08-12` (période seule). La date du jour n'y figure jamais : un lien partagé sans période se lit « à partir d'aujourd'hui » chez qui l'ouvre. Le créneau demandé se lit dans l'URL : choix, lien partagé, retour arrière et réinitialisation du bandeau (qui retire le param dans sa mutation unique) passent tous par elle ;
- **réservations chargées à la demande** — ouverture du filtre ou créneau dans l'URL —, toutes celles du formulaire qui pointent une ressource, rattachées à une organisation ou non (`useSlotReservationsQuery`, plafond 5 000, cache 5 min). Tant qu'elles manquent, le bouton affiche l'attente et aucune pastille ne paraît : le filtre n'est publié qu'une fois réellement appliqué ;
- **rendu serveur** : comme les autres filtres d'URL du bandeau, le créneau ne s'applique qu'à l'hydratation — la page servie est complète.

**Limites** : l'occupation est celle des réservations **enregistrées** — « libre » veut dire « aucune réservation connue », pas « équipement ouvert » (aucun horaire d'ouverture n'existe en base, comme pour `reservations.booking`). Comme pour la prise de réservation, les jours d'une réservation ne sont pas confrontés aux dates de SA période : une réservation de moins d'une semaine gêne tous ses jours. Le premier chargement suit le nombre de réservations du formulaire : `answerslist` joint à chaque réponse son usager, ses documents et ses commentaires.

### `coform-resource-directory` — annuaire à plat de ressources CoForm

Section **autonome** (elle monte son propre `PageFiltersProvider`, ne se pose
pas dans un `gridLayout`) : un annuaire des **ressources d'un tiers-lieu**
— coworking / salle de réunion / hébergement — avec une facette « type » et une
facette « prix » à gauche, la grille de résultats à droite. **Une carte par
réponse CoForm**, SAUF pour les salles de réunion où l'endpoint **éclate** chaque
réponse en **une carte par salle** (cf. plus bas).

Portage config-agnostique de `Navigator::getRessourceTL` (costum
`franceTierslieux`), consommé via le **variant SDK dédié `navigator-tl-ressource`**
(`/costum/navigator/getsressourcetl`) : un `SearchNew::globalAutoComplete` suivi
d'un post-traitement **serveur** — résolution du tiers-lieu **porteur** depuis
l'input « finder » de la réponse, remontée de son adresse/image/géo/email, garde
région, filtre prix, filtre « porté par », éclatement des salles, `documents`
attachés. La section ne refait côté client qu'un appel groupé
(`useResourceParentsQuery`) pour le **`slug`** du lieu (non remonté par l'endpoint,
nécessaire au lien « Voir le tiers-lieu »). Divergence assumée avec
`searchProStatic` (règle 9 des bonnes pratiques) : liste d'`answers` +
jointure sur le lieu porteur + garde région + éclatement, pour quoi
`searchProStatic` n'offre aucun point d'accroche.

| Prop | Type | Rôle |
|------|------|------|
| `resourceTypes` | `Array<{ id, kind, formId, stepPrefix, label, linkSuffix?, descriptionSuffix?, servicesSuffix?, detailSuffixes? }>` (≥ 1) | Un type = une option de facette **et** un formulaire. `kind` ∈ `coworking\|meeting\|accommodation` → pilote la capacité/tarif (cf. `helpers/servicePricingAnswers`). Suffixes PROPRES au formulaire : `linkSuffix` = URL de réservation (`linkPath`), `descriptionSuffix` = « À propos » (meeting `miolbscdcrucb5a8uuq`, hébergement `miq88plgleoln5tmc7b`), `servicesSuffix` = « Services proposés » `string[]` (hébergement `miq86g5vaw1kavrapkb`) |
| `finderSuffix` | string | Suffixe de l'input « finder » (tiers-lieu porteur), **commun** aux formulaires copie. Ex. `miem3epsztzcm9dgim` |
| `fieldSuffixes` | `{ name?, equipments?, area?, bookingUrl? }` | Suffixes d'inputs COMMUNS. `name` (`mieg4k7yxrito5j9e6`) = titre coworking/hébergement (repli → « Espace de coworking » / « Hébergement »). Pour une salle éclatée, le titre = `serverData.roomName` (colonne 0 du tableau des salles) — repli « Salle de réunion ». `area` (`mieg4k7zslc8awrql2`) = surface (détail) |
| `scope.addressLevel1` | string | Garde géo : ne garde que les ressources dont le **lieu porteur** est dans cette zone (`address.level1`). Passé dans `defaultFilters["address.level1"]` → l'endpoint `getsressourcetl` **filtre côté serveur** (il retire la clé du payload puis post-filtre sur le lieu porteur). Scroll infini natif conservé |
| `costumSlug` / `contextId` / `contextType` | string | Périmètre costum (comme le payload legacy) |
| `columns` | `{ sm?, md?, lg?, xl? }` | Grille de résultats (déf. `1/2/3`) |
| `customHeader` | `{ title?, linkText?, linkHref? }` | En-tête : titre à gauche et bouton de lien vers la page complète à droite |
| `limit` | entier ≥ 1 | Nombre maximal de cartes affichées ; borne aussi la requête initiale et désactive le scroll infini. La limite s'applique après l'éclatement des salles |
| `showFilters` | boolean (défaut `true`) | `false` masque les facettes type/prix et désactive le filtre par lieu porteur piloté depuis les cartes ; le type se lit alors dans l'URL de la page (`?resourceType=<id>,…`, posé par les boutons `ctaButtons[].filters` d'un `hero-search`) et filtre la **requête** (formulaires du type seulement, `narrowResourceTypes` ; id inconnu → tous les types, et la liste n'est PAS refiltrée côté navigateur sur l'URL) — avec `limit`, un filtre côté navigateur ne verrait que les N ressources chargées |
| `priceFilters` | boolean (défaut `true`) | `false` retire les 3 groupes prix |
| `thematicFilter` | `{ label, thematicPath, finderPath }` | Facette « réseaux thématiques » du lieu porteur (même réglage que `filtersByPath` de la section `filters`). Absente : pas de facette |
| `typologyFilter` | `{ label, options: [{ id, label, name }] }` | Facette « typologies » du lieu porteur : mêmes options que le groupe `typologies` de `/lieux` (`name` = tag de l'organisation), groupe d'id `typologies` donc même `?typologies=`. Absente : pas de facette |
| `capacityFilter` | boolean (défaut `false`) | Facette « Capacité d'accueil » (`1-10` / `10-30` / `30-50` / `50-`) |
| `regionFilter` | `{ label, countryCode, level }` | Facette de zone (`scopeList`, ex. `level: ["3"]` = régions) sur l'adresse du lieu porteur. Absente : pas de facette |
| `searchFilter` | boolean (défaut `false`) | Champ de recherche texte dans la colonne de filtres (`?search=`, donc relu depuis un lien, ex. `hero-search.searchHref`) : nom du service, nom du lieu porteur, ville, code postal — **CÔTÉ CLIENT**, sans accents ni casse, tous les mots requis |
| `showMap` | boolean (défaut `false`) | Bascule Liste / Carte (`SearchMapWrapper` en `lazy` vite-preload) : **un repère par lieu** : chaque service est placé à sa position, sinon à celle de son lieu porteur, sinon à celle d'un service du même lieu (`resolveServicePoints`), puis les services d'un même LIEU PORTEUR sont regroupés sous un seul repère, placé à la position du lieu si elle est connue, sinon à celle de son premier service (`groupServicesByPlace` ; service sans lieu : regroupé par point exact) — deux lieux au même point restent deux repères. Popup `map.popup.type: "resource-place"` (`MapPopupResourcePlace`) = nom et adresse du lieu, nombre de services, liste défilante des services (nom, type) ; chacun ouvre sa fiche (`onOpenItem`, même détail que la liste). Au clic, la carte descend le repère vers son bas pour que la liste tienne dans le cadre. Sous la carte, le nombre de services sans aucune position (lieu non géolocalisé). Ignoré sans `showFilters` |

Le chargement (requête, lecture, lieux porteurs) vit dans `hooks/useResourceDirectoryItems.ts`
(`buildResourceDirectoryBaseParams`), partagé avec les suggestions de services du `hero-search`
(`useServiceSuggestions`). Champ de recherche : texte d'aide « Lieu, ville, code postal… »
(`FiltersSection.searchPlaceholder`, option du panneau de filtres, défaut « Rechercher par nom… »).

Les lieux porteurs sont lus pour **toutes** les ressources chargées (filtre de zone, recherche sur leur
nom et leur ville). Logique pure dans `lib/resourceDirectorySearch.ts`
(`matchesResourceSearch`, `resolveServicePoints`, `groupServicesByPlace`, et `resourceDisplayName`, le nom
affiché d'une ressource partagé par la carte, l'aperçu, la recherche et la vue carte).

Le filtre Mongo FIXE (`buildResourceDirectoryFilters`) émet `form.$in` + un `$or`
en **forme MAP** (`{ "answers.<step>.finder…": { "$exists": true }, … }`) — **pas
un tableau** : `SearchNew::searchFilters` lit `$or` comme une map `champ→op`, et
la forme tableau Mongo standard fait un **HTTP 500** sur le backend legacy
(cf. [§mongoFilters](#mongofilters--fusion-des-filtres-or)).

**Filtre « porté par » (serveur, piloté depuis les cartes)** : le clic sur
« Porté par {tiers-lieu} » d'une carte pose `filters.parentId` (`{ $in: [id] }`,
post-filtré par `Navigator::getRessourceTL` sur les parents résolus), il n'ouvre
PAS le détail. Ce n'est pas une facette configurée : `CoformResourceDirectorySection`
tient l'état `activeParent` et le distribue aux cartes via
`ResourceDirectoryActionsProvider` ; une puce « Ressources portées par {nom} ✕ »
au-dessus de la grille le retire. La facette « type » (client) s'applique par-dessus.

**Facettes optionnelles** (ordre d'affichage : type, thématique ou typologies, capacité, zone, prix) :
- **`typologyFilter`** — groupe `typologies` sans `field` : sélection dans `selectedFilters.typologies`
  (noms d'options = tags), filtre **CÔTÉ CLIENT** sur les `tags` du lieu porteur (lus par
  `useResourceParentsQuery`) : un service passe si son lieu porte l'une des typologies cochées
  (`matchesTypologies`) ; lieu inconnu ou sans tag écarté dès qu'une typologie est cochée.
- **`thematicFilter`** — `filtersByPath` du panneau en `filterTarget: "parentId"` : chaque réseau
  thématique porte la liste de ses lieux membres, posée en **`parentId`** → filtre **CÔTÉ SERVEUR** ;
  croisée avec le lieu cliqué sur une carte (`parentIdsFilter`). Réseaux cochés lus dans
  `searchByFields` (`thematicParentIds`, entrées `parentId` — champ propre à cette cible) : un
  réseau sans lieu membre y garde son entrée `parentId: []`, que `searchByFieldsToQuery` sauterait. Lieu
  cliqué hors des réseaux cochés, ou réseau sans membre → **aucune requête** et liste vide : un
  `parentId.$in` vide est IGNORÉ par le backend (`$parentToFind != null`, et `[] != null` est faux
  en PHP), qui rendrait tout l'annuaire ;
- **`capacityFilter`** — **CÔTÉ CLIENT**, sur la statistique de la pastille (`model.stats[0]`) :
  fourchette de personnes (salle — une seule borne saisie, « à partir de 10 », vaut 10, comme la
  pastille), postes (coworking), chambres (hébergement, pas de nombre de
  personnes saisi) ; gardée si elle recoupe une tranche cochée, bornes incluses ; capacité inconnue
  exclue dès qu'une tranche est cochée ;
- **`regionFilter`** — groupe `scopeList` (zones chargées par `FiltersSection`) ; la sélection
  (`locality`) n'est PAS envoyée (une réponse n'a pas d'adresse) : filtre **CÔTÉ CLIENT** sur
  `address.level*` du lieu porteur — l'id coché est cherché parmi TOUTES les zones de l'adresse,
  quel qu'en soit le niveau (`addressZoneIds` : `level1`…`level5` et `localityId`, la commune — dans
  les DOM, une même zone sert de pays, de région et de département).
  Échec de chargement : message d'ERREUR dédié (`resourceDirectory.loadError`, ou
  `resourceDirectory.parentsError` quand une facette jugée sur le lieu porteur est active — zone,
  typologie ou texte saisi, `judgesOnParentPlace` — et que les lieux porteurs n'ont pas pu être lus)
  avec un bouton « Réessayer », jamais le « Aucun résultat » de la liste vide ; même facettes, lieux
  porteurs encore en cours de lecture → squelette de chargement. Les lieux porteurs sont donc lus pour TOUTES les ressources
  chargées, pas seulement celles affichées.

Groupes ouverts à l'arrivée : les deux premiers groupes RÉELLEMENT déclarés, dans cet ordre
(`defaultOpenFilterGroups` — jamais un groupe absent). Logique pure dans `lib/resourceDirectoryFilters.ts`.

**Quatre facettes par défaut** (`hideSearch: true` — pas de recherche texte). Un annuaire de
ressources est BORNÉ : la section charge l'ensemble (`indexStepList: 500`,
`defaultFields` inclut **`"form"`** — indispensable à l'éclatement serveur et au
routage du filtre prix), parse chaque résultat (`parseResourceDirectoryItem`),
puis :
- **`resourceType`** — groupe `filters` SANS `field` : options = les
  `resourceTypes` (`name` = `id`) → filtre **CÔTÉ CLIENT** sur `model.type.id`
  (`pageFilters.selectedFilters`). Le compteur reflète le nombre filtré ;
- **3 groupes prix** — **calqués sur Communecter** (`PRICE_FILTER_GROUPS` dans
  `lib/resourceDirectory.ts`), un par unité de tarif, chacun avec SES tranches :
  - `priceHourly` « Tarif à l'heure » : `0-20` / `20-50` / `50-100` / `100-`
  - `priceHalfDay` « Tarif à la demi-journée » : `0-50` / `50-100` / `100-200` / `200-`
  - `priceFullDay` « Tarif à la journée » : `0-100` / `100-200` / `200-400` / `400-`

  Groupes `filters` AVEC `field` (= le nom du champ backend). `searchByFields` est
  keyé par `option.name` : comme les tranches `50-100` / `100-200` reviennent
  entre groupes, `name` est **préfixé du field** (`"priceHourly:50-100"`) et
  `variants: ["50-100"]` porte la vraie valeur envoyée. `keepOptionOrder: true`
  (tranches croissantes). → `searchByFields` → `{ priceHourly: { $in: [...] }, … }`
  → filtre **CÔTÉ SERVEUR**. Le backend interprète chaque tranche `"min-max"`
  (côté vide = borne absente) en intervalle semi-ouvert `[min, max[`, applique le
  filtre par salle pour les salles de réunion, sur le chemin de prix du formulaire
  sinon. Deux unités cochées se combinent en **ET** (le backend teste chaque
  champ). Une réponse sans tarif dans une unité cochée sort → tout filtre prix
  horaire/journée écarte les hébergements (tarifiés à la nuitée).

**Éclatement « 1 salle = 1 réponse »** (serveur, formulaire salle de réunion
uniquement) : chaque ligne du tableau des salles (`roomPath`, ligne 0 = libellés)
devient une réponse `<answerId>.room<N>` portant `roomIndex` (1-based), `roomName`
(colonne 0), `parentAnswerId`, et le tableau réduit à `[libellés, laSalle]`. Comme
plusieurs cartes partagent alors le `_id` de l'answer source, la section **re-clé**
ses items en `<_id>-room<N>` (clés React + deep-link `?resource=` uniques) ; carte
et détail ne lisent que `serverData`. Une answer salle sans tableau n'est pas
éclatée (repli titre « Salle de réunion »).

**Variant SDK `navigator-tl-ressource`** → endpoint dédié
`/costum/navigator/getsressourcetl` (`Navigator::getRessourceTL`) : `globalautocomplete`
+ post-traitement serveur (tiers-lieu porteur résolu, adresse/geo/image/email
remontés, garde `address.level1`, filtres `parentId` / `price{Hourly,HalfDay,FullDay}`,
éclatement des salles, `documents` attachés). `answers` reste un **blob brut** keyé
par étape — surtout PAS `navigator-tl` (qui re-clé `answers` par les 3 form ids).
`fields` doit inclure `"form"` (routage éclatement + filtre prix côté serveur).

Cartes/détail : `card.type` / `preview.type` **`resource-directory`** (remplis
par la section, non destinés à être écrits à la main), qui lisent leur tranche
`list.resourceDirectory` et le contexte `ResourceParentsProvider`. La logique
pure est dans `lib/resourceDirectory.ts` (`parseResourceDirectoryItem`), testée
(`resourceDirectory.test.ts`).

**Photos** : documents de la réponse (`/upload/communecter/<folder>/<name>`) ou
images de la salle (colonne 8) sont des chemins **relatifs au backend**, que le SDK
ne rend pas absolus (ils ne passent par aucun champ image nommé, comme `docPath`).
`parseResourceDirectoryItem` les préfixe donc avec l'option **obligatoire**
`baseUrl` (`getBaseUrl()`, via `toBackendUrl`). Laissés relatifs, `/img` les
chercherait parmi les fichiers statiques du site → 404.

**La carte** (`CardResourceDirectory`) : image en **carrousel** partagé
(`ResourcePhotoCarousel`) — sur la carte il **défile seul** (4 s, pause au survol)
et **sans flèches** (`autoPlay controls="none"`), compteur conservé ; badge type en
overlay, nom, localité, ligne capacité + tarif « à partir de », pied « Porté par
{tiers-lieu} » : le NOM est un bouton qui pose le **filtre « porté par »** de la
section (`stopPropagation` — n'ouvre pas le détail), à côté du lien « Voir le
tiers-lieu » (profil). Hors section (pas de `ResourceDirectoryActionsProvider`), le
nom retombe en texte simple.

**Le détail** (`PreviewResourceDirectory`) rend le **même composant que le modal
« En savoir plus » d'un tiers-lieu** (`ProfilTiersLieuxAbout`) : `ResourceDetail`
(`components/preview/resource/`), `preview.width: "2xl"`. Carrousel `h-56` + **pastille de
capacité** en haut à droite → nom (`h3`, **pas d'étiquette de type**) + « Porté par
{tiers-lieu} » + localité (propres à l'annuaire) → **Tarifs** en pastilles (`{prix}€` +
suffixe `resourceDirectory.priceSuffix.*` — TOUS les tarifs non nuls) + pastille « Tarif
solidaire possible » → **Surface** (`area` commun, repli sur la colonne 1 de la salle) →
listes et textes du détail → boutons.

**Listes et textes du détail** — avec `resourceTypes[].detailSuffixes`, les MÊMES champs que
la fiche du lieu (`roomPath`/`coworkingPath`/`bedRoomPath` de `profile-about-tl`), dans le
même ordre et sous les mêmes libellés (`lib/resourceDetails.ts`, partagé avec la fiche) :
textes `tip` (Le petit truc en plus), `about` (À propos du lieu), `moreInfo` (Bon à savoir),
rendus en markdown/HTML sanitisé, puis listes `equipments`, `catering` (Restauration),
`services`, `roomType`. Sans `detailSuffixes` (rendu historique) : **À propos**
(`descriptionSuffix`, texte brut, sauts de ligne gardés) → **Équipements** (`fieldSuffixes.equipments`) → **Services
proposés** (`servicesSuffix`). ⚠️ `fieldSuffixes.equipments` est COMMUN aux 3 formulaires :
pour les salles de réunion il désigne en réalité la Restauration — d'où `detailSuffixes`.

**Bouton d'action** — trois cas : (a) `bookingUrl` présent → **« Réserver »**
(`https://` préfixé, `window.open`) ; (b) pas de `bookingUrl` mais un e-mail de
tiers-lieu connu (`model.parentEmail` = `serverData.email` remonté par le backend,
repli `parentEmails`) → **« Réserver par e-mail »** = un simple `<a href="mailto:…">`
vers l'adresse du tiers-lieu (objet pré-rempli `resourceDirectory.mailtoSubject`,
corps laissé au visiteur — **aucun formulaire, aucun envoi côté site**) ; (c) ni
l'un ni l'autre → pas de bouton d'action. Toujours **« Voir le tiers-lieu »** si
`slug`. Pas de section « Les salles » : l'éclatement serveur fait qu'un modal =
une salle, ses champs (capacité / surface / tarifs / solidaire) sont posés
directement dans le corps.

```json
{
  "type": "coform-resource-directory",
  "props": {
    "title": { "fr": "Annuaire des ressources tiers-lieux" },
    "costumSlug": "transiter",
    "contextId": "65df30c185682029fd7e42bf",
    "contextType": "organizations",
    "finderSuffix": "miem3epsztzcm9dgim",
    "fieldSuffixes": {
      "name": "mieg4k7yxrito5j9e6", "equipments": "mieg8j24m89gm99t5mi", "area": "mieg4k7zslc8awrql2"
    },
    "scope": { "addressLevel1": "58be4af494ef47df1d0ddbcc" },
    "resourceTypes": [
      { "id": "coworking", "kind": "coworking", "formId": "6925e2b05dd63b02ca70d6d9",
        "stepPrefix": "navigatorDesTierslieux25112025_209_0", "linkSuffix": "miq8118cmkh16zjwmt",
        "label": { "fr": "Coworking" } },
      { "id": "meeting-room", "kind": "meeting", "formId": "6925869ad76aaf6c5a2b2f8a",
        "stepPrefix": "navigatorDesTierslieux25112025_1436_0", "linkSuffix": "miq81uh4gat3vgbtgkj",
        "descriptionSuffix": "miolbscdcrucb5a8uuq", "label": { "fr": "Salle de réunion" } },
      { "id": "accommodation", "kind": "accommodation", "formId": "6925ee8ac537f8056114aec7",
        "stepPrefix": "navigatorDesTierslieux25112025_2059_0", "linkSuffix": "miq83c8getjt3lcz64f",
        "descriptionSuffix": "miq88plgleoln5tmc7b", "servicesSuffix": "miq86g5vaw1kavrapkb",
        "label": { "fr": "Hébergement" } }
    ]
  }
}
```

---

## Context et filtres page-scoped (`pageFilters.ts`)

`src/modules/search/contexts/pageFilters.ts` — state partagé entre plusieurs sections d'une page (ex : `<FiltersSection>` producteur → `<SearchProStatic>` consommateur).

Créé via `createPageActionsState` (cf. `src/lib/pageState/createPageActionsState.tsx`).

**API publique** :

```ts
// Hook principal (throw si hors Provider)
const {
  selectedFilters,     // Record<string, string[]>
  setSelectedFilters,
  searchQuery,         // string
  setSearchQuery,
  searchByFields,      // Record<string, SearchByFieldValue>
  setSearchByFields,
  filterNames,         // string[] — dérivé : toutes les valeurs de selectedFilters à plat
  clearFilters,
} = usePageFilters();

// Version optionnelle (null hors Provider)
const ctx = usePageFiltersOptional();

// Provider à monter autour des sections productrices + consommatrices
<PageFiltersProvider>
  <FiltersSection ... />
  <SearchProStatic ... />
</PageFiltersProvider>

// Alias compat : PageFiltersProvider = PageFilters.Provider
```

`SearchByFieldValue` : `{ field: string, type?: string, value: string[] | Record<string, unknown> }` — permet aux filtres sidebar de transmettre des critères de recherche structurés (scopeList, answers, sourceKey) aux composants search.

---

## Helpers purs partagés (`lib/`)

### buildSearchPayload

`src/modules/search/lib/buildSearchPayload.ts` — **source unique** de la transformation `baseParams → payload searchCostum`.

Réutilisé par :
- `useSearchQuery` (liste paginée pour `searchPro`/`searchProStatic`)
- `useAutocomplete` (suggestions du hero)

Garantit que l'autocomplete interroge le **même périmètre réseau** que la liste (mêmes `costumSlug`, `contextId`, `sourceKey`, `searchType`…).

```ts
export interface SearchBaseParamsInput {
  fediverse?: boolean;
  indexStepList?: number;
  indexStepMap?: number;
  defaultTypes?: SearchType[];
  defaultTags?: string[];
  defaultFilters?: Record<string, unknown>;
  defaultFields?: string[];
  defaultSortBy?: Record<string, 1 | -1>;
  searchBy?: string | string[];
  notSourceKey?: boolean | number;
  locality?: Record<string, { id: string; type: string; ... }>;
  // contextId, contextType, costumSlug, costumEditMode, sourceKey
  // lus via cast Record<string, unknown> (présents en config)
}

export interface BuildSearchPayloadOverrides {
  name: string;          // Texte recherché
  tags?: string[];       // Tags à plat (filtres cochés)
  type?: string[];       // searchType — undefined = retombe sur defaultTypes
  mapUsed?: boolean;
  graphUsed?: boolean;
  indexStep?: number;    // Override explicit de l'indexStep (autocomplete)
}

export function buildSearchPayload(
  baseParams: SearchBaseParamsInput,
  overrides: BuildSearchPayloadOverrides,
): Partial<GlobalAutocompleteCostumData>
```

`buildSearchPayload` et le type `SearchBaseParamsInput` sont exportés depuis le barrel `index.ts`.

### searchByFieldsToQuery

`src/modules/search/lib/searchByFieldsToQuery.ts` — traduit le `searchByFields` du `PageFilters` en les 4 morceaux de requête consommés par `searchCostum`.

**Source unique** réutilisée par `SearchProStatic` (liste) **et** `useAutocomplete` (suggestions) — garantit des filtres dynamiques identiques des deux côtés.

```ts
export function searchByFieldsToQuery(
  searchByFields: Record<string, SearchByFieldValue>,
): {
  filters: Record<string, Record<string, unknown>>;    // ex. { "_id": { "$in": [...] } }
  locality: Record<string, unknown>;                   // zones scopeList
  sourceKeys: string[];                                // entityList → sourceKey SDK
  searchTarget: SearchTargetQuery | null;              // { defaultTypes?, defaultFilters? } — HORS Mongo
}
```

`filters` est typé `Record<string, Record<string, unknown>>` (et non `…string[]`) parce qu'il porte aussi
des opérateurs de date (`$gt`/`$lte`) et la clé composée `$or` des facettes sur answers.

Règles de mapping (`searchByFieldsToQuery.ts:40-110`) :
- `type === "scopeList"` → `locality`
- `type === "sourceKey"` → `sourceKeys` (injecté dans `baseParams.sourceKey`)
- `type === "searchTarget"` → `searchTarget` — **pas un filtre Mongo** : porté à part (`defaultTypes` /
  `defaultFilters`), radio → au plus une entrée
- `type === "dateRange"` → `filters[field] = { $gt: start, $lte: end }` (bornes présentes seulement ;
  seul `$gt` est converti en date par le backend)
- `type === "answerPath"` (`ANSWER_PATH_TYPE`) → **pas d'écriture directe** : les valeurs sont regroupées
  par chemin de réponse, chaque groupe devient un `$or`, l'ensemble est composé en ET sous la clé unique
  `filters.$or = { $and: [...] }` (cf. [§answerFilterClause](#answerfilterclause--filtrer-une-liste-danswers-filtertarget)
  et [§mongoFilters](#mongofilters--fusion-des-filtres-or))
- autres → `filters[field] = { $in: value }` (merge des valeurs si le champ apparaît plusieurs fois)

### computeFiltersFromUrl

`src/modules/search/lib/computeFiltersFromUrl.ts` — traduit les query params d'URL en mutations de l'état `PageFilters`.

**Source unique** réutilisée par `FiltersSection` (UI `/lieux`) **et** `usePageFiltersUrlSync` (applicateur headless de la home) — garantit exactement les mêmes filtres produits dans les deux contextes… **à condition de passer le 4ᵉ paramètre** : sans `answerGroupConfs`, un deep-link pose un filtre `_id`/orgaNameArray là où le clic pose un prédicat de chemin (cf. `filterTarget` ci-dessous), et les deux divergent en silence. `FiltersSection` le construit en fusionnant `filtersByAnswers` + `filtersByPath` (`FiltersSection.tsx:199`) ; `usePageFiltersUrlSync` passe son `filtersByAnswers` (`usePageFiltersUrlSync.ts:47`).

```ts
export function computeFiltersFromUrl(
  searchParams: URLSearchParams,
  filterGroups: FilterGroupLike[],
  filterAnswerData: FilterAnswerDataLike,
  // Config des groupes « par réponses » indexée par id — défaut `null` (silencieux).
  answerGroupConfs: Record<string, AnswerGroupConf> | null = null,
): {
  applySelected: (prev: Record<string, string[]>) => Record<string, string[]>;
  applySearchFields: (prev: Record<string, SearchByFieldValue>) => Record<string, SearchByFieldValue>;
}
```

Logique de mapping des query params :
- Groupe `type === "entityList"` → `searchByFields` (type `sourceKey`)
- Groupe `type === "scopeList"` → `searchByFields` (type `scopeList`, encodage `{ id, type: level }` → `locality`)
- Groupe « tag » (options en config) → `selectedFilters[groupId]`
- Clé matchant une entrée `filterAnswerData` → `searchByFields[optionKey]`, via `answerToggleArgs`
  (`lib/answerFilterClause.ts:89`), **source unique partagée avec le clic** de `FiltersSection` :
  - groupe sans `filterTarget` ou `filterTarget: "linkedElements"` → `{ field: "_id", value: orgaNameArray }`
    (comportement historique, listes d'éléments liés type `/lieux`) ;
  - groupe `filterTarget: "parentId"` → `{ field: "parentId", value: orgaNameArray }` (documents
    rattachés aux éléments liés — annuaire des ressources) ;
  - groupe `filterTarget: "answers"` avec un `path`/`thematicPath` → `{ field: "answers.<path>",
    type: "answerPath", value: [libellé] }` (cf. [§answerFilterClause](#answerfilterclause--filtrer-une-liste-danswers-filtertarget)).

Les fonctions retournées sont des **fonctions de merge** (elles préservent les clés non gérées par les groupes déclarés) — sûres à passer directement à `setSelectedFilters` / `setSearchByFields`.

### computeUrlFromFilters

`src/modules/search/lib/computeUrlFromFilters.ts` — **inverse** de `computeFiltersFromUrl` : projette l'état `PageFilters` (selectedFilters + searchByFields + recherche texte) dans des query params, au même format que ceux qu'il lit. C'est le moteur du miroir URL écrit par `FiltersSection` au clic (cf. [§`filters`](#filters--sidebar-de-filtres-partagée)).

```ts
export function computeUrlFromFilters(
  current: URLSearchParams,
  selectedFilters: Record<string, string[]>,
  searchByFields: Record<string, SearchByFieldValue>,
  filterGroups: FilterGroupLike[],
  searchQuery?: string,
  filterAnswerData?: FilterAnswerDataLike,
): URLSearchParams
```

Couvre `?search=` (texte), groupes « tag » (`selectedFilters`), `entityList` / `scopeList` / `searchTargets` et groupes « champ » (`group.field`) — noms d'options présents dans `searchByFields` —, `dateRange` (CSV `start[,end]` sous l'id du groupe) et « par réponses » (clés d'options présentes dans `searchByFields`). Clone `current` → préserve les params hors filtres (pagination…) ; ne touche pas un param dont les options ne sont pas encore chargées. Round-trip et idempotence couverts par `computeUrlFromFilters.test.ts`.

**Encodage symétrique.** Chaque valeur est `encodeURIComponent`-ée avant d'être jointe par une virgule (`encodeValues`, `computeUrlFromFilters.ts:43-45`, appliqué aux trois écritures), en miroir du `split(",")` puis `decodeURIComponent` **par segment** de la lecture (`computeFiltersFromUrl.ts:129-132`). Sans lui, une valeur contenant elle-même une virgule (ex. « Collectivités (Département, Intercommunalité, Région, etc) », groupes `portage` de `relief` et `tiers-lieux`) était redécoupée, ne correspondait plus à aucune option, et le param disparaissait de l'URL — perte **partielle et silencieuse** en liste mixte : les valeurs sans virgule survivaient, l'autre non. Ce n'est pas une nouvelle convention : `dropdownFilters.ts` écrit déjà ainsi, avec sa lecture symétrique dans `SearchHeaderSection` ; et l'encodage est l'**identité** sur une valeur URL-safe (aucune URL déjà partagée ne cesse de fonctionner). ⚠ **Exception : le CSV `dateRange`** (`start,end`) n'est PAS encodé — son lecteur ne décode pas et la position de début vide (`,end`) est significative ; l'encoder ferait glisser la borne de fin en borne de début.

### answerFilterClause — filtrer une liste d'answers (filterTarget)

`src/modules/search/lib/answerFilterClause.ts` — décide du prédicat produit par une option cochée dans un groupe « par réponses » (`filtersByAnswers` / `filtersByPath`), selon ce que la liste affiche vraiment.

Ces deux familles de groupes ont été écrites pour `/lieux`, où l'élément listé (l'organisation) **n'est pas** le document qui porte la réponse : la sélection y part en `{ _id: { $in: orgaNameArray } }`. Sur une liste qui porte les **réponses elles-mêmes** (`baseParams.defaultTypes: ["answers"]` — cas `/creneaux` de `maison-sport-sante-la-tampon`), filtrer par `_id` d'organisation ne peut rien rendre : le prédicat doit porter sur le **chemin de la réponse**. C'est le seul rôle de `filterTarget`.

> ⚠️ **Panne SILENCIEUSE.** Un groupe posé sur une liste d'`answers` **sans** `filterTarget: "answers"` s'affiche normalement, avec ses options, se coche… et **vide la liste**. Aucune erreur, aucun log. Comme toute clé de config, `filterTarget` n'est **jamais** parsé par Zod au runtime : le défaut (`linkedElements`) vit dans le **code** — `answerGroupFieldPath` retourne `null` dès que `filterTarget !== "answers"` (`answerFilterClause.ts:45-50`) — la clé doit donc être écrite **explicitement** dans le JSON.

| Export | Rôle |
|---|---|
| `ANSWER_PATH_TYPE` (`"answerPath"`) | `type` posé dans `searchByFields` par un groupe ciblant les answers |
| `answerGroupFieldPath(conf)` | Chemin complet du champ (`answers.<path\|thematicPath>`), ou `null` si le groupe ne cible pas les answers / n'a pas de chemin |
| `answerFilterClause(fieldPath, value)` | Prédicat Mongo d'**une** valeur cochée (table ci-dessous), ou `null` si la valeur est inexprimable |
| `answerToggleArgs(conf, optionKey, option)` | `{field, value, fieldType}` — **source unique** du clic (`FiltersSection.tsx:860`) et de la lecture d'URL (`computeFiltersFromUrl.ts:234`) |

**Table « type d'input CoForm → prédicat »** (`answerFilterClause.ts:65-78`) — portage du legacy `answerDirectory.js` (`showGenPrevAnswers`, l. 1264-1290), même ordre de tests, même sémantique :

| Le chemin contient | Prédicat émis |
|---|---|
| `multiCheckboxPlus` | `{ "<chemin>.<libellé>": { "$exists": true } }` |
| `multiRadio` | `{ "<chemin>.value": "<libellé>" }` |
| `checkboxNew` / `radioNew` | chemin **amputé** du marqueur, libellé en valeur |
| *(aucun des précédents)* | `{ "<chemin>": "<libellé>" }` |

Pourquoi `$exists` sur une clé dotée et pas un `$in` : un `multiCheckboxPlus` stocke ses libellés en **CLÉS**, pas en valeurs (`[{"Obésité":{…}},{"Douleurs chroniques":{…}}]`) — un `$in` sur le chemin comparerait des objets et rendrait 0. Le test d'existence, lui, est **indexé** (index wildcard `answers.$**_1` → SUBPLAN + OR + IXSCAN).

> ⚠️ **Second piège, silencieux lui aussi : le libellé à POINT.** Un libellé de `multiCheckboxPlus` contenant un `.` (« Facilitateur.rice de Tiers-Lieux ») est **inexprimable** — le point deviendrait un niveau de chemin supplémentaire. `answerFilterClause` renvoie alors `null` et **aucun filtre n'est émis** (plutôt qu'un filtre mort) : simple `console.warn` en DEV côté appelant (`searchByFieldsToQuery.ts:102-106`). Les autres branches placent le libellé en VALEUR, où un point est inoffensif.

**Gardes** : `tests/preflight/answer-facets.test.ts` (règle 1 — `filterTarget: "answers"` sans chemin = no-op silencieux ; règle 2 — dans un `gridLayout`, si la liste sœur porte `defaultTypes: ["answers"]`, les groupes de la colonne de filtres DOIVENT cibler les answers) et `tests/preflight/answer-facet-labels.test.ts` (+ `scripts/answer-facet-labels.mjs`, qui va lire les libellés réels des formulaires).

### canonicalBaseParams

`src/modules/search/lib/canonicalBaseParams.ts` — normalise les `baseParams` (déterminisme de la queryKey, merge filters/locality dynamiques).

```ts
export function canonicalSearchProStaticBaseParams(
  baseParams: Record<string, unknown>,
  filters?: Record<string, unknown>,
  locality?: Record<string, unknown>,
): Record<string, unknown>
```

Les `defaultFilters` de la config et les `filters` dynamiques sont assemblés par **`mergeMongoFilters`** et non par un spread (`canonicalBaseParams.ts:30`) — voir juste en dessous.

### mongoFilters — fusion des filtres $or

`src/modules/search/lib/mongoFilters.ts` — `$or` est une clé **unique** de `defaultFilters`, revendiquée par deux écrivains : le périmètre déclaré en config (`config.prod.tiers-lieux.json` pose `defaultFilters.$or = {tags:{$in:["TiersLieux"]}}` sur les pages qui portent justement des groupes « par réponses ») et le réducteur `searchByFieldsToQuery` (facettes sur answers). Un simple `{...a, ...b}` fait gagner le dernier et **détruit silencieusement** le périmètre de l'autre.

| Export | Rôle |
|---|---|
| `orClausesOf(orValue)` | Normalise une valeur de `$or` en membres de `$and` combinables : forme composée `{$and:[…]}` → ses membres tels quels ; MAP legacy `{champ: op, …}` → une clause `{$or:[…]}` ; tableau → idem (**toléré en lecture seulement**) |
| `mergeMongoFilters(base, extra)` | `{...base, ...extra}` **sauf** `$or`, dont les deux côtés sont composés en ET (`{$and:[…]}`) |

Règles (`mongoFilters.ts:54-77`) : quand un **seul** côté porte un `$or`, sa forme est conservée **telle quelle** (les configs et groupes historiques émettent exactement le fil qu'ils émettaient déjà) ; un `$or` **vide** n'est jamais émis (c'est un 500 legacy, « $or must be a nonempty array ») ; la forme **TABLEAU** `$or: [clause, …]` ne doit jamais être émise (500 legacy — cf. §Pièges connus n°12c).

La forme composée `$or: { $and: [ {$or:[…]}, {$or:[…]} ] }` (ET de OU) est mesurée conforme sur les **deux** backends (legacy 5080 et Node 5099) : `SearchNew::searchFilters` (SearchNew.php:549-574) lit `$or` comme une MAP `champ => opérateur` et recopie la valeur **brute**, donc un `$and` niché y passe intact ; `addQuery` empile ensuite chaque clé sous `$and[]` (cf. §Pièges connus n°12d).

### expandCostumSubType — sous-types de costum (clé sucre `costumSubType`)

`src/modules/search/lib/costumSubType.ts` — une entité appartient au sous-type S du costum C si
elle est **native** (créée par le form : elle matche son `identity`) OU **annotée**
(`reference.costumTypes.C == S`, posée au référencement admin, cf.
[30-module-admin](30-module-admin.md)). Pour ne pas dupliquer ce `$or` dans les configs, les
`baseParams` (pages ET sections admin `resource`) acceptent la clé sucre :

```jsonc
"baseParams": { "costumSubType": "financement", … }
```

expansée côté client en `defaultFilters.$or` **forme OBJET mono-champ** (la seule que le legacy
accepte — `SearchNew::searchFilters` construit `array($champ => $valeur)` par entrée) :

```jsonc
{ "$or": { "type": "financement", "reference.costumTypes.institutBleu": "financement" } }
```

- Le discriminant (`identity`) et la clé canonique (`subType`) vivent UNE fois, dans la
  déclaration du form (`costumForms.<id>`, cf. [28-module-formengine](28-module-formengine.md)) ;
- l'expansion est branchée dans `useSearchQuery` (queryKey + payload) ET `prefetchSearchResults`
  (SSR miroir) ; sans la clé, les baseParams ressortent à l'identique (même référence — aucune
  queryKey existante ne bouge) ;
- pas de fuite hors costum : le périmètre (`source.keys` OU `reference.costum`) est déjà appliqué
  en `$and` au-dessus par le serveur (`buildSourceKey`) ;
- `formsDeCollection`/`formDeSousType` (même fichier) résolvent les forms candidats d'une
  collection (costum du site prioritaire — même règle que `costumCreateKey`).

### schedules — regroupement des créneaux CoForm

`src/modules/search/lib/schedules.ts` (commits e293338 / 5d24b6b) — **factorisé** depuis `CardAnswer` et `PreviewCoformAnswer` (logique dupliquée).

`groupSchedules(scheduleRaw)` regroupe les créneaux horaires d'une réponse CoForm (`{ day, startHour, startMinute, endHour, endMinute }`) par **jour**, sur une **clé canonique** (anglais minuscule = clé i18n `days.<key>`) et **triés Lundi → Dimanche** (l'ancienne version regroupait sur le libellé français et affichait les jours dans l'ordre brut de la donnée — bug). Le libellé d'affichage reste à l'i18n via `t("days." + dayKey)`.

```ts
export const DAY_KEYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
export interface DaySchedule { dayKey: DayKey; times: string[]; }
export function groupSchedules(scheduleRaw: unknown): DaySchedule[]
```

### coformAnswer — parser partagé carte + détail

`src/modules/search/lib/coformAnswer.ts` (commits e293338 / 5d24b6b) — **parser partagé** par `CardAnswer` (carte) ET `PreviewCoformAnswer` (détail), qui dupliquaient les types, le statut, les IDs de champs et l'extraction.

`parseCoformAnswer(serverData, { slug?, fields? })` normalise une réponse CoForm `serverData` en objet typé `CoformAnswer` (titre, description, type, statut, structure, adresse, horaires via `groupSchedules`, bénéficiaires, installation…). Le mapping rôle → suffixe de champ CoForm est `DEFAULT_COFORM_FIELDS`, **surchargeable** par appelant via l'option `fields` (ex. `list.preview.fields`). Le repli de slug est centralisé (`slug ?? "sportSanteBienetre"`).

`normalizeStatus(raw)` ramène le statut brut à `Valide` / `En attente` / `En cours` / `Refuse` (orthographes legacy comprises, ex. « Réfusé ») ; un statut **absent ou inconnu** vaut **« En attente »** — la règle serveur (`STATUS_DEFAULT`) : une réponse tout juste déposée n'en a pas, elle n'est pas publiée. Les listes publiques filtrent « Validé » côté serveur et ne voient jamais ce repli ; les vues de gestion (onglet profil « Structures », modération) doivent dire « En attente », pas « Validé » (c'était le repli d'avant). `statusKey(status)` donne la clé stable (`validated`/`pending`/`inProgress`/`refused`) des libellés `coformAnswer.status.*` — la carte et le détail affichent ce libellé normalisé, jamais la valeur brute.

`getStatusStyle(status)` retourne les classes du badge de statut : chaque fond (`bg-badge-valid`/`-waiting`/`-in-progress`/`-refused`) avec **son** encre (`text-success-foreground`, `text-warning-foreground`, `text-primary-foreground`, `text-destructive-foreground`) — `text-primary-foreground` partout donnait 1,85:1 à « En attente » en thème clair sur SSBE.

`normalizeTypeLabel(rawType)` abrège le type d'activité en lisant le **suffixe** du libellé, déjà porté par le formulaire (« Sport santé sans label - SSsL » → `SSsL`), reconnu par sa forme `SS` + minuscule + majuscule — tout type présent ou futur est abrégé sans liste à tenir dans le code. L'abréviation sert aussi de **classe CSS** de la carte (`CardAnswer` : `ssso-card`, `sspt-card`, `sssl-card`, ciblées par le `customCSS` du site) : un nouveau type n'a besoin que de sa règle CSS. Un suffixe d'une autre forme (« Activité - Natation ») laisse le libellé intact.

```ts
export type ActivityStatus = "Valide" | "En attente" | "En cours" | "Refuse";
export const DEFAULT_COFORM_FIELDS: Record<string, string>; // surchargeable via list.preview.fields
export function parseCoformAnswer(serverData: Record<string, unknown>, opts?: ParseCoformOptions): CoformAnswer
export function getStatusStyle(status: ActivityStatus): string
```

---

## Hooks

### useSearchQuery

Hook principal de chargement des résultats via `entity.searchCostum()` (infinite scroll).

```ts
const {
  transformedResults, // SearchEntity[] normalisés
  isLoading,
  isPending,
  isFetchingNextPage,
  hasCount,
  lastItemRef,        // Ref pour infinite scroll
  totalCount,
  error,
  refetch,
} = useSearchQuery(params);
```

`params` : `UseSearchQueryParams` (queryKeyPrefix, searchText, searchTags, searchType, mapUsed, graphUsed, variant, baseParams). Utilise désormais `buildSearchPayload` pour construire le payload — le `console.log` de debug et la construction inline ont été retirés.

### useAutocomplete

`src/modules/search/hooks/useAutocomplete.ts` — suggestions de recherche texte. Précédemment dans `src/hooks/`, **déplacé dans le module** lors du refactoring.

```ts
const { suggestions, isLoading, error } = useAutocomplete(query, {
  baseParams,    // Même périmètre réseau que le searchProStatic de la page
  variant,       // Même variant SDK que la liste ("navigator-tl", etc.)
  tags,          // Tags de filtres actifs — appliqués comme la liste
  indexMax,      // Nombre de suggestions (défaut: 30)
  debounceMs,    // Délai de debounce (défaut: 300)
  minChars,      // Caractères minimum (défaut: 2)
});
```

Construit son payload via `buildSearchPayload(baseParams, { name, type, tags, indexStep })` — **exactement le même périmètre** que `useSearchQuery`. Avant ce refactoring, l'autocomplete faisait un `searchCostum` global non scopé (sans `costumSlug`/`contextId`/`sourceKey`).

Exporté depuis le barrel `index.ts`.

### usePageFiltersUrlSync

`src/modules/search/hooks/usePageFiltersUrlSync.ts` — applicateur de filtres **headless** (sans UI).

Permet à une section hero de la home de filtrer **exactement comme `/lieux`** en lisant les query params de l'URL et en publiant l'état `PageFilters` — sans aucun composant de filtre visible.

```ts
usePageFiltersUrlSync({
  id?: string;                          // Seed de la queryKey filtersByAnswers
  filterGroups?: FilterGroupLike[];     // Groupes de filtres statiques (typologies…)
  filtersByAnswers?: Record<string, unknown>; // Filtres form-based (services…)
});
```

Fonctionnement :
1. Lit `useSearchParams()` pour détecter les changements d'URL
2. Résout `filtersByAnswers` via `useFiltersByAnswersQuery` avec la queryKey `filters-answers-${id}` — **alignée sur la convention du prefetch SSR** (`findFiltersSections`), donc le cache SSR est consommé sans refetch
3. Appelle `computeFiltersFromUrl` (même logique que `FiltersSection`)
4. Publie via `setSelectedFilters(applySelected)` + `setSearchByFields(applySearchFields)` dans le `PageFiltersContext` courant

Ne fait rien si `usePageFiltersOptional()` retourne `null` (hors Provider).

### useSearchFilters

Gestion de l'état local des filtres (pour `SearchPro` qui synchronise avec l'URL). Retourne `{ filters, setFilter, clearFilters, toggleFilter }`.

### useFiltersByAnswersQuery

Charge les options de filtres dérivées des réponses CoForm via `entity.coformFiltersSearch()`.

```ts
const { data, isLoading, error } = useFiltersByAnswersQuery(
  queryId,     // string — identifiant unique pour la queryKey
  options,     // FiltersByAnswersOptions — map des filtres à récupérer
               //   { [key]: { id, label, forms?, path?, finderPath?, filterTarget? } }
);
// data : Record<string, FilterAnswerType>
// FilterAnswerType : { label: LocalizedString, values: Record<string, {image, name, orgaNameArray}> }
```

**SSR-ready** : `filtersByAnswersQueryKey()` et `fetchFiltersByAnswers()` sont exportés séparément pour les prefetch SSR.

`filterTarget` n'agit **pas** sur cette requête (les options chargées sont les mêmes) : il décide du prédicat produit **au clic** et à la lecture d'URL — cf. [§answerFilterClause](#answerfilterclause--filtrer-une-liste-danswers-filtertarget). Idem pour `useFiltersByPathQuery`.

### useFiltersByPathQuery

`src/modules/search/hooks/useFiltersByPath.ts` — filtres par thématique CoForm via `entity.coformFilterByPath()`. Produit le **même shape** que `useFiltersByAnswersQuery` → les deux sont mergeables dans le `filterAnswerData` de `FiltersSection`.

```ts
const { data, isLoading, error } = useFiltersByPathQuery(
  queryId,    // string
  options,    // FiltersByPathOptions — { [key]: { thematicPath, finderPath?, notSourceKey?, filterTarget? } }
);
// data : Record<string, FilterAnswerType>
```

Un appel `coformFilterByPath` par entrée (en parallèle). `staleTime: 5 minutes`. **SSR-ready** via `filtersByPathQueryKey()` + `fetchFiltersByPath()`.

### useFilterEntitiesQuery

`src/modules/search/hooks/useFilterEntities.ts` — peuple les options d'un groupe `type: "entityList"` (réseaux régionaux…) via `entity.searchCostum()`.

```ts
const { data, isLoading, error } = useFilterEntitiesQuery(
  queryId,    // string
  options,    // FilterEntitiesOptions (= SearchBaseParams)
  filterBy,   // string — champ de l'entité utilisé comme valeur (défaut: "slug")
);
// data : FilterEntity[] — { name: string, value: string }
```

`staleTime: 30 minutes`. **SSR-ready** via `filterEntitiesQueryKey()` + `fetchFilterEntities()`.

### useSearchZoneQuery

Charge les zones géographiques (pays, régions, villes) via `entity.searchZone()`.

```ts
const { data, isLoading, error } = useSearchZoneQuery(
  queryId,     // string
  { countryCode: ["RE"], level: ["1"], sortBy?: "name" },
);
// data : ZoneItemNormalized[]
```

`staleTime: 30 minutes` (données rarement modifiées). **SSR-ready** via `searchZoneQueryKey()` + `fetchSearchZones()`.

### useGeoShapes / useGeoShapesWarmup — contours géographiques (`map.shapes`)

Superpose des CONTOURS (`geoShape`) à la carte : bassins de vie, communes, quartiers. Déclaratif,
dans le `map` de la section (`searchPro`, `searchProStatic`, `agenda`) :

```json
"map": {
  "shapes": [
    { "id": "bassins-vie", "source": "zoniris", "load": "idle", "simplify": 10,
      "filters": { "spec": "bassins_vie_saintpaul" },
      "label": { "fr": "Bassins de vie" },
      "style": { "fill": "primary", "fillOpacity": 0.12, "stroke": "primary" } }
  ]
}
```

Trois `source` pour deux endpoints legacy PUBLICS, les seuls à renvoyer `geoShape` (`co2/search/getzone`
le projette dehors) : `zones` et `cities` → `getZoneShape` (`co2/zone/getshape` ; `level: "cities"` est
posé par le résolveur), `zoniris` → `getZoniris` (`co2/zone/getzoniris`). Schéma partagé et commenté :
[`src/types/geo-shape-schema.ts`](../src/types/geo-shape-schema.ts) ; implémentation : [`src/lib/geoShapes/`](../src/lib/geoShapes/).

**`countryCode` accepte une LISTE** (`zones` et `zoniris`). Le legacy, lui, ne lit qu'un scalaire :
`countryCode: "FR,RE"` lui renvoie 0 document (mesuré le 2026-08-28). Une liste est donc résolue
côté client en autant d'appels, mis en parallèle puis fusionnés et dédoublonnés par `_id` — le même
mécanisme que deux couches partageant un `id`, sans dupliquer toute la déclaration. Un code SEUL,
même écrit en liste, part en scalaire (`getZoniris` refuse un tableau). La clé de cache
normalise et TRIE les codes : `"FR"`, `["FR"]` et `["RE","FR"]` vs `["FR","RE"]` ne créent pas
quatre entrées pour la même donnée.

Le cas qui l'impose : `level: "3"` + `FR` ne rend que les **13 régions métropolitaines** ; l'outre-mer
vit sous son propre code pays (`RE`, `MQ`, `GP`, `GF`, `YT` — un document chacun ; `PM`, `NC`, `PF`,
`WF`, `BL`, `MF` n'ont aucun contour). Sans liste, une carte « France entière » oublie l'outre-mer.
⚠️ `countryCode` multiple et `parentId` sont incompatibles (refus à la validation) : un parent
n'appartient qu'à un seul pays. `cities` reste scalaire — son `parentId` est obligatoire.
⚠️ Le CADRAGE reste unique : France + outre-mer dans une seule projection Mercator donne une
métropole minuscule et des DOM perdus au large. Des cartouches par territoire (comme
`FranceRegionsMap`) restent à faire.

**Volumétrie — c'est ce qui pilote tout le reste** (mesures live, 2026-08) : 24 communes de La Réunion
= 57 Ko, mais les 7 bassins de vie de Saint-Paul = 395 Ko (98 % de géométrie, 10 779 points à 13
décimales), et `level: "QPV"` sans parent = 9,4 Mo (dump national, `countryCode` étant ignoré par le
serveur sur cette branche). D'où :

- **`load`** décide QUAND : `map` (défaut, à l'ouverture de la vue carte — même politique que
  `useSearchAllResults`), `idle` (à l'entrée de page mais après le premier paint), `page`
  (immédiatement, à réserver aux couches légères). **Jamais de SSR** : `getzoniris` est un POST
  (aucun cache HTTP) et déshydrater des polygones coûterait plus que la page.
- **`simplify`** (tolérance en mètres, Douglas-Peucker) allège le RENDU, pas le téléchargement :
  389 Ko / 10 779 points → 37 Ko / 1 757 points à 10 m, sans différence visible à l'échelle communale.
- Les garde-fous volumétriques sont dans le schéma Zod (QPV et `cities` sans parent sont REFUSÉS à la
  validation), donc `config:validate` et le préflight les attrapent avant la mise en ligne.

Deux hooks, un seul cache : `useGeoShapes(sources)` est appelé par `SearchMap` (montée seulement en vue
carte, ce qui réalise `load: "map"` à lui seul) ; `useGeoShapesWarmup(sources)` est appelé par la
SECTION, toujours montée, et préremplit les mêmes clés pour `page`/`idle`. Plusieurs entrées portant le
même `id` sont fusionnées et dédoublonnées par `_id` : c'est ainsi qu'on exprime un OU, que le legacy
n'a pas (ses filtres sont ANDés).

Rendu : `MapShapeLayers` (un `<Source>` GeoJSON + fill + line par couche), `MapShapeLegend` (affichée
seulement pour les couches qui portent un `label` ; filtre et pastille partagés avec la section
`map-shapes` via `components/shared/ShapeLegend`) et `MapShapeNames` (`showNames: true` → le nom de
chaque contour posé dessus). Les couleurs sont des JETONS de thème, convertis en sRGB par
`resolveThemeColor` — MapLibre peint en WebGL et refuse l'`oklch` de `config.theme.colors`.

Les noms sont des overlays HTML et non un calque `symbol` : sans clé MapTiler, le style de repli
n'embarque aucun glyphe, un calque de texte y serait muet. Chaque nom est posé au point INTÉRIEUR le
plus éloigné du bord (`polygonLabelPoint`, recherche par grille) et non au centroïde, qui sort de la
forme sur un cirque ou une commune en croissant. Au-delà de 60 contours, seuls les plus vastes sont
nommés.

**Les mêmes couches, un autre rendu** : la section de page
[`map-shapes`](05-schemas-sections.md#map-shapes) consomme `useGeoShapes` avec le MÊME
`GeoShapeSourceSchema`, mais les peint en `<path>` SVG **hors carte** — ni fond de plan, ni
marqueurs, ni requête de recherche — chaque contour étant un lien vers une page de recherche filtrée
(contrat `regionsTarget`). Composant : `src/components/sections/MapShapes.tsx` ; projection d3-geo
commune à toutes les couches : `src/lib/geoShapes/projectShapes.ts` (délibérément absent du barrel
`lib/geoShapes/index.ts`, pour que `d3-geo` n'entre pas dans le chunk maplibre). `load` y est ignoré :
les contours sont le contenu, il n'y a pas de vue carte à ouvrir.

### useCsvExport

Export CSV des résultats courants via [PapaParse](https://www.papaparse.com/).

```ts
const { exportCsv, isExporting } = useCsvExport(results, csvConfig);
// csvConfig : { separator, filename, columns: [{header, path}] }
```

Résout les paths imbriqués (`serverData.*`) avec gestion spéciale de `address` (concatène les parties de l'adresse).

### useZonesQuery

Query pour le `ZoneSelector` (sélecteur de zones dans la barre de recherche). Différent de `useSearchZoneQuery` — usage interne au composant zone selector.

### useItem

Fusionne les données d'un résultat de recherche avec des valeurs par défaut et normalise la structure pour les composants de carte.

### useSearchProps

Accès typé aux props de configuration de la section courante via `SearchPropsContext`.

---

## Composants principaux

### SearchPro vs SearchProStatic

| | `SearchPro` | `SearchProStatic` |
|---|---|---|
| Sync URL | Oui (query params) | Non |
| Multi-instances / page | Non | Oui |
| PageFiltersProvider | Oui (contexte global) | Oui (local ou partagé) |
| Sections extras | — | `addButton`, `zoneSelector`, `tagSelector`, `csvButton`, `enableGraph`, `enableRegions`, `thematicSource`, `thematicsTarget`, `regionsTarget` |
| Lien « voir sur page complète » | Non | Oui (via `customHeader.linkText` + report des filtres URL + `?search=`) |

Les deux composants partagent les mêmes sous-composants (`SearchListView`, `SearchCard`, etc.) via `SearchPropsProvider`.

### SearchListView

Grille responsive des résultats. Propriétés CSS grid pilotées par `list.columns.{sm,md,lg,xl}`. Chaque item est rendu par `<SearchCard>` — enveloppé dans son propre `<Suspense fallback={<SearchCardSkeleton/>}>` — + déclenchement infinite scroll via `lastItemRef` sur le dernier item.

**Conf résolue par item** : avant la boucle, `resolveListItemConfs(results, list)` (mémoïsé) calcule la conf de liste EFFECTIVE de chaque résultat (cf. [§Rendu PAR ITEM](#rendu-par-item-des-listes-hétérogènes-listitemrules)). Sans `list.itemRules`, chaque entrée vaut `list` **lui-même** — comportement mono-carte strictement inchangé. Le clic passe par `resolveItemClick` (`lib/itemAction.ts`) : `link` → navigation, `profil` → `/profil/:slug`, sinon ouverture du détail. Le **mode split** (`onFocusItem`) garde la priorité absolue : le clic focalise le marqueur et l'action est ignorée.

**Un seul `<SwitchDetailsMode>`, monté HORS de la boucle** : il ne peut donc pas recalculer la règle de l'item ouvert. L'état de sélection porte la paire `{ item, list }` (même pattern que `EntityPreviewState` de la palette, `commandPalette/components/CommandPalette.tsx`) — c'est ce qui permet à `card.detailsMode` et `preview.type` de varier d'un item à l'autre dans la même liste.

**Sync URL ↔ preview** (`list.previewParam`, défaut `"preview"`) : ouvrir un item écrit `?<previewParam>=<id>` (`{replace}`) → **deep-link / partage / reload** persistants. L'id est celui de `getEntryId` **des deux côtés** (écriture et relecture) : les deux formules divergeaient auparavant (`getEntryId` à l'écriture, `serverData?.id ?? id` à la relecture), et `serverData.id` n'est pas toujours peuplé sur un résultat de recherche (cf. `lib/searchMapSelection.ts`) — un deep-link pouvait donc ne pas rouvrir son item ; l'effet d'auto-ouverture relit ce param (ouvre l'item correspondant) **et** ferme quand le param disparaît (back/forward, nav sœur) → l'état suit toujours l'URL. Pour **plusieurs listes preview sur une même page**, donner à chacune un `previewParam` distinct en config (ex. `"preview-equipements"`) pour éviter la collision. `SearchListView` fournit aussi le `PreviewNavContext` (`{ previewParam, closeRaw }`) consommé par `useDropdownFilterNav` (cf. [§Facettes cliquables](#facettes-cliquables--navigation-par-filtre-dropdownfilters)).

**Config `list` tuyautée d'un bout à l'autre** : depuis l'introduction des cartes typées (`testimonial` / `resource`), la config `list` COMPLÈTE (`list?: ListConf`, `ListConfSchema` désormais **exporté**) descend tout le pipeline — `SearchListView` → `SearchCard` et `SearchListView` → `SwitchDetailsMode` → `DetailsModeDialog` / `DetailsModeDrawer` → `Preview`. `list` est transmis à **TOUS** les variants de `SearchCard` et de `Preview` (et non aux seuls presenters typés) ; chacun y lit **sa** tranche (`list.testimonial`, `list.resource`), les autres l'ignorent. `SearchMapWrapper` / `SearchMap` le reçoivent aussi désormais — sans quoi un détail ouvert depuis la carte géographique retombait sur les presenters génériques. `SearchListView` / `SwitchDetailsMode` gardent des props `columns` / `card` / `preview` / `previewParam` optionnelles (agenda, observatoire, profil… qui appellent sans objet `list`) et dérivent chaque valeur via `prop ?? list?.x` ; les call-sites search ne passent plus que `list={list}`. Conséquence : **`SearchPro` honore désormais `list.previewParam`** (auparavant ignoré — il ne transmettait pas ce champ à `SearchListView`).

**Layout grouped** (`list.layout: "grouped"` + `list.groupBy`) : la grille habituelle (même carte, même `wrap`, même détail) découpée en blocs titrés par la valeur de `groupBy.field` — une archive qui se parcourt par année ou par territoire. Logique pure dans `lib/groupResults.ts` (`grouperParChamp`, `comparerValeurs`) : une valeur numérique se compare en NOMBRE (« 9 » avant « 10 »), une `Date` par son instant, un texte à la française ; un tableau range la fiche sous sa PREMIÈRE valeur (jamais en double) ; les fiches sans valeur forment un DERNIER bloc, libellé `emptyLabel` (repli i18n `resource.ungrouped`), jamais écartées. `groupBy.itemsSortBy` trie les fiches de chaque bloc CÔTÉ CLIENT, tri stable, valeurs absentes en dernier : il existe parce que le backend ne lit que la **première clé** de `sortBy` (`SearchNew.php`) — `defaultSortBy: {annee:-1, created:-1}` y vaut `{annee:-1}` — et que le paramètre `sort` multi-clés est refusé par la validation du SDK. Il ne trie donc que les résultats CHARGÉS. Titres de bloc : `GroupHeading` (`h3`), ids tirés de `useId` (une valeur avec espaces casserait `aria-labelledby`). Même priorité que la timeline : vue détaillée et mode split gardent leur rendu. Les champs `groupBy.field` et `itemsSortBy.field` doivent être projetés (`tests/preflight/list-projected-fields.test.ts`).

**Ouverture par IDENTIFIANT** (`list.previewFetch`, opt-in) : l'effet ci-dessus ne résout `?<previewParam>=<id>` que **dans `results`**, c'est-à-dire dans la tranche chargée — 10 items par défaut (`indexStepList`). Un lien venu d'une **autre page** vise donc presque toujours en dehors, et n'ouvrait alors rien, en silence. Avec `previewFetch` (`"poi" | "organizations" | "projects" | "events" | "citoyens"`), `useEntityByIdQuery` charge la fiche **complète** par son id (`api.poi` / `api.organization` / …) et l'ouvre — la liste derrière reste ce qu'elle est. Garde-fous : requête paresseuse (rien ne part tant qu'aucun id manquant n'est demandé), `retry: false` (un id périmé est un cas normal d'un lien partagé), `useCocolightOptional` (hors provider — agenda, observatoire, tests — la feature se dégrade au lieu de jeter). Sans la clé, comportement historique strictement inchangé.

**Layout timeline** (`list.layout: "timeline"`) : `SearchListView` dispatche vers `TimelineListView` (chunk `lazy()`, même convention que les variants de carte) — frise verticale avec ligne pointillée (à gauche en mobile, centrée dès `md`), **bulle-date** (jour/mois abrégé/année, repli icône calendrier + `bg-muted` sans `startDate`) posée sur la ligne, cartes **alternées gauche/droite par index** (pur : stable en scroll infini et identique SSR/client), rendues par `CardEventTimeline` (titre, heure `HH:mm`, chip catégorie — `card.tagLimit` défaut 1, `card.tagColors` honoré —, extrait 3 lignes, visuel à droite, bouton « En savoir plus »). Pensé pour des événements triés `defaultSortBy: {"startDate": -1}`. La **vue détaillée** (`isDetailedView`) et le **mode split** (`onFocusItem`) gardent la priorité (la timeline n'y a pas de sens) ; le détail, le deep-link `?<previewParam>=` et les `itemRules` passent par le MÊME flux que la grille. Défaut **côté code** = grille : la clé absente ou inconnue rend la grille historique (la config n'est jamais parsée par Zod au runtime).

### Cartes (card variants)

`<SearchCard>` (`components/SearchCard.tsx`) dispatch vers la bonne variante selon `list.card.variant || list.card.type` — où `list.card` est la conf **résolue de l'item** quand la liste porte des `itemRules` (cf. [§Rendu PAR ITEM](#rendu-par-item-des-listes-hétérogènes-listitemrules)). **Les variantes sont nommées par DESIGN / FONCTIONNALITÉ, jamais par site** (découplage commit 8cd4070 — les anciens noms `tiers-lieux`, `rezo-la-mer`, `poi-ssbe`, `ssbe`, `card-elts`, `event-rezo-la-mer`, `poi-rezo-la-mer`… ont été supprimés).

Trois **axes orthogonaux** pilotent le rendu (commit 8cd4070) :

- **`card.type` / `card.variant`** → la carte de liste (`SearchCard`) ;
- **`card.detailsMode`** → le *conteneur* de détail (`SwitchDetailsMode` : `drawer`/`dialog`) ;
- **`preview.type`** → le *contenu* du détail rendu DANS ce conteneur (`Preview` : `default`/`poi-amenities`/`coform-answer`/`event`/`facets`/`news`/`testimonial`/`resource`/`structure`).

| `card.type` (ou `variant`) | Composant | Usage |
|--------|-----------|-------|
| `default` | `CardDefault` | Carte générique (nom, image, tags, adresse) |
| `overlay` | `CardOverlay` | Image en fond + overlay gradient |
| `image-cover` | `CardImageCover` | Image de couverture en haut |
| `image-panel` | `CardImagePanel` | Image en panneau latéral |
| `event` | `CardEvent` | Événement (dates, lieu, organisateur) — un événement de plusieurs jours affiche ses deux bornes (« 1 – 31 oct. 2026 », `lib/eventDateSpan.ts`) ; un créneau de nuit de moins de 24 h reste un seul jour |
| `event-featured` | `CardEventFeatured` | Événement mis en avant |
| `funding` | `CardFunding` | Financement / cagnotte |
| `resource-booking` | `CardResourceBooking` | Ressource réservable |
| `poi-amenities` | `CardPoiAmenities` | POI avec aménagements/équipements (voir ci-dessous) ; `card.communeFrom` (`{filter}`) ajoute sous l'adresse la commune de rattachement — le libellé de l'option du filtre désigné qui interroge le code postal (`optionLabelOf`), l'adresse ne donnant que le lieu-dit ; `card.slotsBand` colore la bande des équipements qui ont des créneaux (cf. « Créneaux sur la liste ») |
| `contact-card` | `CardContact` | Fiche contact |
| `profile` | `CardProfile` | Profil (avatar, nom, bio) — auth requise pour les actions ; `card.bookedHours` ajoute les heures de l'organisation (cf. « Créneaux sur la liste ») |
| `card-answer` | `CardAnswer` | Réponse CoForm (activité avec horaires) |
| `news` | `CardNews` | Carte éditoriale **text-first** (l'item est une `News`, cast au point de dispatch) — cf. [§Cartes news](#cartes-news-dans-la-recherche-cardnews-et-previewnews) |
| `testimonial` | `CardTestimonial` | Coque (`export default`) → dispatch sur `list.testimonial.design` (repli `bubble`) → `CardTestimonialBubble` — cf. [§génériques config-driven](#cartes-et-previews-génériques-config-driven-testimonial-resource) |
| `resource` | `CardResource` | Coque → dispatch sur `list.resource.design` (repli `card`) → `CardResourceCard` (média-library, **distinct** de `resource-booking`/`CardResourceBooking`), `CardResourceDocument` (`document`) ou `CardResourcePortrait` (`portrait`) |

> `news`, `testimonial` et `resource` ne sont acceptées **que** par `card.type` : l'enum `card.variant` (schema.ts) ne les inclut pas (comme `overlay`).

**Designs `resource` hors `card`** :
- **`document`** — une LIGNE compacte (icône, titre, format) qui ouvre directement le fichier, sinon le lien, dans un nouvel onglet annoncé aux lecteurs d'écran. Pour une archive de publications où chaque entrée n'est qu'un titre et un fichier : `card` y mettrait une grande couverture identique par entrée. Le document hébergé (`medias`) passe avant le lien externe (`urls`) — il survit à la disparition du site d'origine (`lib/resourceLink.ts`, `lienPrincipal`) ; le format affiché est l'extension réelle (`formatDocument`), repli `resource.document`. Sans fichier ni lien, la ligne est un bouton qui ouvre le détail.
- **`portrait`** — une PERSONNE présentée en entier, en ligne d'annuaire séparée par un filet : photo ronde (initiales à défaut, `alt` vide car le nom est écrit à côté), nom, `resource.subtitleField` (ex. fonction, couleur `secondary-foreground`) puis la présentation markdown (`descriptionField`, rendue par `ProseContent` en markdown forcé — HTML brut accepté puis assaini par le profil strict, comme le corps d'article et l'aperçu de l'éditeur —, `prose-theme` pour que le gras reste lisible en sombre). **Non cliquable** : aucune preview, les seuls éléments interactifs sont les liens du texte. Largeur de lecture portée par le design (entrée `max-w-5xl` centrée).

**`card.structureAction`** (carte `card-answer` uniquement, `schema.ts:476`) — le bouton « Fiche structure », **deux axes orthogonaux**, tous deux optionnels : un site peut ne régler que la visibilité sans toucher à l'action.

**`kind`** = ce que **fait** le bouton : `"profil"` / absent → navigue vers `/profil/:slug` (comportement historique) ; `"preview"` → ouvre la fiche **en modale** — `SwitchDetailsMode` monté en `dialog` avec `preview: {type: "structure"}` — sans quitter la liste ni perdre filtres et position de défilement. Défaut **côté code** `profil` : `CardAnswer.tsx:40` teste `=== "preview"`, donc clé absente = navigation. L'entité complète (la carte ne porte qu'un sous-document de la structure) n'est chargée **qu'au clic** — `useEntityBySlugQuery` conditionné à l'ouverture — et le bouton reste `disabled` pendant ce chargement.

**`audience`** = **qui le voit** : `"all"` / absent → tout le monde (historique) ; `"managers"` → super-admin plateforme, admin du costum porteur, ou admin **validé** de la structure organisatrice de la carte, via `isCoformAnswerManager` (`lib/coformAnswer.ts`) — le prédicat de **gestion**, que le bouton « Modifier » du détail étend à l'auteur du créneau (`canEditCoformAnswer`) : avoir déposé un créneau ouvre son édition, pas la fiche de la structure, qui est un outil de gestion (affiliation, représentant légal, documents) et non une information utile à qui compare des créneaux. Le bouton est **masqué**, jamais `disabled` : un bouton grisé inviterait à demander un droit. Le gate est conditionné par `useHydrated` (`CardAnswer.tsx:70-73`) — `/creneaux` est prérendue en SSR où `me` vaut toujours `null` : le bouton est donc absent du HTML serveur **et** du 1er render client, puis apparaît après hydratation chez les seuls ayants droit (aucun mismatch ; épinglé par `CardAnswer.ssr.test.tsx`, qui rend avec le vrai hook). Le gate est posé **avant** le branchement `kind`, donc il couvre les deux trajectoires (modale et navigation). ⚠️ Règle de **pertinence d'affichage**, **pas** une frontière de sécurité : `/profil/:slug` et `/structure` restent des routes publiques et le slug de la structure part déjà dans le HTML servi à tout visiteur.

La config n'étant jamais parsée par Zod au runtime, poser les clés **explicitement** est le seul moyen de les activer. Même forme que `map.itemAction`, à dessein : un seul vocabulaire d'action dans le module. Posé en config réelle : `config.prod.sport-sante-bien-etre.json` (`kind: "preview"` + `audience: "managers"` → fiche en modale, gestionnaires seuls) ; `config.prod.maison-sport-sante-la-tampon.json` (`kind: "preview"` → modale pour tous).

Toutes les variantes sont lazy-loadées. Une page **mono-type** ne télécharge que le chunk configuré ; une liste **hétérogène** (`list.itemRules`, cf. [§Rendu PAR ITEM](#rendu-par-item-des-listes-hétérogènes-listitemrules)) en charge un par famille présente — c'est pourquoi `SearchListView` enveloppe chaque carte dans son **propre `<Suspense>`**. Les **couleurs en dur** des cartes ont été remplacées par des **tokens de thème** (commits 4936978 / ad11831 / 06baffb) → chaque carte s'adapte au thème du site et au mode clair/sombre.

#### Filtre statut d'ouverture — `usageFilter`

Opt-in sur le bandeau, sur le modèle du filtre créneau : un sélecteur (`UsageFilterControl`) — tous, ouvert, non ouvert, sans planning — dont le choix vit dans l'URL (`?<id>=open`). `useUsageFilter` charge les réservations du bloc `reservations` (même requête et même cache que le filtre créneau) et le type des fiches usagères, puis publie une entrée calculée sur `_id` (`withSlotEntry`, type `INCLUDE_TYPE` ou `EXCLUDE_TYPE`) : jamais de pastille avant le calcul. Si les réservations ou les types des fiches ne se chargent pas, rien n'est publié — sans les types, un équipement de club passerait « non ouvert » — et le sélecteur propose un nouvel essai de ce qui a échoué. Seuls les équipements présents dans les réservations ont un statut calculable, tous les autres sont « sans planning » : ouvert ou non ouvert → `$in` des équipements de ce statut ; sans planning → `$nin` de ceux qui ont un créneau en cours ou à venir (`usageFilterClause`, `lib/usageFilter.ts`, testé). `searchByFieldsToQuery` traduit `INCLUDE_TYPE` en `$in`, en intersection avec le `$in` des autres entrées du champ, quel que soit leur ordre (restrictions appliquées après elles) ; une liste vide devient `$in: [NO_MATCH_ID]`, le backend ignorant un `$in` vide. Exige `reservations.usage` (`config:validate`).

#### Filtres d'un annuaire tirés des réservations — `reservationFilters`

Opt-in sur le bandeau d'un annuaire d'usagers, sur le modèle du filtre de statut : une organisation ne porte en base ni activité ni jour de pratique — ils vivent dans ses réservations. Chaque filtre (`filters[]`, `by`) est un combobox multiple (`ReservationFilterControl`, celui des listes déroulantes) : `activity` les activités des créneaux (casse et accents ignorés : une option par clé `normalizeFilterValue`, la règle d'égalité des listes dynamiques, libellée de sa graphie la plus fréquente — « Football » et « football » n'en font qu'une, qui retient les deux), `resource` les équipements réservés (libellés avec leur établissement — plusieurs s'appellent « Gymnase » — par `useResourceLabelsQuery`, recherche hors costum ; à défaut, le nom du finder), `day` les jours des créneaux, `planned` « avec » ou « sans » créneau en cours ou à venir. Les options sont lues dans les données, aucune liste figée. `useReservationFilters` lit les réservations du bloc `reservations` (même requête et même cache que les heures des cartes, `card.bookedHours`) et, avec `poiFilters`, le même contrôle de périmètre que la fiche (`{}` : tous les équipements du costum, quel que soit leur type) ; il publie ensuite, pour chaque filtre, une entrée calculée sur `_id` (`withSlotEntry`) : jamais de pastille avant la lecture, un seul « Réessayer » en cas d'échec. Règles (`lib/reservationFilters.ts`, testé) : créneaux en cours ou à venir de durée positive (`activeSlots`, la règle du « sans planning »), organisation d'une réservation = son `userId`, équipements du périmètre seuls ; plusieurs valeurs d'un filtre = OU (`$in` des organisations qui en ont une), plusieurs filtres = ET (intersection par `searchByFieldsToQuery`, puis avec le périmètre de la liste par `scopeFiltersToIds`) ; `planned` : « avec » → `$in`, « sans » → `$nin` des organisations qui ont un créneau, les deux → pas de filtre. Valeurs dans l'URL (`?activite=danse,karate`, une activité par sa clé — `?activite=DANSE` coche la même option) : la virgule y sépare les valeurs, et sépare aussi les activités saisies, comme le « | » de l'import — aucune option n'en contient. Des `id` de filtres uniques (`config:validate`). Premier usage : `/annuaire` d'ESS974 et de Saint-Paul.

#### CardPoiAmenities — POI avec aménagements (`card.type: "poi-amenities"`)

`src/modules/search/components/card/CardPoiAmenities.tsx` (ex-`CardPoiSSBE`, renommé par DESIGN au commit 8cd4070) — carte POI listant les aménagements/équipements (accès PMR, transport, éclairage, douches, libre accès).

**Typage** : le composant caste `item` en `Poi` (type SDK `@communecter/cocolight-api-client`) et lit **uniquement `serverData`** (pas de cast `Record<string, unknown>` global). L'interface locale `Poi` a été supprimée — la lib SDK fournit le type.

**Champs lus depuis `serverData`** :

| Champ `serverData` | Affichage |
|--------------------|-----------|
| `equip_type_name` / `categorie` / `equip_type_famille` | Catégorie (dans cet ordre de priorité) |
| `inst_nom` | Nom de l'installation (`Building2`) |
| `profilMediumImageUrl` / `profilThumbImageUrl` / `profilImageUrl` / `profileImageUrl` / `image` | Image (par ordre de priorité) |
| `address.streetAddress` / `address.postalCode` / `address.addressLocality` | Adresse |
| `inst_acc_handi_bool` | Feature « Accès PMR » |
| `inst_trans_bool` | Feature « Transport en commun » |
| `equip_eclair` | Feature « Éclairage » |
| `equip_douche` | Feature « Douches » |
| `equip_acc_libre` | Feature « Libre accès » |
| `inst_date_creation` / `created` | Date de création (affichage « il y a N ans ») |

**`isTrue()`** : normalise les champs d'accessibilité en booléen depuis `boolean | number | string` (`"1"`, `"oui"`, `"yes"`, `"true"`, `true`, `1`).

**`toDate()`** : gère `Date` (entités revifiées) et `string` ISO (après hydratation SSR — les `Date` JSON sont sérialisées en string). Sans heuristique epoch.

**Image de fallback** : placeholder SVG déterministe (initiales + couleur par hash du nom) généré côté client — SSR-safe.

**`<OptimizedImage>`** remplace `<img>` — srcSet 1x/2x, lazy loading automatique.

**Thème** : plus de couleur en dur — la surface « feature active » utilise `bg-primary/10 text-primary`, le bloc adresse `bg-primary/5` (tokens adaptatifs, commit 06baffb).

**Labels traduits** : la section « Aménagement » et toutes les features utilisent les clés `CardPoiAmenities.*` du namespace `modules/search` (fr/en).

**Badge « Validé »** (`enqueteStatut === "Validé"`) : supprimé de la carte (conservé dans la fiche détail). Plus de badge dans le header de la carte.

#### CardProfile — authentification requise

`src/modules/search/components/card/CardProfile.tsx` — carte profil (utilisateur ou organisation).

**Changement** : les actions « Suivre » et « Contacter », quand l'utilisateur n'est pas connecté, déclenchent désormais `openLogin()` (hook `useAuthModal` du module `auth`) au lieu d'afficher un `toast.error` ou de désactiver le bouton.

- Bouton « Contacter » : **plus de `disabled={!isConnected}`** — toujours cliquable ; si non connecté → `openLogin()`.
- Bouton « Suivre » : **`disabled={isLoadingFollow}` uniquement** (plus de `disabled={!isConnected || isLoadingFollow}`) — toujours cliquable si le follow n'est pas en cours ; si non connecté → `openLogin()`.

Voir [doc/23-module-auth.md](23-module-auth.md) pour l'API `useAuthModal`.

**Chips de tags** (30/09) : `card.tagColors` est honoré — même brique `collectChipValues`/`decorateTags` que
`CardDefault` : `hidePrefixes` masque les tags techniques par préfixe, **`hideTags`** par égalité stricte (un
marqueur d'annuaire complet, sans emporter les tags qui commencent pareil), `mapping` colore et relibelle. Le
pipeline complet est **`decorateItemTags`** (lib/colorBy), partagé par CardDefault, CardEventTimeline,
CardProfile et MapPopupDefault : les tags passent d'abord par `helpers/toStringArray` (le backend renvoie
parfois `tags` en objet — tableau PHP à trous ou dictionnaire de présence — et une chip ne s'itère pas sur un
objet ; `useItem` et `entityMatchData` s'en servent aussi). Tags tous
masqués ≠ fiche sans tag : dans le premier cas la carte ne dit rien, dans le second le repli « Aucun tag »
demeure. Sans conf, les tags s'affichent tels quels, 3 au plus puis « +N ». La popup de carte
(`MapPopupDefault`, prop `tagColors` passée par `SearchMap` depuis la conf de carte de l'item) applique la
même décoration : un tag masqué en liste l'est aussi sur la carte. Premier usage : `/lieux-sante` de
Écosystème Santé de la Réunion, annuaire filtré au tag `lieux-sante` — que ni les cartes ni les popups n'ont à répéter.

**Boutons « Contacter » / « Suivre »** (01/10) : `card.showActions: false` les retire (absent = affichés,
comme `showStats`). Pensé pour un annuaire de LIEUX : on ne « suit » pas un cabinet, et « Contacter »
n'ouvre aujourd'hui qu'un toast « à venir ».

**Chips de tags** : `card.showTags: false` retire le bloc des tags de la carte `profile`, « Aucun tag » compris
(absent = affichées, comme `showStats`). Pour un annuaire dont les tags n'informent pas, où une fiche sans tag
afficherait « Aucun tag » sur chaque carte. Premier usage : l'annuaire des usagers d'ESS974, dont les cartes portent
leurs heures.

### Mode détails — conteneur (`detailsMode`) vs contenu (`preview.type`)

Le détail d'une entité sélectionnée est **découplé en deux axes** (commit 8cd4070) :

`<SwitchDetailsMode>` choisit le **conteneur** selon `list.card.detailsMode` **uniquement** (il ne lit plus jamais `card.type`) — `list.card` étant, sur une liste à `itemRules`, la conf résolue de l'item ouvert :

| `card.detailsMode` | Composant | Description |
|----------|-----------|-------------|
| `drawer` (défaut) | `DetailsModeDrawer` | Panneau latéral droit |
| `dialog` | `DetailsModeDialog` | Dialog centré |

`<Preview>` (`components/Preview.tsx`) choisit le **contenu** rendu DANS ce conteneur selon `list.preview.type` :

| `preview.type` | Composant | Description |
|----------|-----------|-------------|
| `default` (défaut) | `PreviewDefault` | Aperçu générique (caractéristiques = filtres tags/type via `props.filters`) |
| `poi-amenities` | `PreviewPoiAmenities` | Fiche détail POI avec aménagements (ex-`PoiDetailSSBE`, voir ci-dessous) |
| `coform-answer` | `PreviewCoformAnswer` | Fiche détail réponse CoForm (activité + horaires, ex-`AnswerDetailModeDialog`). Bouton « Modifier » opt-in (`preview.editButton`) pour les gestionnaires, l'admin validé de N'IMPORTE QUELLE structure citée par le finder (`getAnswerCitedStructures` — la jointure `structure` n'en garde qu'une) ou l'auteur (`canEditCoformAnswer`, l'union qu'accepte `SaveAnswerAction` ; l'auteur n'est reconnu que si la recherche projette `user`, comme l'onglet profil « Structures ») : re-fetch frais de la réponse, édition en `CoFormModal` titrée « Modifier — <titre> ». Bouton à fond plein, contour de focus décollé (visible sur le dégradé), 44 px au tactile ; pendant le chargement, `aria-disabled` (pas `disabled`, qui ferait perdre le focus), rendu atténué et annonce ; après un échec, le message dit de recliquer, ce qui relance ; un rafraîchissement de fond qui échoue ne démonte pas un formulaire ouvert. Après l'enregistrement : listes statiques, listes gérées du compte (`MANAGED_ANSWERS_PREFIX`) et fiche invalidées, message « Modifications enregistrées », détail fermé. Un non-admin du costum ne voit ni n'envoie les champs `isAdminOnly` (le statut) : `SaveAnswerAction` les retire et fusionne champ par champ, la valeur en base reste |
| `event` | `PreviewEvent` | Fiche détail événement (actions Participer/Suivre/Éditer) |
| `facets` | `PreviewFacets` | **Preview générique data-driven** : rend `preview.facets` (champs `serverData` cliquables) — voir [§Facettes cliquables](#facettes-cliquables--navigation-par-filtre-dropdownfilters) |
| `news` | `PreviewNews` | Détail actualité — embarque `NewsDetailPage` (mode `embedded`) + permalien « Voir en page » (cf. `preview.showDetailLink`) |
| `testimonial` | `PreviewTestimonial` | Coque → `PreviewTestimonialBubble` (dispatch `list.testimonial.design`) |
| `resource` | `PreviewResource` | Coque → `PreviewResourceCard` (dispatch `list.resource.design`) ; `document` y retombe (détail d'une ligne sans fichier ni lien), `portrait` n'ouvre jamais de preview |
| `structure` | `PreviewStructure` | Fiche détail d'une **organisation** : hero (statut / type / logo), affiliation, adresse + carte, représentant légal, infos, documents — champs custom du costum lus via l'index signature de `serverData`. Utilisée par `/structure` (`config.prod.maison-sport-sante-la-tampon.json:2125`) **et** par le bouton « Fiche structure » de `CardAnswer` (cf. `card.structureAction`) |

Chaque contenu de `Preview` borne lui-même sa hauteur/scroll (indépendant du conteneur). `list.preview.fields` surcharge le mappage des IDs de champ CoForm (voir « parser CoForm » ci-dessous).

**`onEdited`** (prop optionnelle de `SwitchDetailsMode`, relayée par les deux conteneurs puis par `Preview` au seul contenu qui la signale aujourd'hui, `PreviewCoformAnswer`) : appelée à la fin d'une édition faite **depuis le détail** (`preview.editButton`), avant la fermeture. D'autres contenus écrivent sans la relayer (`facets`, `structure`, `poi-amenities` : édition `DynamicEditModal`, suppression ; `news` ; `event` : participation) — un hôte qui dépend d'`onEdited` doit donc les refuser, ce que fait l'admin (`ADMIN_PREVIEW_TYPES`). Le détail n'invalide que les caches qu'il connaît (listes search statiques + carte, réponse coform) ; l'hôte qui montre la fiche **ailleurs** y invalide les siens — la table admin `resource` invalide ainsi ses clés `admin-*` et les surfaces publiques ([30-module-admin](30-module-admin.md)). Consulter puis fermer ne déclenche rien.

**`list.preview.width`** (enum `sm|md|lg|xl|2xl|3xl|4xl|5xl|full`) pilote la largeur MAX du conteneur en mode **`dialog`** : `DetailsModeDialog` mappe la valeur sur une classe `sm:max-w-*` (`full` → `sm:max-w-[95vw]`) ; défaut **code** `5xl` (comportement historique). Sans effet en mode `drawer`. **`list.preview.showDetailLink`** (boolean) affiche le lien « Voir en page » dans l'en-tête de la modale de détail (lu par `PreviewNews`, testé `!== false`) ; défaut = affiché, mettre `false` pour le masquer. Comme toute clé de config, ces champs ne sont **jamais** parsés par Zod au runtime (les `.default()` n'agissent pas) → à poser explicitement dans le JSON.

#### PreviewPoiAmenities — fiche détail POI (`preview.type: "poi-amenities"`)

`src/modules/search/components/preview/PreviewPoiAmenities.tsx` (ex-`PoiDetailSSBE`, renommé par DESIGN au commit 8cd4070) — fiche détail complète d'un POI avec aménagements.

**Structure du Dialog** : layout `flex flex-col` avec header fixe (`shrink-0`) et corps défilant (`min-h-0 flex-1 overflow-y-auto`). `ScrollArea` (composant shadcn) remplacé par un `<div>` natif `overflow-y-auto` pour un scroll flex correct sans tronquement. Le bouton de fermeture est rendu comme `DialogClose` custom (icône `X`) positionné en absolu en haut à droite, aux côtés du bouton « Éditer ».

**Typage** : le composant caste `item` en `Poi` (SDK) et accède à `serverData` typé via `sd`. La fonction `toPoi()` ne lit plus que `sd.*` (champs SDK + index signature pour les costum `equip_*`, `inst_*`, `pmr_*`, `pshs_*`). Toutes les heuristiques de résolution `costumData`/`entityData` ont été supprimées.

**Champs `PoiDetail` lus depuis `serverData`** (mappage complet) :

| Champ `serverData` | Champ `PoiDetail` | Section |
|--------------------|-------------------|---------|
| `equip_type_name` / `equip_type_famille` | `category` / `familleEquipement` | Général |
| `inst_nom` | `installation` | Général |
| `aps_name` | `sportPratiquer` | Général |
| `categorie` | `categorie` | Général |
| `inst_date_creation` | `dateCreation` | Suivi |
| `inst_enqu_date` | `dateEnquete` | Suivi |
| `equip_maj_date` | `lastUpdate` | Suivi |
| `equip_prop_nom` | `equipPropNom` | Gestion |
| `equip_prop_type` | `entrepriseFonciere` | Gestion |
| `equip_gest_type` | `equipGestType` | Gestion |
| `equip_loc_type` | `equipLocType` | Gestion |
| `equip_utilisateur` | `equipUtilisateur` | Gestion |
| `equip_douche` | `equipDouche` | Accessibilité |
| `inst_acc_handi_bool` | `handicap` | Accessibilité |
| `inst_trans_bool` | `transportCommun` | Accessibilité |
| `inst_acc_handi_type` | `typeAccessiblHandicap` | Accessibilité |
| `inst_trans_type` | `typeTransportCommun` | Accessibilité |
| `equip_pmr_acc/chem/douche/sanit/trib/vest` | `equipPmr*` | Détails PMR |
| `equip_pshs_aire/chem/sanit/trib/vest/sign` | `equipPshs*` | Détails PSHS |
| `equip_nature` | `nature` | Technique |
| `equip_sol` | `sol` | Technique |
| `equip_surf` | `surface` | Technique |
| `equip_long` / `equip_larg` | `longueur` / `largeur` | Technique |
| `equip_eclair` | `eclairage` | Technique + Accessibilité |
| `equip_acc_libre` | `libreAccess` | Technique + Accessibilité |
| `inst_part_bool` / `inst_part_type` | `partenariat` / `typeParticularite` | Technique (fiche historique) ou Général (`equipmentDetails`) |
| `equip_numero` / `inst_siret` / `inst_uai` | `equipNumero` / `instSiret` / `instUai` | Fiche nationale (SIRET et UAI : `equipmentDetails`) |

**Fiche des sites d'équipements sportifs — `preview.equipmentDetails`** (opt-in, testé `=== true`). Posé sur les aperçus d'Équipements sportifs, d'ESS974 et de Saint-Paul — liste, observatoire, table Data, palette —, et par la fenêtre des doublons (`PoiEquipementDoublonsSlot`, sans config d'aperçu). Avec l'option, la section Général montre « Type d'équipement » (`equip_type_name`), « Catégorie » (`categorie`) et « Type de particularité » (`inst_part_type`) en valeurs cliquables, et chaque sport (`aps_name`) filtre la liste ; SIRET et UAI s'affichent sous la fiche nationale quand ils sont renseignés (`isProvided` écarte « Donnée non renseignée »). Sans l'option — sport-santé-bien-être —, la fiche historique : « Catégorie » sur `equip_type_name`, sport en texte, rangée « Partenariat » en section Technique (le type si `inst_part_bool` est vrai, sinon « Non »).

**`toDate()`** : même logique que `CardPoiAmenities` — gère `Date` et `string` ISO.

**`str()`** : coercion minimale display-only (string brut, tableau → join, number/boolean → String). Ne fait aucune résolution récursive.

**Sections affichées** (dans l'ordre de la grille) :

Colonne principale :
1. **Informations générales** — catégorie, famille, installation, sport pratiqué (avec `equipmentDetails` : type d'équipement, catégorie, famille, installation, type de particularité, sports)
2. **Gestion & usages** — propriétaire, gestionnaire, locaux, utilisateurs
3. **Accessibilité & services** — features PMR/transport/éclairage/douches/libre accès + types ; sous-sections « Détails PMR » (6 infos) et « Détails PSHS » (6 infos)

Colonne latérale :
4. **Image** (`OptimizedImage`, masquée si aucune image réelle — le placeholder SVG n'est plus affiché dans la fiche détail)
5. **Carte** (`ProfileMapLeaflet`, coordonnées depuis `sd.geoPosition.coordinates` ou `sd.geo.latitude/longitude` ; message « Coordonnées indisponibles » si absent)
6. **Localisation** — adresse complète + région + pays
7. **Caractéristiques techniques** — nature, revêtement, surface, longueur, largeur, partenariat
8. **Suivi** — dates de création, enquête, mise à jour

**Bouton Éditer** : visible uniquement si `canEditProfile` (hook `useProfilPermissions`). Ouvre `DynamicEditModal` (registry config-driven `config.profiles.poi.editModal`) et ferme la fiche (`setOpenDetails(false)`). Le formulaire d'édition est découplé de la vue détail — `PreviewPoiAmenities` n'embarque plus le formulaire.

**Suppression de la section Activités** : l'ancienne section « Activités qui utilisent cette installation » (rechargement dynamique via `globalAutocompleteCostum` + `useEffect`) a été retirée.

**Suppression du champ `subCategory`** (badge `Star`) : retiré de l'interface `PoiDetail` et du rendu.

**Labels traduits** : tous les libellés passent par `t("PreviewPoiAmenities.*")` (namespace `modules/search`). La fonction helper `yesNo(value?)` retourne `t("PreviewPoiAmenities.yes")` / `t("PreviewPoiAmenities.no")` / `"—"` pour les champs booléens des tableaux PMR/PSHS.

**Valeurs cliquables** : catégorie, type de propriété, locaux, utilisateurs, sport pratiqué (`aps_name`, chaque sport de la liste) et code postal sont rendus via `<ClickableFacet>` (cf. section suivante) — un clic applique le filtre correspondant sur le listing. Une valeur n'est cliquable que si un filtre de la page indexe son champ ET la reconnaît : sur un site sans filtre sport, le sport reste du texte. `PreviewPoiAmenities` n'embarque **plus** de logique de navigation : plus de `getSiteDropdownFilters`/`findFilterOption`/`handleFilterNavigation`/`setTimeout`/path en dur — tout passe par le mécanisme générique ci-dessous.

#### Liens croisés équipement ↔ organisation usagère

Deux sections se répondent d'un bout à l'autre du **même** formulaire de créneaux : la fiche d'un **équipement** liste les clubs qui le réservent, la fiche d'une **organisation** liste les équipements qu'elle réserve. Chacune porte un bouton vers l'autre.

| Sens | Config | Composant | Requête |
|---|---|---|---|
| équipement → club | `preview.reservations.orgaLink` | `PreviewReservations` (bouton sur la rangée usager) | aucune (l'id est déjà dans la réponse) |
| club → équipements | `preview.bookedResources` (+ `preview.reservations`) | `PreviewBookedResources` (lazy, monté par `PreviewStructure`) | `useOrgaReservationsQuery` |

**Tout repose sur l'IDENTIFIANT, jamais sur le nom.** Le champ texte historique (« Usager ») ne désigne aucune fiche : deux clubs peuvent porter le même nom, et un nom saisi à la main diverge de celui de l'annuaire (« BASKET CLUB  SAINT-PAULOIS » contre « BASKET CLUB SAINT PAULOIS » — double espace, trait d'union). Sondé sur les données Saint-Paul : 7 noms sur 48 correspondaient exactement, et la recherche texte du backend ne rattrape pas l'écart (0 résultat sur la forme saisie). Le rattachement vient donc du finder `reservations.fields.userOrga`, rempli par la migration backend `CreneauxLienOrgaAction` — **pas d'identifiant, pas de bouton**, jamais de rapprochement approximatif.

**Côté équipement** : le bouton vit à côté du déclencheur d'accordéon, dans une grille à deux colonnes — un lien DANS le déclencheur serait un bouton dans un bouton (HTML invalide) et replierait la rangée au clic.

**Côté organisation** : `useOrgaReservationsQuery` filtre côté serveur sur `answers.<step>.finder<step><userOrga>.<orgaId>` (idiome `$exists`, même famille que `useReservationsQuery` qui part, lui, d'une ressource ; clés de cache distinctes). Le **nom de chaque équipement** vient du finder de la réponse elle-même (`Reservation.resources`, id + libellé) : aucune requête POI par ligne. `groupReservationsByResource` (pur, testé) fait le regroupement ; une réservation multi-ressources compte dans **chaque** équipement. Sans réservation, la section ne s'affiche pas du tout — la plupart des fiches de l'annuaire n'en ont aucune.

**Les deux boutons exigent `list.previewFetch` sur la page VISÉE** (cf. [§SearchListView](#searchlistview)) : sans lui, `?preview=<id>` ne trouverait l'item que dans la tranche déjà chargée, et le lien resterait sans effet.

**Restreindre les équipements réservés au site — `bookedResources.poiFilters`** (opt-in). Une organisation réserve aussi AILLEURS : sur un site scolaire, ses salles municipales n'ont rien à faire dans sa fiche, et leur bouton « fiche » viserait une page qui ne les porte pas. Avec `poiFilters` (même sémantique que `installationDashboard.poiFilters`, + `sourceKey` optionnel), `useResourcesInPerimeterQuery` ne garde que les équipements du périmètre — un seul appel `_id: {$in}` sur les équipements réservés, scopé au costum du site ; `{}` les garde tous, quel que soit leur type. Pendant cet appel, la section reste en squelette (jamais un instant « tous les équipements »). Absent : aucune requête de plus, comportement historique.

**Volume horaire — `reservations.hours` / `bookedResources.hours`** (opt-in). Fiche équipement : le total de l'équipement en deux cartes d'indicateur sous le titre (`KpiCard` du module observatoire, en grande taille `size="lg"`, sablier pendant le chargement), puis celui de chaque club sur une ligne SOUS sa rangée. Fiche organisation : les deux cartes au-dessus de la liste, total sur les équipements LISTÉS (donc après `poiFilters`), puis celui de chaque équipement — le total est la somme des lignes. Deux valeurs à chaque fois : **par semaine** et **cumulée** (chaque créneau × le nombre de fois où son jour tombe réellement dans SA période — celle du créneau, sinon celle de la réservation —, bornes incluses). Seuls comptent les créneaux **en cours ou à venir** (fin de leur période ≥ aujourd'hui, le test du filtre créneau sans période), jugés créneau par créneau : une saison ou un cycle terminés n'occupent plus l'équipement. L'hebdomadaire se lit au **jour de référence** (`weeklyReferenceDay`) : les créneaux actifs ce jour-là — aujourd'hui, ou le début de la période choisie —, sinon ceux du prochain jour où commence un créneau à venir (vacances, intersaison). Additionner tout ce qui est en cours ou à venir comptait chaque créneau autant de fois qu'il reste de périodes, dès qu'un club a une réservation par trimestre ou par cycle. Une fiche calcule ce jour une fois, sur tout ce qu'elle affiche, et le passe à chaque ligne. Avec `reservations.periods`, la fiche compte les créneaux AFFICHÉS, depuis le début de la période choisie. Le nombre de créneaux affiché à côté compte, lui, toutes les réservations listées. Sans période exploitable, le cumul vaut 0 ; ni jours fériés ni vacances ne sont déduits (aucune donnée) ; deux réservations qui se chevauchent s'additionnent. Arrondi au dixième d'heure (`formatHours`, règle du tableau de bord installation). Logique pure dans `lib/reservationHours.ts` (testée), partagée avec le KPI `reservationHours` de l'observatoire (cf. `doc/27-module-observatoire.md`) et avec le tableau de bord installation, qui calcule son taux d'occupation sur la même semaine type (`weeklyReservations` : les seuls créneaux actifs au jour de référence, plutôt que toutes les saisons ensemble). Les heures ont LEUR ligne : rangées à droite avec le nombre de créneaux, elles écrasaient le nom du club et passaient sous le bouton « Fiche » en mobile.

**Périodes — `reservations.periods`** (opt-in ; exige `fields.periodStart` et `fields.periodEnd`, sinon `config:validate` refuse). Une réservation vaut pour UNE période (Date début / Date fin) ; une autre période est une autre réservation — c'est ce que produit l'import des plannings, une réservation par cycle ou par trimestre. Un créneau peut néanmoins porter sa propre période : `periodStart` / `periodEnd` posés sur l'objet `timeSlots` (données d'avant cette convention ou saisies ailleurs), lus borne par borne, sinon ceux de sa réservation (`slotPeriod`) — un créneau sans période vaut pour toute la réservation. Cette lecture vaut PARTOUT, option posée ou non : conflits (`reservationConflicts`, jugés créneau par créneau), filtre créneau, heures, blocs de la grille ; sur les fiches équipement et organisation, la période propre d'un créneau s'affiche à côté de lui quand elle diffère de celle de sa réservation (`ownSlotPeriod`).

L'option ajoute à la section réservations de la fiche équipement un filtre « du … au … » (`PeriodFilter` et son état `usePeriodFilter`, partagés avec la fiche organisation) : ne restent que les créneaux dont la période recouvre l'intervalle, bornes incluses (`reservationsInPeriod`) ; sans date, ceux en cours ou à venir (`resolvePeriodFilter`, règles du filtre créneau : « du » vide → aujourd'hui, « au » vide → sans limite ; une fin avant le début est signalée, et la section garde ce défaut). Clubs, nombre de créneaux, heures et grille suivent. Chaque club affiche ses périodes sous sa rangée, fiche repliée (`distinctPeriods` : les périodes effectives distinctes de ses créneaux affichés, triées). Avec `booking` :
- une case n'est occupée que par un créneau AFFICHÉ — un créneau d'août à septembre ne bloque plus octobre à décembre ;
- le clic relit les réservations et contrôle la case sur la période choisie, puis ouvre le formulaire avec Date début / Date fin pré-remplies (`buildReservationPrefill`, sur la réservation et non sur le créneau cliqué), sans période par créneau ni en-tête d'étape (`CoFormModal.hideStepHeaders` : le titre de la fenêtre suffit) ;
- chaque club rattaché par identifiant porte aussi, dans son détail, un bouton « Ajouter un créneau » (avec ou sans `periods`) : le même formulaire, équipement ET club verrouillés (`buildReservationPrefill`, option `orga`), sans créneau ni dates — comme depuis la fiche du club ;
- pendant la SAISIE, chaque créneau est jugé en direct dès que les dates de la réservation et son horaire sont saisis (`CoFormModal.slotCheck` → `slotIssues`, sur les réservations en cache ; cf. `doc/21-module-coform.md`) : l'occupant et sa période, ou le chevauchement avec un créneau plus haut du formulaire, s'affichent sous le créneau en cause. Un avertissement seulement : c'est le contrôle suivant qui bloque, qu'il ait été lu ou non ;
- l'ENREGISTREMENT est contrôlé sur ce que le formulaire envoie vraiment (`CoFormModal.beforeSubmit` → `bookingIssue`, sur les réservations relues) et refusé, formulaire laissé ouvert avec un message : période de la réservation incomplète ou à l'envers ; période d'un créneau à l'envers ou hors de celle de la réservation ; deux créneaux du formulaire qui se chevauchent ; créneau qui chevauche un créneau déjà enregistré de l'équipement (même jour, heures sécantes, périodes communes — l'occupant et sa période sont nommés).

Ces deux contrôles sont les mêmes pour tous les formulaires d'ajout — case libre, bouton par club, fiche organisation (`useBookingChecks`) — et se jugent sur les réservations de chaque équipement saisi, par le cache de la fiche (`resourcesReservations`). Ces réservations sont lues en ENTIER, jusqu'à `SEARCH_ALL_DEFAULT_MAX_RESULTS`, sans tenir compte de `maxAnswers` (qui ne borne que la fiche organisation) : un contrôle sur une liste tronquée déclarerait libre un créneau occupé. Après l'enregistrement, le même hook fait relire les fiches et le filtre créneau (`afterSave`, invalidation par préfixe). Les trois rappels gardent leur identité d'un rendu à l'autre : ils dépendent de la langue, pas de `t`, que `useT` recrée à chaque rendu — l'avertissement en direct, dont `slotCheck` est la dépendance, ne repart qu'à la saisie ou au changement de langue. Logique pure dans `lib/reservationBooking.ts` (testée).

Sans `periods`, la fiche garde son comportement historique : toute réservation, terminée comprise, s'affiche et occupe sa case. **Limites** : aucun contrôle serveur — deux admins qui enregistrent au même instant peuvent encore se chevaucher (fenêtre réduite par les relectures). Le formulaire doit accepter PLUSIEURS réponses par personne (`oneAnswerPerPers` décoché) : `SaveAnswerAction` vérifie ce réglage sans l'équipement et refuse toute nouvelle réservation à un compte qui en a déjà une, alors que la fenêtre de la fiche s'ouvre normalement.

**Grille de réservation : une carte par plage continue.** Les créneaux d'un même club qui se suivent sans interruption — fin de l'un = début du suivant, même jour, même activité, même période — ne forment qu'un bloc (`buildWeeklyGrid`, ses morceaux dans `WeeklySlotBlock.parts`, énumérés par la bulle de détail). Dans la grille à l'échelle horaire, les rangées consécutives d'un jour occupées par un même bloc, ou par des blocs qui s'enchevêtrent, ne forment qu'une cellule `rowSpan` (`mergeBookingRows`) : un créneau de 7 h 35 à 15 h 10 n'est plus répété dans les 9 rangées d'une heure qu'il recouvre. Chaque colonne se fusionne seule, les autres jours ne bougent pas ; les cases libres restent une par rangée. Chaque carte porte la période de son créneau en dates courtes (`formatPeriodShort` : « 19/08/2026 → 05/11/2026 ») — depuis l'import par période, un même créneau peut figurer une fois par trimestre dans la même case. Logique pure dans `lib/reservations.ts` (testée).

**Modifier l'horaire d'un créneau — `reservations.booking.editHours`** (opt-in, toujours réservé aux admins de l'entité du site). Un crayon sur chaque créneau, dans le détail d'un club (fiche équipement) et dans la liste d'un équipement (fiche organisation), ouvre `SlotHoursDialog` : le jour et la période se lisent, seules les heures se saisissent. Dès que les deux heures sont saisies et diffèrent de l'horaire actuel, le contrôle juge le nouvel horaire en direct, sur les réservations en cache, et son motif s'affiche sous les champs ; « Enregistrer » reste actif et rejoue le contrôle sur des réservations relues, qui refuse l'écriture. Le contrôle relit les réservations de chaque équipement de la réservation (`slotHoursIssue` : fin après début, créneau toujours le même, aucun chevauchement avec un autre créneau de la réservation ni avec un autre club sur une période commune). L'écriture relit la réponse, vérifie que le créneau visé n'a pas changé (`isSameSlot` : même jour, mêmes heures et même période — un cycle jumeau d'une autre période ne diffère que par elle) et réécrit ce seul élément du tableau `timeSlots` par `updateField` (`answers.<étape>.<étape><créneaux>.<index>`, l'index BRUT porté par `ReservationSlot.index`) : `withSlotHours` garde ses autres clés et recalcule la durée importée `duree`. Côté plateforme, `updatepathvalue` applique `Answer::canEdit` (auteur, admins du contexte de la réponse, super-admin) et inscrit la modification d'une réponse dans l'historique `answerChanges` (date, auteur, étape — `UpdatePathValuedAction`, citizenToolKit). Sur la fiche, un bouton « Historique » par réservation, réservé aux admins qui modifient les heures, ouvre la fenêtre `AnswerActivityDialog` du module coform, qui lit cet historique (`GET_COFORM_ANSWER_HISTORY`). Une réservation valant pour une période, la modification ne porte que sur elle : un horaire changé pour l'année se modifie dans chaque période. Hook : `useUpdateSlotHours`, commun aux deux fiches — la fenêtre (`editing`, `open` / `close`), `submit` (contrôle sur les réservations relues, puis écriture) et `checkLive` (même contrôle sur les réservations en cache, pendant la saisie ; stable, comme `submit`, car dépendance de l'effet d'avertissement de la fenêtre) ; il invalide par préfixe `RESERVATIONS_PREFIX`, `ORGA_RESERVATIONS_PREFIX`, `RESERVATION_SLOTS_PREFIX`.

**Mesure d'usage — `reservations.usage`** (opt-in). Statut d'ouverture, heures scolaires et clubs, heures libres et taux d'occupation d'un équipement, calculés par `modules/observatoire/usage.ts` (testé) — une seule mesure pour la fiche, l'observatoire (champs `__usage.*`, cf. `doc/27-module-observatoire.md`) et le filtre `usageFilter`. **École ou club** : le type d'usager de la réponse d'abord (`fields.userType`, posé par l'import des plannings, valeurs accumulées « a | b » — scolaire si TOUTES sont dans `schoolUserTypes`), sinon le type de la fiche de l'organisation usagère (`schoolOrgTypes`, lu par `useUsagerTypesQuery` : recherche hors costum, comme l'annuaire), sinon « non précisé ». **Statut** : ouvert avec au moins un créneau de club en cours ou à venir, non ouvert avec des créneaux seulement scolaires ou non précisés, sans planning sinon. **Heures et taux** : la semaine type de l'équipement (`weeklyReservations`), chevauchements fusionnés (`computeEquipmentUsage`), rapportés à `referenceAmplitude` ; un équipement sans planning compte toute la plage libre sur sa fiche, mais n'a dans l'observatoire ni heures libres ni taux (`usageFields`) : les KPI, graphes, filtres et colonnes d'export qui les lisent ne portent que sur les équipements qui ont un planning. Sur la fiche équipement, visible de tous : une phrase de résumé sous les indicateurs (`formatUsageSummary`), une fois arrivés les types des fiches usagères et jamais sans eux, les cases libres de la grille marquées « Libre » en lecture seule pour qui ne peut pas réserver (le « + » reste aux admins), et la part de la plage occupée par chaque club sur sa ligne d'heures (`formatUsageShare`). Limite : une association sportive d'établissement ajoutée à la main a une fiche d'association, et compte comme club.

**Créneaux sur la liste — `card.slotsBand`, `usageSort`, `card.bookedHours`** (trois opt-in, indépendants). Les
réservations de la fiche (`list.preview.reservations`) sont lues UNE fois pour la page — la requête et le cache du
filtre « Créneau disponible » (`useSlotReservationsQuery`) —, jamais une par carte ; une carte sans l'option n'en lit
aucune. Un équipement « a des créneaux » quand il a un PLANNING : un créneau en cours ou à venir, la règle du « sans
planning » de la mesure d'usage (`plannedResourceIds`, `observatoire/usage.ts`) — une seule règle pour la bande, le
tri et le filtre « avec créneaux » des KPI de l'observatoire. La mesure est calculée une fois pour toutes les cartes
d'une page (`slotUsageOf`, mémo par tableau de réservations, `lib/slotUsage.ts`, lue par `useSlotUsage`).
- **`card.slotsBand`** (`poi-amenities`, `{color?}` — jeton de thème, défaut `accent`) : la bande de gauche d'un
  équipement qui a des créneaux prend cette couleur, et son taux d'occupation s'affiche sous le type (« 30 %
  d'occupation » ; « Avec créneaux » sans `reservations.usage`, faute de plage de référence) — la couleur n'est pas
  le seul signe, et la carte repliée le dit aux lecteurs d'écran. Une légende (`SlotsBandLegend`) se pose au-dessus
  de la liste et de la colonne du split, avec un sablier tant que les réservations ne sont pas lues : jusque-là, les
  bandes gardent leur couleur d'origine (`--card-border-left`).
- **`searchProStatic.usageSort`** (`{id?, label?}` ; exige `list.preview.reservations.usage`) : un sélecteur
  « Trier » (`UsageSortControl`) au-dessus des résultats — par nom (le tri du serveur, défaut), ou par taux
  d'occupation décroissant ou croissant, dans l'URL (`?tri=desc|asc`, `id` configurable). Le taux n'existe pas en base
  (`plannedRates`) : le serveur ne sait pas trier dessus. Trié, la vue liste lit donc tout le périmètre — celui de la
  carte (`mapAll`, même chargement, même cache) —, le classe côté navigateur (`sortByUsageRate`, `lib/usageSort.ts` :
  les équipements qui ont un planning d'abord, classés, puis les autres dans l'ordre du serveur ; tri stable) et
  l'affiche par tranches de 24 au défilement (`useProgressiveCount`) — une tranche de plus tant que le bas de la liste
  reste à l'écran ; un autre ordre ou une autre recherche ramènent à la première, pas un rafraîchissement en
  arrière-plan. Jusqu'à la fin du chargement, la liste par nom reste affichée, avec un sablier sur le sélecteur ; de
  même en cas d'échec (réservations ou périmètre complet), où « Réessayer » relance ce qui a échoué. La colonne du
  split, qui a déjà tout le périmètre, suit le même ordre ; la carte et l'observatoire embarqué gardent le leur.
- **`card.bookedHours`** (`profile`, annuaire d'usagers) : « Heures / semaine » et « Heures cumulées » de
  l'organisation, en deux petits indicateurs (`KpiCard size="sm"`, mêmes icônes et teintes que la fiche) — le total
  que sa fiche affiche à l'ouverture : mêmes équipements (`bookedResources.poiFilters`, contrôlé en UN appel sur tous
  les équipements réservés), même période par défaut, même calcul (`orgaBookedHours` et `bookedHours`,
  `lib/reservationHours.ts`, partagés avec `PreviewBookedResources`). Une réservation compte pour l'organisation que
  désigne son finder `userOrga` (`userId`), comme le périmètre de l'annuaire ; les réservations sont indexées une fois
  pour toutes les cartes (`orgaReservationsIndex`). Une organisation sans créneau affiche 0. Le bloc
  (`CardBookedHours`) est chargé en lazy : les autres annuaires ne téléchargent ni son code, ni les réservations.

**Fiche organisation : ajout de créneaux, période, placement.** Avec `booking` sur le bloc `reservations` de l'annuaire, chaque équipement listé porte un bouton « Ajouter un créneau » (admins ; avec `adminOnly: false`, tout membre connecté, et le clic d'un visiteur déconnecté ouvre la connexion, comme sur la fiche équipement) : `CoFormModal` pré-rempli et verrouillé sur l'équipement ET l'organisation (`buildReservationPrefill`, option `orga`), mêmes contrôles que la fiche équipement — en direct pendant la saisie, puis à l'enregistrement (`useBookingChecks`). Avec `periods`, même filtre « du … au … » et même défaut que la fiche équipement (`resourceGroupsInPeriod`). `bookedResources.placement: "column"` range la section dans la colonne de GAUCHE, la large, de `PreviewStructure`, la localisation à droite — personnes, informations et documents passant sous la localisation ; sur téléphone, la section vient avant la localisation (ordre de lecture). Une organisation sans réservation y garde la section, avec un message, plutôt qu'une colonne vide. Défaut `full` : pleine largeur sous la fiche, comportement historique.

#### Annuaire des organisations usagères — `searchProStatic.reservationUsers`

Liste d'organisations dont le périmètre est **calculé** à partir des réservations : les usagères (finder `userOrga`) d'au moins une réservation qui porte sur un équipement du périmètre du site. Aucun filtre de la recherche ne sait relier réservation, équipement et organisation — trois collections. Le périmètre suit seul les nouveaux créneaux (saisis ou importés), les nouvelles organisations et les équipements rattachés au site. Avec `includeCostumOrganizations`, les organisations rattachées au costum du site s'y ajoutent (étape 4).

```json
"reservationUsers": {
  "reservations": { "form": "…", "step": "…", "fields": { "finder": "…", "userOrga": "…", "user": "…", "activity": "…", "slots": "…" } },
  "poiFilters": { "type": "recoveryCenter" }
}
```

| Étape | Code | Appel |
|---|---|---|
| 1. Réservations rattachées à une organisation | `fetchReservationAnswers` (partagé avec `useReservationsQuery`/`useOrgaReservationsQuery`) | `answers.<step>.finder<step><userOrga>` `$exists`, pages de 100, plafond `SEARCH_ALL_DEFAULT_MAX_RESULTS` |
| 2. Parmi les équipements réservés, ceux du site | `fetchResourceIdsInPerimeter` | `_id: {$in}` + `poiFilters`, scopé au costum du site |
| 3. Organisations retenues → liste | `reservationUserIds` + `scopeFiltersToIds` (purs, testés) | la liste part avec `_id: {$in: […]}` |
| 4. Option `includeCostumOrganizations` : organisations rattachées au costum | `fetchCostumOrganizationIds` (via `searchCostumIds`, la pagination partagée avec l'étape 2) + `withCostumOrganizations` (pur, testé) | recherche `organizations` scopée au costum du site (`source.keys` ou `reference.costum`), identifiants seuls, lancée en même temps que les étapes 1 et 2 ; réunie aux usagères avant l'étape 3 |

- **SSR** : `prefetchReservationUsers` précharge le périmètre sous la clé du client (`SEARCH_QUERY_KEYS.RESERVATION_USERS`), puis la liste DÉJÀ restreinte — la page servie est la bonne, l'hydratation ne refait aucun appel.
- **Mémo serveur** : les étapes 1 et 2, la partie lourde (`fetchReservationPerimeter`), passent au SSR par le mémo des facettes (`facetCache`, 5 min par défaut, `SSR_FACET_CACHE_TTL_MS`), sous la clé de la liste sans `includeCostumOrganizations` : une page servie ne relit plus toutes les réservations du formulaire. L'étape 4 reste lue à chaque rendu : une association ajoutée apparaît dès le rechargement. Contrepartie : au rendu serveur, les réservations peuvent avoir jusqu'à une durée de vie de retard — un club hors costum n'y entre qu'au renouvellement du mémo qui suit son premier créneau. `useReservationUsersQuery`, côté client, ne passe pas par ce mémo.
- **`$in` vide jamais envoyé** : `SearchNew::searchFilters` ignore un `$in` vide et rendrait toutes les organisations. Aucune organisation possible → ni requête (client et SSR), liste vide — même convention que `parentIdsFilter`.
- **Périmètre absent** (chargement, échec) : la liste, la carte et l'export CSV ne partent PAS ; l'échec s'affiche comme celui de la liste, et « Réessayer » relance le périmètre.
- Un `_id.$in` déjà posé par une facette « par réponses » est **intersecté**, pas écrasé.
- `fields.userOrga` est requis (`refine` du schéma → `config:validate`). Une réservation sans identifiant d'organisation (texte historique seul) ne compte pas, comme dans la fiche organisation.
- Données publiques (endpoint `answerslist` sans authentification) : pas de dimension `userId` dans la clé.
- **Organisations rattachées** (`includeCostumOrganizations: true`) : le périmètre ajoute les organisations rattachées au costum du site — une association ajoutée depuis l'annuaire y figure avant son premier créneau. L'option entre dans la clé ; absente, elle n'y change rien (`undefined` est ignoré au hachage). Une organisation créée par le bouton « Ajouter » de la section y entre AUSSITÔT (`useAddCostumOrganization`, branché sur `onCreated` de la modale) : la relecture, qui relit toutes les réservations, peut prendre plusieurs secondes. Le formulaire invalide aussi le périmètre en déclarant `search-reservation-users` (préfixe de `SEARCH_QUERY_KEYS.RESERVATION_USERS`) dans `invalidateFn.params.searchKeys` : la relecture confirme en arrière-plan. Sans création, staleTime + refetch au remontage.

**Ajouter une association à l'annuaire** (patron d'ESS974, 100 % config) :

- `addButton.modal: "add-<id>"` ouvre un `costumForms.<id>` d'`organizations`, réservé aux admins du site (`adminOnly` par défaut) ;
- le formulaire déclare `costumSlug` = slug du site (obligatoire, préflight `costum-form-slug`) : la création passe par `me.costum(<slug>)` — résolu en direct pour un costum hors registre du SDK (`getcostumjson`, sinon `slug/getinfo`) — et le backend pose `source.key`/`source.keys` = slug du site : c'est ce rattachement que lit `includeCostumOrganizations` ;
- un stamp `tags` en `append`, sur `both`, garantit l'étiquette du finder de réservation (`params.finder<clé>.filter`) : sans elle, l'association ne pourrait recevoir aucun créneau ;
- `inject.extraFields.role: "admin"` fait du créateur l'administrateur de l'association, ce qui lui ouvre le bouton « Éditer » de la fiche `structure` ; `profiles.organizations.editModals` route vers le même formulaire, borné par la provenance (`sourceKeys` / `reference.costum`, cf. préflight `edit-modal-scope`) ;
- `duplicateCheck` cherche les organisations qui portent déjà l'étiquette (réseau entier, `notSourceKey`) : un club existant se réserve, il ne se recrée pas ;
- depuis le formulaire de réservation, `coform.finderAddNew` déclare ce même formulaire pour la question du finder « club usager » (`finder<étape><userOrga>: "add-<id>"`, cf. `doc/21`) : si le bouton « Ajouter » du finder est activé (`addNew`), le club créé porte l'étiquette ; sans la déclaration, le formulaire standard créerait un club sans elle, absent du finder comme de l'annuaire ;
- l'ajout reste réservé aux admins de deux façons : `profileAdd: false` garde le formulaire standard dans l'« Ajouter » des profils (sinon tout inscrit y créerait une association, rattachée au site donc listée), et la liste filtre sur l'étiquette (`baseParams.defaultFilters.$or.tags`) — une organisation créée ailleurs sur le site est rattachée elle aussi, par le costum ambiant, mais n'a pas l'étiquette.

### Facettes cliquables & navigation par filtre (`dropdownFilters`)

Mécanisme **générique et agnostique de l'entité** : une valeur affichée dans un preview (ou toute carte/cellule) qui correspond à un `dropdownFilter` du `searchHeader` devient **cliquable** pour filtrer le listing — pattern « recherche à facettes » (rebondir d'un équipement vers tous ceux qui partagent une caractéristique).

**Insight clé** : le lien « champ affiché → filtre » existe DÉJÀ en config, car chaque `dropdownFilter` déclare son `field` (le champ `serverData` qu'il indexe). Le filtre est donc **dérivé du `field`**, jamais codé en dur par site/path.

#### `lib/dropdownFilters.ts` — helpers purs (Layer 0)

Source unique, sans React, testée (`dropdownFilters.test.ts`) :

| Export | Rôle |
|---|---|
| `keyFor(filterId, optionId)` / `splitKey(key)` | Contrat unique de clé `searchByFields` (`filterId:optionId`), écriture ET lecture |
| `normalizeFilterValue(s)` | Normalisation **déterministe** : diacritiques + minuscules + suppression des caractères `(`/`)` seuls (garde le contenu : `Individuel(s)`→`individuels`) + variantes d'apostrophe + espaces autour du `/`. **Pas** de matching substring (élimine les faux positifs ordre-dépendants) |
| `resolveDropdownOption(filter, value)` | id exact → value normalisée → label normalisé → l'une des `values` de l'option (en DERNIER : rien de ce qui se résolvait ne change) → `null` |
| `dropdownOptionEntry(filter, fieldName, option, variants?)` | Entrée `searchByFields` d'une option cochée — **source unique** de l'en-tête et de `dropdownFilterToState`. `values` priment, puis `variants` (passées par la seule navigation par facette, comme avant), puis `value ?? id` ; `match: "token"` ajoute `type: "token"` |
| `getDropdownFilterOwner(config, filterId, preferPathname?)` | Page propriétaire + filtre (scan de tous les `searchHeader`, mergés par id) — remplace tout path en dur |
| `findFilterByField(config, field, preferPathname?)` | Idem par `field` `serverData` (dérivation champ → filtre) |
| `dropdownFilterToParam(params, filter, ids)` | Miroir URL `?filterId=ids` ; ids vide → suppression |
| `dropdownFilterToState(setSelected, setSearchByFields, filter, ids)` | Écrit `PageFilters`, sémantique **REPLACE** (prefix-clean + field par option `option.field ?? filter.field`) |
| `resolveServerDataPath(serverData, path)` | Lecture dot-path (`address.postalCode`) |
| `toFacetTokens(value)` | Tokens d'un champ : array → strings, `"a, b"` → `["a","b"]`, number/bool → `[String]` |

> Ces helpers écrivent **exactement** les mêmes shapes que `SearchHeaderSection` lit (`keyFor`) : la feature marche par **compatibilité de contrat**, sans refactorer le header.

#### Champs multi-valeurs — `match: "token"`

Un `dropdownFilter` compare par défaut **à l'identique** (`{ champ: { $in: [...] } }`). Sur un champ
qui stocke plusieurs valeurs dans une chaîne (`"Etablissement scolaire, Complexe sportif"`), toute
fiche multi-valeurs est ignorée : « Clubs sportifs » ne trouvait qu'**un** équipement à Saint-Paul
quand 241 portent cette valeur. `"match": "token"` sur le filtre fait comparer la valeur comme
**élément entier** de la liste (`lib/tokenMatch.ts`) :

- motif `(?:^|,)\s*(?:v1|v2)\s*(?:,|$)`, valeurs **échappées**, sensible à la casse comme `$in` ⇒
  **sur-ensemble strict** de l'égalité (vérifié sur 81 options des 3 sites équipements : 0 fiche perdue) ;
- transport : `$regex` Mongo posé sous `filters.$or = { $and: [...] }`, le canal que le backend legacy
  recopie brut (cf. `mongoFilters.ts`) — le ET avec les autres filtres et le périmètre est préservé ;
- ⚠ ne PAS utiliser la forme tableau `{ champ: [v] }` : `SearchNew::searchFilters` y entoure la valeur
  de `.*` **sans l'échapper** (« Individuel(s) », « Aérodrome/aéroport » cassent), et avec deux
  valeurs ou plus sa boucle combine les conditions de travers.

Sans filtre `token` coché, la sortie de `searchByFieldsToQuery` est identique octet pour octet.

#### Option à plusieurs valeurs — `values`

Une option peut interroger **plusieurs** valeurs à la fois (en OU) : `"values": ["97400", "97490"]`
prime sur `value`. Usages : regrouper des codes postaux par commune (ESS974 — « Saint-Denis (97400 /
97490) », sans virgule dans le libellé, cf. doc 27) ; couvrir les graphies d'une même valeur — l'import du recensement écrit « Salle(s) de
réunion/cours », le formulaire de saisie (liste `equip_loc_type` de l'entité) « Salle(s) de réunion /
cours ». Un jeton égal à l'une des `values` désigne l'option : la facette cliquable « 97490 » d'une
fiche et un ancien lien `?poi-postalCode=97490` tombent sur la commune. Distinct des `variants` d'une
source dynamique (`optionsFrom`), que l'en-tête **n'interroge pas** — volontairement inchangé : les lui
faire interroger changerait les résultats de parent62, institut-bleu et du bassin de vie de Saint-Paul.

#### `useDropdownFilterNav()` — hook route-aware (Layer 1)

`hooks/useDropdownFilterNav.ts` — expose `navigateToFilter(filterId, value, onClose?)` et `navigateToFacet(field, value, onClose?)`. Résout le filtre + sa page propriétaire depuis la config, puis :

- **Même route** (`owner.pathname === current`) : **UNE** mutation `setSearchParams` atomique (supprime le `previewParam` + pose le filtre, `{replace, preventScrollReset}`) + `dropdownFilterToState` (écriture `PageFilters` — **obligatoire**, car l'hydratation URL→état du `searchHeader` est *one-time* au montage) + fermeture brute. **Pas de `setTimeout`, pas de `navigate`.**
- **Route différente** (observatoire, command palette, autre page) : `navigate(owner.pathname?filterId=optionId)` (PUSH → Back revient à l'origine) + `onClose`. L'hydratation au montage de la page cible applique le filtre depuis l'URL (on n'écrit PAS `PageFilters` : provider hors scope).

> **Mutation unique** : deux `setSearchParams` dans le même cycle voient le même `prev` (React Router) et s'écraseraient — d'où le `PreviewNavContext` optionnel (`{ previewParam, closeRaw }`) fourni par `SearchListView` pour fermer sans re-toucher l'URL. Contrainte connue : depuis la **command palette** montée hors `PageFiltersProvider` (`RootLayout`), le cas *même-route* n'applique pas le filtre (comme avant) → le cross-route reste le chemin nominal.

#### `<ClickableFacet field token>` — primitive (Layer 2)

`components/ClickableFacet.tsx` — rend un `token` cliquable **si** un `dropdownFilter` indexe `field` ET résout le token (sinon **texte simple** — jamais de lien mort → dégradation propre sur un site où le filtre n'existe pas). Le contenu affiché (`children`) peut différer du `token` de résolution (ex. code postal `token="97400"` affiché « 97400 Saint-Denis »). Utilisable par n'importe quel preview/entité.

#### `preview.type: "facets"` — renderer générique config-driven

`components/preview/PreviewFacets.tsx` — preview **piloté par la config**, zéro code par site : rend l'en-tête (image/nom/adresse via `useItem`) puis les `preview.facets` déclarées, chacune via `<ClickableFacet>`.

```json
"preview": {
  "type": "facets",
  "facets": [
    { "field": "equip_type_name", "label": { "fr": "Catégorie" }, "icon": "tag" },
    { "field": "address.postalCode", "label": { "fr": "Code postal" }, "icon": "map-pin" }
  ]
}
```

Chaque facette : `{ field, label?, icon? }` (`PreviewFacetSchema`). `field` supporte le dot-path ; les valeurs multiples (`coerce:stringArray` ou `"a, b"`) sont splittées en tokens. L'axe **bespoke** reste disponible (un `preview.type` dédié comme `poi-amenities` compose la même primitive) — cf. le dispatch `Preview.tsx` (générique `default`/`facets` ↔ variantes sur-mesure).

Options : `width` (largeur de la modale, ex. `"3xl"`) et `showDescription` (défaut `true` — la
description de l'entité sous le titre ; hauteur bornée `max-h-[85vh]`, valable tiroir ET modale).
Usage type : `/annuaire` institut-bleu — `card.detailsMode: "dialog"` + `preview.type: "facets"`
(aperçu métier sans navigation vers le profil). ⚠ une facette sur un champ indexé par un
`dropdownFilter` d'une AUTRE page devient cliquable **vers cette page** (`findFilterByField` scanne
toute la config) — ne déclarer que des champs neutres, ou assumer la navigation.

#### Options d'un filtre depuis `costum.lists` — `optionsFrom`

Un filtre (dropdown ou `filterGroups`) peut tirer ses options d'une ou plusieurs **listes déclarées du
costum** au lieu d'options figées :

```jsonc
{ "field": "tags",    "optionsFrom": { "list": "tagsDocument" } }        // costumSlug optionnel (défaut : site)
{ "field": "themes",  "optionsFrom": { "list": ["themes", "themesPoi", "themesEvents"],
                                       "withDeclared": true } }          // plusieurs listes + socle déclaré
```

**La FORME de chaque liste est détectée automatiquement** (`@/lib/listSources`, `isDynamicList`) :
statique (tableau/map) → lue en mémoire dans le costum déjà chargé, aucune requête ; recette
(`{collection, distinct, where}`, badges) → résolue par `costum/co/listvalues`. Le rédacteur de config
n'a donc pas à savoir sous quelle forme la liste est déclarée en base — se tromper ne produisait aucune
erreur, juste un repli silencieux sur les options figées. `optionsKey`, qui désignait autrefois
explicitement la voie statique, reste accepté comme **alias déprécié** de `optionsFrom.list`.

**Plusieurs listes = fusion**, dans l'ordre déclaré (la première où une valeur apparaît fixe sa
graphie). Cas d'usage : un même champ alimenté depuis plusieurs collections, qui demande alors une
recette par collection (parent62 : `themes` est écrit sur `poi` ET sur `events`). Les `variants`
(graphies regroupées) sont **unis entre listes** — sans quoi le filtre n'interrogerait qu'une graphie
et raterait silencieusement les fiches de l'autre collection.

**`withDeclared`** fait des `options` écrites en config un **SOCLE** fusionné en tête, au lieu d'un
simple repli de chargement : elles gardent alors leur **libellé i18n** (et leur couleur, leur `level`),
là où une valeur venue de la base s'affiche en `capitaliser(valeur)`. Opt-in délibéré : fusionner
partout ferait réapparaître des valeurs de config absentes de la base, donc des filtres qui ne rendent
rien.

**`optionsReady`** signifie « toutes les sources ont répondu », jamais « on a déjà de quoi afficher » —
`FiltersSection` s'en sert pour retarder l'hydratation URL. Annoncer « prêt » trop tôt (ce qu'un socle
non vide rend tentant) laisse l'hydratation s'exécuter avant l'arrivée des valeurs, puis l'effet de
lecture rejoué **efface la sélection par défaut**.

`useDynamicFilterOptions` interroge l'endpoint `costum/co/listvalues` (existe côté legacy ET Node,
byte-vérifié) qui résout la liste **hors du cache costum** (valeurs fraîches — une valeur saisie
librement apparaît aux suivants). Garde-fou serveur : le client demande une liste par son NOM, la
déclaration en base porte collection/champ/filtre — une liste non déclarée n'est pas résolvable.
Pagination : plafond client 300 (couvre 7 des 8 listes du parc) ; au-delà, la réponse porte
`total`/`truncated` et la **recherche re-interroge le serveur** (`q`, forme canonique sans
accents/casse, `limit` ≤ 5000) — mesuré : « Zooplancton », rang 1208/1209, trouvé via la saisie.
Sans `optionsFrom` ni `optionsKey`, rien ne change (les options déclarées font foi) et aucune requête
n'est émise. Les libellés sont capitalisés à l'AFFICHAGE seul (la valeur filtrée reste byte-fidèle).

### Cartes news dans la recherche (CardNews et PreviewNews)

Le module search sait rendre des **actualités** (`News`) comme n'importe quelle
entité de résultat — utilisé par les pages type `/actualites` (commit `174e7953`).
Deux nouveaux type strings s'ajoutent aux axes carte/détail :

- **`list.card.type: "news"`** → `CardNews`
  (`components/card/CardNews.tsx`) — carte **éditoriale text-first**. Normalise
  l'item via `useFormatNews` (même source que le mur profil : auteur / avatar /
  date / portée / compteurs) et aplatit le markdown en clair via `newsExcerpt`.
  Trois layouts selon la donnée : extrait **+ image** (vraie news avec média),
  extrait **plein cadre** (news sans image, fondu de coupe) ou **ligne-entité
  citée** (item de fil `activityStream` : « a créé / partagé / modifié [object] »
  + vignette). Tags limités par `card.tagLimit` (repli **code** 3), pied
  d'engagement (votes / commentaires) + affordance « Lire ».
- **`list.preview.type: "news"`** → `PreviewNews`
  (`components/preview/PreviewNews.tsx`) — détail **pleinement fonctionnel** : il
  embarque le **même** `NewsDetailPage` que le mur profil en mode `embedded`
  (commentaires / votes / actions selon permissions) sous un bandeau mince
  (étiquette « Actualité » + CTA permalien « Voir en page »). L'entité **porteuse**
  est résolue via `resolveHostEntity` / `targetRef` (`modules/news/lib`), le
  permalien construit par `buildNewsDetailUrl` (fallback `/profil/:slug`). Le CTA
  est masquable via `list.preview.showDetailLink: false`.

Comme `SearchEntity` (lib) n'inclut pas `News` (serverData hétérogène), le type
local **`SearchListEntity = SearchEntity | News`** (schema.ts) élargit tous les
generics search (`SearchListViewProps`, `SearchCardProps`, `PreviewProps`… tous
défaut `SearchEntity`) ; `SearchCard` / `Preview` **castent** l'item en `News` au
point de dispatch (`case "news"`).

### Cartes et previews génériques config-driven (testimonial, resource)

Deux familles **Card + Preview entièrement config-driven** (elles remplacent
l'ancienne implémentation « parole » spécifique à parent62, supprimée) : le
composant ne connaît **aucun** nom de champ ni couleur de site — tout vient d'un
contrat de config lu par un hook normalizer.

**Contrats de config** (`schema.ts`, exportés) — posés dans `list.testimonial` /
`list.resource` (à côté de `list.card` / `list.preview`) :

- **`TestimonialConfSchema`** (`TestimonialConf`) — champs `.partial()` : `design`
  (enum `["bubble"]`), `quoteField`, `titleField`, `dateField`, `subtitleField`,
  `audioField`, `imageField`, `badge` (`{field, colors?}`), `accent` (`{field, colors?}`),
  `facets` (`PreviewFacetSchema[]`). Replis **code** appliqués par
  `useTestimonialData` (config jamais parsée par Zod au runtime) : `design`→`bubble`,
  `quoteField`→`description`, `titleField`→`name`, `dateField`→`created`,
  `audioField`→`medias`, `imageField`→`profilMediumImageUrl` puis `profilImageUrl`
  puis la 1re image de `medias`.
- **`ResourceConfSchema`** (`ResourceConf`) — `.partial()` : `design` (enum
  `["card"]`), `titleField`, `descriptionField`, `dateField`, `imageField`, `badge`
  (`{field, colors?, icons?}`), `cityField`, `urlsField`, `mediasField`, `facets`.
  Replis code (`useResourceData`) : `design`→`card`, `name`, `description`,
  `created`, `profilMediumImageUrl`, `badge.field`→`category`,
  `address.addressLocality`, `urls`, `medias`.

**Dispatch à deux niveaux** : `card.type` / `preview.type` sélectionne la famille
(`CardTestimonial` / `CardResource`, `PreviewTestimonial` / `PreviewResource` —
coques `export default`), puis la coque dispatche sur `list.<type>.design` vers le
design concret (`CardTestimonialBubble` / `CardResourceCard`,
`PreviewTestimonialBubble` / `PreviewResourceCard`). Card ↔ Preview partagent le
même contrat → cohérence par construction.

**Hooks normalizers** (`hooks/`) — lisent `serverData` par dot-path
(`resolveServerDataPath`) + splits multi-valeurs (`toFacetTokens`), appliquent les
replis code et résolvent les couleurs :

- `useTestimonialData(item, cfg)` → `TestimonialData` (quote / title / date /
  badge+couleur / accent / audio 1er média / facets).
- `useResourceData(item, cfg)` → `ResourceData` (image héros, badge + icône de
  type, ville, liens, galerie / documents / audio / vidéo **splittés depuis
  `medias` indexé**, facets).
- `useResourceEntity({slug|id})` → charge le **POI complet** (`entityBySlug` ou
  `api.poi`) pour la galerie / documents / audio / vidéo complets (`about.images` /
  `about.files`, classés par **extension**) — la donnée indexée `medias` ne porte
  qu'un sous-ensemble.

**Lib partagée** `lib/testimonial.ts` : `valueColor(value, {map})` (couleur d'une
taxonomie — map de config matchée par `normalizeFilterValue`, sinon palette
déterministe `var(--chart-*)`), `bubbleTint(color)` (teintes `color-mix`
clair/sombre), `firstMediaUrl(medias, kind)`, `hostname(url)`.

Les repères (taxonomies) réutilisent le mécanisme **facettes** générique (`facets`
= `PreviewFacetSchema[]`, rendus en `ClickableFacet`). Pour activer une ressource
ou un témoignage, poser **3 clés** explicites : `list.card.type`,
`list.preview.type` et le bloc `list.<type>` correspondant. Dans une liste
**hétérogène**, ces 3 clés vivent dans une RÈGLE plutôt qu'au niveau de la liste
(§ suivant).

### Rendu PAR ITEM des listes hétérogènes (`list.itemRules`)

**Le problème.** Une recherche globale sans filtre de type mélange articles,
paroles, ressources, événements, projets et structures dans la même grille. Le
presenter ne peut alors pas venir du filtre coché — il doit se décider sur la
donnée de **chaque item**.

**Le principe.** On n'ajoute pas de prop au pipeline : on fait **varier la valeur
de `list`**. `resolveListItemConf(item, list)` (`lib/resolveListItemConf.ts`)
renvoie la conf effective d'un item ; tout l'aval (`SearchCard`, `Preview`,
`SwitchDetailsMode`, `Card`/`PreviewTestimonial`, `Card`/`PreviewResource`) est
**inchangé**. Deux corollaires :

- carte et détail sortent de la MÊME résolution → l'incohérence est impossible
  par construction ;
- sans `itemRules`, la fonction renvoie `list` **par identité référentielle**
  (`expect(...).toBe(list)`) → non-régression prouvable et mémoïsation aval
  préservée. La fonction est **pure** (ni `window`, ni `Date`, ni `Math.random`)
  → SSR ≡ hydratation.

**Le prédicat `when`** utilise la grammaire `PredicateJson` du formEngine — la
même que `visibleIf` / `requiredIf` (cf. [doc/28](28-module-formengine.md)) et
que les `iconRules` de la palette (cf. [doc/17](17-module-command-palette.md)).
Il est évalué contre `entityMatchData(item)` = `{...serverData, collection,
sourceKey, sourceKeys}` derrière un Proxy qui résout les chemins pointés
(`src/lib/entityMatch.ts`). **La première règle qui matche gagne** ; une règle
**sans `when`** est un catch-all, à placer **en dernier** (en tête elle masque
tout). Si aucune règle ne matche, on garde `list`.

> ⚠ **Deux pièges, tous deux silencieux.**
> 1. `serverData.type` a **deux sémantiques** : sous-type POI
>    (`article`/`affiche`/`recoveryCenter`) mais sous-type d'ORGANISATION
>    (`NGO`/`Group`/`Cooperative`…) sur `collection: "organizations"`. Toujours
>    ancrer une règle sur `collection` **avant** `type`.
> 2. Un champ **non projeté** par `baseParams.defaultFields` vaut `undefined` :
>    la règle ne matchera **jamais**, sans erreur. Un `console.warn` DEV nomme
>    les champs manquants au premier item, et `tests/preflight/list-item-rules.test.ts`
>    le gate sur toutes les configs du parc.

**Sémantique de fusion** — à connaître, c'est la source de bugs :

| Clé de la règle | Appliquée comment | Pourquoi |
|---|---|---|
| `card`, `preview` | **fusionnées** (shallow) sur la base | `tagColors`, `detailsMode`, `width` posés une fois au niveau page restent hérités |
| `testimonial`, `resource` | **remplacent** | fusionner deux contrats de mapping produirait un contrat Frankenstein indébuggable |
| `itemAction` | **remplace** | atomique |
| entre règles | aucun cumul — la 1ʳᵉ gagne entièrement | invariant partagé avec `iconRules` et `editModals` |

**`list.itemAction`** route le clic. `resolveItemClick` (`lib/itemAction.ts`) est
la source unique, partagée par la liste et la popup de carte :

| `kind` | Effet | Champs |
|---|---|---|
| `preview` (défaut) | ouvre le détail (`SwitchDetailsMode`) | — |
| `profil` | navigue vers `/profil/:slug` | — |
| `link` | navigue vers un gabarit | `to` (`:slug`), `toById` (`:id`, repli), `newTab` |

Toute action **inexploitable** retombe sur le détail : un `link` sans slug ni id,
un `profil` sur un item sans slug. On ne navigue jamais vers une URL trouée.

> ⚠ **Trois `itemAction` homonymes** coexistent dans le repo :
>
> | Clé | Schéma | Portée |
> |---|---|---|
> | `list.itemAction` / `itemRules[].itemAction` | `ListItemActionSchema` (`preview`\|`profil`\|`link`) | clic sur une **carte de liste** |
> | `map.itemAction` | inline `{kind: "profil"\|"preview"}` | bouton de **popup carte** — sert de défaut quand la règle n'en porte pas |
> | `commandPalette.entitySearch.itemAction[ByType][BySubType]` | `EntityItemActionSchema` | clic sur un résultat de **palette** |

**Exemple** (`config.prod.parent62.json`, page `/recherche`) :

```json
"itemRules": [
  {
    "id": "poi-article",
    "when": { "and": [
      { "field": "collection", "op": "eq", "value": "poi" },
      { "field": "type",       "op": "eq", "value": "article" }
    ]},
    "card": { "type": "resource" },
    "resource": { "design": "card", "titleField": "name", "descriptionField": "shortDescription",
                  "dateField": "created", "imageField": "profilMediumImageUrl" },
    "itemAction": { "kind": "link", "to": "/blog/:slug", "toById": "/blog/id/:id" }
  },
  {
    "id": "poi-parole",
    "when": { "and": [
      { "field": "collection", "op": "eq", "value": "poi" },
      { "field": "type",       "op": "eq", "value": "affiche" }
    ]},
    "card":    { "type": "testimonial", "detailsMode": "dialog" },
    "preview": { "type": "testimonial", "width": "2xl" },
    "testimonial": { "…contrat identique à celui de /temoignages…" }
  }
]
```

Pas de catch-all ici : les collections non couvertes retombent sur `list.card`,
qui joue le rôle de filet.

### SearchMap et vue carte

`SearchMapWrapper` : charge la carte en client-only via `useClientModule()`
(MapLibre accède à `window`/WebGL → jamais en SSR). `SearchMap` : carte
**MapLibre GL** via `react-map-gl/maplibre` (composant `<Map>`). Clustering
**supercluster** (regroupement selon le bbox+zoom courant) → marqueurs HTML
`<Marker>` (`SearchMapMarkers.tsx`) ; chaque point ouvre un `<Popup>`.

**Vues customisables (pattern dispatcher, comme `SearchCard`)** : le **marqueur**
et la **popup** suivent le modèle dispatcher + composants-variants. Le marqueur :
`SearchMapMarkers` dispatche sur le `kind` résolu (cf. `markerVisual.ts` ← config
`map.marker`) vers `mapMarker/MapMarker<X>.tsx` (Pin / PinIcon / Circle / CircleIcon /
Icon / Avatar) —
**non-lazy** (rendu par point ; un Suspense par marqueur serait coûteux). La
popup : `SearchMapPopup` dispatche sur `map.popup.type` vers
`mapPopup/MapPopup<X>.tsx` en **`lazy()`** (un chunk par page, comme
`SearchCardDetailed`). Pour ajouter une vue : créer le fichier variant
(`export default`), l'importer dans le dispatcher, ajouter le `case`. Variantes : `default`,
`resource-place` (lieu de l'annuaire des ressources : liste de ses services ; chaque ligne appelle
`onOpenItem(entry)`, qui ouvre le détail de CETTE entité et non de l'item du repère).
La popup reçoit le `t` complet de `SearchMap` (`MapPopupProps.t(key, fallback?, params?)`) : un
libellé au pluriel passe `{ count }` et laisse i18next choisir la clé `_other`.

> ⚠️ Ne pas confondre avec `ProfileMapLeaflet` (module profil) qui reste sur
> **Leaflet** (`loadLeaflet.ts`, `lib/mapTiles.ts` — tuiles **raster**). Les
> deux moteurs cohabitent et sont dans des chunks séparés (`maps-vendor` =
> Leaflet, `maplibre-vendor` = MapLibre/MapTiler) : une fiche profil ne tire
> pas le SDK MapTiler, et inversement.

**Fond de carte** (`lib/mapStyles.ts`) : avec la variable d'environnement
`VITE_MAPTILER_API_KEY` (jamais dans le config versionné — `.env` en dev,
injectée dans `window.__ENV__` par le prod-server, passthrough
docker-compose), la carte utilise les **styles VECTORIELS MapTiler** via
**`@maptiler/sdk`** (branché comme `mapLib` du `<Map>` ; `config.apiKey` posée
au chargement du chunk). On passe juste l'**ID de style** — le SDK l'expanse en
`style.json` avec la clé, **aucune URL construite à la main**. Style par thème
**configurable par site** via `integrations.map` : `styleLight` (déf.
`streets-v4`) / `styleDark` (déf. `streets-v4-dark`) — ids MapTiler
(`outdoor-v2`, `dataviz`, `satellite`…). La bascule light↔dark = changement de
`mapStyle` (react-map-gl restyle sans toucher aux `<Marker>`/`<Popup>` React).
**Sans clé : repli automatique** sur un style **raster** MapLibre minimal (OSM
light / Carto Dark Matter), MapLibre standard (sans SDK) — aucun site ne casse.

**Chargement de la vue carte** (progressif — même mécanique que
l'observatoire) : la carte ne fait plus un `indexStep: 0` tout-en-1-appel ;
elle passe par **`useSearchAllResults`** (hook dédié, queryKey
`searchCostum[Static]MapAll`) — pages de **500** enchaînées séquentiellement
par le **paginator SDK** (`page.next()` ; sondé : un `indexMin` manuel est
IGNORÉ par le backend, avec ou sans `mapUsed`), plafond **5000**
(`maxResults`), **cache 30 min/1 h** (re-toggle liste↔carte instantané),
`mapUsed: true` conservé dans le payload (sémantique backend préservée).
`indexStepMap` en config : taille de page (déf. 500) ; `0` restaure le
tout-en-1-appel legacy. Côté rendu, l'index supercluster est **reconstruit à
chaque page** (opération bon marché) et seuls les marqueurs du viewport sont
posés en DOM ; `fitBounds` ne joue qu'à la 1ʳᵉ page d'un périmètre (carte non
contrôlée : `initialViewState` + ref) — le viewport de l'utilisateur est
préservé pendant le chargement. `MapProgress` affiche la progression « X / Y »
et l'alerte de plafond.

**Ouverture de la vue carte dans `searchProStatic`** (carte seule ET split) :
tout CLIC qui ouvre la carte — « Carte » / « Liste + carte » des deux en-têtes,
bascule depuis l'observatoire — passe par `openMapView`, qui fait défiler la
page (`window.scrollTo`, smooth) pour caler le haut de la vue sous la barre de
navigation. Jamais au chargement : une page qui démarre sur la carte garde son
en-tête visible. La vue mesure l'écran VISIBLE sous la barre —
`calc(100dvh - var(--map-top))`, repli `vh` (`MAP_VIEW_HEIGHT` ;
`SPLIT_COLUMN_HEIGHT` retranche en plus le `py-4` du split) — donc, une fois
calée, elle occupe tout l'écran sans être coupée en bas. `--map-top` (posé sur
la racine de la section) = `headerStickyOffsetPx(config.header)`
(`components/layout/header/headerOffset.ts`, tenu en phase avec le JSX des
headers par `tests/preflight/header-offset.test.ts`), 0 si la barre défile
avec la page ou si la page a `hideHeader`. Deux contraintes non devinables :
la boîte n'est PAS `flex-1` (dans la colonne flex sans hauteur de la section,
une base de 0 % ferait ignorer sa hauteur et la carte, en absolu, s'effondrerait) ;
et `SearchMapWrapper` (lazy) est entouré d'un `Suspense` LOCAL dont le squelette
occupe la même boîte — sans lui, la frontière de la SECTION prend le relais au
1er affichage, la page raccourcit et le défilement perd sa cible. Hors de
`searchProStatic` (agenda, ampli, `searchPro`), rien ne change.

**Options `map` de la section** (`MapConfSchema`) :
`map.itemAction: {kind: "profil"|"preview"}` — action du bouton de la popup
(défaut `preview` : détail `SwitchDetailsMode` avec `list.card`/`list.preview` ;
`profil` : navigation `/profil/:slug`) · `map.initialZoom` — zoom initial ·
`map.layout: "full"|"split"` — plein écran (défaut) ou split liste+carte · `map.splitRatio:
"40-60"|"50-50"|"60-40"` — répartition largeur liste/carte du split (défaut `40-60`,
liste étroite 1 colonne + carte large, aligné sur l'agenda ; les ratios plus larges
passent la liste à 2 colonnes) · `map.marker`
— apparence des marqueurs (cf. ci-dessous). La **popup** est un
**vrai composant React** (plus de `renderToString` ni de `window.dispatchEvent`) :
le bouton appelle directement `onAction` (handler React fourni par `SearchMap`).
En dev, `window.__searchMapDebug = {map, index, clusters}` permet de piloter la
carte depuis la console/les tests navigateur.

**Marqueurs (`MarkerConfSchema`)** — configurables **par site** via
`integrations.map.marker` (défaut du site) ET **par section** via `map.marker`
(surcharge champ par champ ; sinon repli sur le défaut intégré). **Deux étages**
(cf. `lib/markerVisual.ts`) : `by` **choisit** le marqueur d'après la donnée, la
chaîne de repli le **rend**.

**Étage A — `by` : un marqueur PAR VALEUR d'attribut.** `path` est un dot-path
`serverData` (valeur string/nombre/booléen, ou **tableau** → la première valeur
de l'item présente dans `mapping` gagne, l'ordre de l'item faisant foi) ; chaque
cas de `mapping` est un marqueur **partiel fusionné** sur le marqueur de base ;
`default` couvre les valeurs **non listées** (sans lui, le marqueur de base sert
de défaut).

```jsonc
"map": {
  "marker": {
    "style": "pin", "color": "primary",          // marqueur de BASE (hérité par les cas)
    "by": {
      "path": "equip_type_famille",              // ⚠ à projeter dans baseParams.defaultFields
      "mapping": {
        "Bassin":                  { "color": "chart-1" },                  // hérite style: pin
        "Terrain de grands jeux":  { "style": "circle", "color": "chart-2" },
        "Salle multisports":       { "iconUrl": "/images/x/salle.svg", "iconSize": 28 }
      },
      "default": { "color": "chart-5" }          // valeurs non listées
    }
  }
}
```

Deux pièges, tous deux **silencieux** :
- `path` **absent de `baseParams.defaultFields`** vaut `undefined` → aucun cas ne
  matche, tous les marqueurs tombent sur le défaut (même piège que `list.itemRules`) ;
- un cas qui déclare un **sélecteur de rendu** (`useItemImage`, `colorBy`,
  `iconUrl`, `style`) remplace **tous** ceux du marqueur de base — sans cette
  règle, un `iconUrl` de base masquerait le `style: "pin"` d'un cas (l'icône
  gagne plus haut dans la chaîne). Le cas n'hérite alors que de
  `color`/`borderColor`/`iconSize`/`iconAnchor`.

**Étage B — chaîne de repli** du marqueur choisi, par **priorité** :
1. `useItemImage: true` ET l'item a une image → **vignette RONDE** de l'item ;
2. `colorBy` ET une valeur de l'item mappée → pin (ou pastille si
   `style: "circle"`) **coloré par valeur** (code couleur par territoire) —
   prioritaire sur le jeton `color`, seul le remplissage vient du mapping ;
3. `iconUrl` → **icône custom** (image/SVG brandée — URL relative préfixée par
   `baseUrl`, ou absolue ; `iconAnchor` `"bottom"`/`"center"`) ;
4. `style: "pin"` / `style: "circle"` / `icon` (+ `color` en **jeton de thème** :
   `primary`/`secondary`/`accent`/`chart-1..5` ; `borderColor` déf. `background`)
   → goutte SVG ou pastille ronde, portant le **pictogramme lucide** d'`icon`
   en son centre quand il est déclaré (`icon` seul implique la goutte) ;
5. sinon → pin par défaut (primary).

**`iconSize` — taille de TOUTES les formes.** Le champ ne concerne pas que
`iconUrl` : il dimensionne la forme retenue par la chaîne ci-dessus, quelle
qu'elle soit, et met le pictogramme lucide à l'échelle avec elle. Sans lui,
chaque forme garde sa taille historique :

| Forme | Déclencheur | Défaut |
| --- | --- | --- |
| vignette de l'item | `useItemImage` | 36 px |
| pastille ronde | `style: "circle"` | 30 px |
| goutte | `style: "pin"`, `icon`, ou aucun | 34 px |
| icône custom | `iconUrl` | 34 px |

Bornes : 8–128 px. Déclaré dans `integrations.map.marker`, il s'applique donc à
toutes les sections du site — y compris aux vignettes et aux pastilles, pas
seulement aux icônes custom. Comme tout champ de `MarkerVisualConf`, un cas de
`by` peut le surcharger au cas par cas (ce n'est pas un sélecteur de rendu : il
se fusionne sur le marqueur de base au lieu de le remplacer).

**`icon` vs `iconUrl`** — les deux mettent un pictogramme sur la carte, mais
`icon` est un nom **lucide** (kebab-case, catalogue de 1901 noms validé par
l'audit `icone-inconnue`) rendu par `DynamicIcon` DANS la goutte ou la pastille :
aucun asset à fournir, le marqueur reste aux **jetons de thème** et suit
light/dark. `iconUrl` est une **image** servie par le backend, qui remplace la
forme entière et ignore le thème — et dont le chemin relatif est préfixé par
`getBaseUrl()` (backend), pas par le site : un `/images/<slug>/x.svg` ne
résoudra pas. `iconUrl` gagne sur `icon` s'ils sont déclarés ensemble.

```jsonc
"marker": {
  "style": "pin", "color": "primary",
  "by": {
    "path": "equip_type_name",
    "mapping": {
      "Bassin sportif de natation": { "color": "chart-1", "icon": "waves" },
      "Terrain de football":        { "color": "chart-2", "icon": "goal" },
      "Boucle de randonnée":        { "style": "circle", "color": "chart-4", "icon": "footprints" }
    },
    "default": { "color": "secondary", "icon": "circle-dashed" }
  }
}
```

`colorBy` ne change que la COULEUR d'un même marqueur ; `by` change le marqueur
ENTIER (forme, icône, vignette) — les deux se combinent (un cas de `by` peut
porter son propre `colorBy`).

```jsonc
// par site (config racine) :
"integrations": { "map": { "marker": { "iconUrl": "/upload/pin.png", "iconSize": 40 } } }
// surcharge ponctuelle d'une section :
"map": { "marker": { "style": "circle", "color": "chart-2" } }
```

### SearchBubbleChart

Graphique en bulles pour visualiser la distribution des entités par catégorie. Activé via `enableGraph: true`. Rendu via D3 circle-packing (`import * as d3`, `d3.pack`, `<svg>` brut) — aucune dépendance Recharts. Clic sur une bulle → ouvre les détails via `graphDetailsMode`.

### FranceRegionsMap

Carte choroplèthe des régions françaises. Activée via `enableRegions: true` (mode `"regions"`). Utilise des données GeoJSON et D3 pour le rendu SVG. Clic sur une région → navigue vers `regionsTarget.path?${regionsTarget.filterId}=<slugs>`.

### Preview et MapPopup

`Preview` / `PreviewDefault` : aperçu rapide d'une entité au survol ou au clic. `MapPopupDefault` : popup (composant React) de la carte MapLibre du search.

### ActiveFiltersBar et FilterDropdown

`ActiveFiltersBar` : barre des filtres actifs sous forme de chips avec bouton de suppression individuel + "tout effacer".

`FilterDropdown` : dropdown de sélection d'un filtre (tags, type d'entité). Utilise Radix UI Popover + Checkbox.

### AddEntityModal

Modal de création d'une nouvelle entité directement depuis la recherche. Activé via `addButton.show: true`. Délègue à `ModalRegistry` du module profil.

Avec `addButton.coform` (id de form, prioritaire sur `modal` et les types d'entité), le bouton crée une **réponse CoForm** — ex. « Ajouter un créneau » de `/creneaux` (SSBE, Ekilib.re) : `CoFormModal`, dont le chunk n'est chargé qu'au 1er clic, puis `useAnswerCreated` : invalidation des listes ET des cartes `searchProStatic` (préfixes partagés `SEARCH_STATIC_LIST_PREFIX` / `SEARCH_STATIC_MAP_PREFIX`) et des listes gérées du compte (onglet profil « Structures »), et message `addButton.successMessage` s'il est posé — à poser sur un formulaire modéré, dont la réponse n'apparaît pas dans la liste publique (SSBE : « Créneau ajouté. Il sera publié après validation. »). Réservé aux admins du site par défaut ; `adminOnly: false` l'ouvre à tous, et un non-connecté qui clique passe par le login. Sous `sm` le libellé est masqué et le bouton n'est qu'une icône : son nom accessible passe par `aria-label` (`SectionAddButton`), comme le bouton Carte.

### SwitchDetailsMode

Composant qui gère l'ouverture du détail (drawer ou dialog) selon `list.card.detailsMode`, et rend le composant de détail correspondant. Il est monté **hors de la boucle de résultats** : c'est l'appelant (`SearchListView`, `SearchMap`) qui garde en state la paire `{ item, list }` — la conf RÉSOLUE de l'item ouvert — et la lui passe. `detailsMode` et `preview.type` peuvent donc varier d'un item à l'autre au sein d'une même liste.

---

## SSR — Prefetch

Helpers exportés depuis `prefetch/` :

**`prefetchSearchResults(queryClient, props, filters)`** — pré-charge la première page de résultats sur le serveur.

**`prefetchFilterSection(queryClient, section)`** — pré-charge zones + filtersByAnswers + filtersByPath + entités entityList pour une section donnée (en parallèle) :

```ts
await prefetchFilterSection(queryClient, {
  type: "filters",
  id: "sidebar",
  props: {
    filterGroups: [
      { type: "scopeList", config: { countryCode: ["RE"], level: ["1"] } },
      { id: "reseaux", type: "entityList", baseParams: { defaultTypes: ["organizations"] } },
    ],
    filtersByAnswers: { thematique: { forms: "abc123", path: "thematique", label: {...} } },
    filtersByPath: { reseauxThematiques: { thematicPath: "reseaux.thematiques", label: {...} } },
  },
});
```

**`findFiltersSections(sections)`** — découverte récursive des sections éligibles au prefetch dans un arbre de sections (travers `gridLayout` et `tabs`).

La fonction est désormais **générique** : elle détecte toute section qui déclare `filterGroups`, `filtersByAnswers`, ou `filtersByPath` dans ses props — **indépendamment de son `type`**. Auparavant, seule la section `type === "filters"` était détectée. Ce changement permet au hero de la home (qui déclare `filterGroups`/`filtersByAnswers` sans être de type `"filters"`) d'être préfetché en SSR.

La queryKey générée pour `filtersByAnswers` est `filters-answers-${sectionId}` — identique à celle utilisée par `useFiltersByAnswersQuery` dans `FiltersSection` et `usePageFiltersUrlSync`, ce qui garantit que le cache SSR est consommé sans refetch à l'hydratation.

**Prefetchers individuels** (bas niveau, disponibles pour usages ciblés) :
- `prefetchSearchZones(queryClient, queryId, options)` — zones géographiques
- `prefetchFiltersByAnswers(queryClient, queryId, options)` — filtres CoForm answers
- `prefetchFiltersByPath(queryClient, queryId, options)` — filtres CoForm by path
- `prefetchFilterEntities(queryClient, queryId, options, filterBy?)` — entités entityList

**Cache serveur des facettes (`prefetch/facetCache.ts`)** — ces quatre prefetchers passent par un mémo au
niveau du processus (`createSsrMemo`, `src/lib/ssrMemo.ts`) : un appel backend par facette et par durée de
vie (`SSR_FACET_CACHE_TTL_MS`, défaut 5 min, `0` désactive), pas par rendu. Motivation : sur tiers-lieux
`/lieux`, les deux appels de facettes thématiques (`autoglobalthematicntwrk`) pesaient 2,2 s cumulées sur
une page servie en 2 s, et elles sont identiques pour tous les visiteurs (SSR anonyme). Contrat du mémo :
seuls les succès sont mémorisés (un hoquet backend n'est jamais amplifié), les appels en vol sont
regroupés, chaque requête reçoit une copie (`structuredClone`), taille bornée. La clé d'une entrée est la facette et les
paramètres de son appel backend (+ `filterBy` pour `entityList`) — **pas** la queryKey, qui porte l'identifiant
de section : deux sections ou deux pages qui demandent la même facette partagent une entrée. `filtersByPath` est
mémorisé **entrée par entrée**, avant son repli best-effort : une entrée en échec n'est jamais mémorisée (la
suivante réessaie), les autres sont servies. La clé que la page lit et la donnée hydratée sont inchangées. **Hors du cache** : `prefetchSearchResults` (les résultats restent frais
à chaque rendu) et tout le code client (après hydratation, `useSearchZoneQuery` & co. parlent au backend
directement). Seule contrepartie : une liste de filtres peut avoir jusqu'à une durée de vie de retard.
Le même mémo porte la partie lourde du périmètre de l'annuaire des organisations usagères
(`prefetchReservationUsers`, cf. « Annuaire des organisations usagères »).

---

## Flux « Design A » — filtres hero → liste cohérente

Le « Design A » désigne le pattern où le hero de la page d'accueil pose des filtres dans l'URL (via des liens de navigation ou une action utilisateur) qui sont ensuite repris par la section de liste en-dessous — exactement comme si l'utilisateur avait cliqué sur les filtres de la sidebar de `/lieux`.

**Flux complet** :

1. Le hero (ou le nav) pose `?typologies=orga` / `?services=agriculture` dans l'URL (même format que les query params de `/lieux`).

2. `usePageFiltersUrlSync` (monté dans la section hero via un wrapper sans UI) :
   - Lit `useSearchParams()`
   - Résout `filtersByAnswers` via `useFiltersByAnswersQuery("filters-answers-${id}", ...)` — cache SSR disponible grâce à `findFiltersSections` générique
   - Appelle `computeFiltersFromUrl(searchParams, filterGroups, filterAnswerData)` — même logique que `FiltersSection`
   - Publie dans `PageFiltersContext` via `setSelectedFilters(applySelected)` + `setSearchByFields(applySearchFields)`

3. `SearchProStatic` (consommateur dans le même `PageFiltersProvider`) :
   - Lit `contextFilters.filterNames` → `searchTags`
   - Lit `contextFilters.searchByFields` → `searchByFieldsToQuery()` → `filters`/`locality`/`dynamicSourceKeys`
   - Construit `mergedBaseParams` via `canonicalSearchProStaticBaseParams`
   - Appelle `useSearchQuery({ baseParams: mergedBaseParams, ... })`

4. `useAutocomplete` (champ de recherche du hero) :
   - Reçoit les mêmes `baseParams` et `tags` que `SearchProStatic`
   - Utilise `buildSearchPayload(baseParams, { name, tags })` → même périmètre réseau
   - Les suggestions correspondent aux résultats affichés dans la liste

**Résultat** : saisir dans le hero, cliquer un filtre, ou arriver avec un lien `?typologies=orga` produit exactement les mêmes résultats que sur `/lieux` avec les mêmes filtres cochés.

---

## Variantes de carte JSON (`list.card.type`)

La carte de liste est pilotée par `list.card.variant` (sinon `list.card.type` — `SearchCard` résout `variant || type`). **Les valeurs sont des noms de DESIGN / FONCTIONNALITÉ, jamais de site** (découplage commit 8cd4070). Variantes actuelles : `default`, `overlay`, `image-cover`, `image-panel`, `event`, `event-featured`, `funding`, `resource-booking`, `poi-amenities`, `contact-card`, `profile`, `card-answer`, `news`, `testimonial`, `resource` (cf. la table « Cartes (card variants) » ci-dessus pour le composant correspondant). À noter : `overlay`, `news`, `testimonial` et `resource` ne sont sélectionnables que via `card.type` (l'enum `card.variant` — schema.ts — ne les inclut pas) ; les autres valeurs sont acceptées par les deux clés.

`card.type`/`variant` est **orthogonal** à deux autres axes (commit 8cd4070), à configurer indépendamment :

- **`list.card.detailsMode`** (`drawer` / `dialog`) → le *conteneur* de la fiche détail (`SwitchDetailsMode` → `DetailsModeDrawer` / `DetailsModeDialog`) ;
- **`list.preview.type`** (`default` / `poi-amenities` / `coform-answer` / `event` / `facets` / `news` / `testimonial` / `resource` / `structure`) → le *contenu* rendu DANS ce conteneur (`Preview` → `PreviewDefault` / `PreviewPoiAmenities` / `PreviewCoformAnswer` / `PreviewEvent` / `PreviewFacets` / `PreviewNews` / `PreviewTestimonial` / `PreviewResource` / `PreviewStructure`). `list.preview.fields` surcharge le mappage des IDs de champ CoForm consommés par `parseCoformAnswer` (cf. `lib/coformAnswer.ts`) ; `list.preview.facets` déclare les champs cliquables du preview générique `facets` (cf. [§Facettes cliquables](#facettes-cliquables--navigation-par-filtre-dropdownfilters)) ; `list.preview.width` / `list.preview.showDetailLink` (cf. [§Mode détails](#mode-détails--conteneur-detailsmode-vs-contenu-previewtype)).

**Règle d'extension** : pour ajouter une nouvelle variante, créer `components/card/CardMonDesign.tsx` (nom DESIGN, pas de site), l'enregistrer dans `SearchCard.tsx` (switch), et ajouter l'entrée dans **`CardConfSchema`** (`variant` / `type`) — le bloc `card` est un schéma nommé extrait de `ListConfSchema`, partagé avec `ListItemRuleSchema.card`.

---

## Variante SDK `searchVariant`

`searchVariant` change l'endpoint backend utilisé :
- `default` (absent) : `/co2/search/globalautocomplete`
- `navigator-tl` : `/costum/navigator/gettl` — enrichit chaque résultat avec `serverData.answers` (réponses CoForm auto-linkées)
- `navigator-tl-ressource` : `/costum/navigator/getsressourcetl` — annuaire À PLAT des ressources d'un tiers-lieu (`searchType: ["answers"]`, `fields` DOIT inclure `"form"`) : `globalautocomplete` + post-traitement serveur — résolution du tiers-lieu porteur (adresse/geo/image/email remontées), garde `address.level1`, filtres `parentId` et `price{Hourly,HalfDay,FullDay}` (tranches `"min-max"`), **éclatement 1 salle = 1 réponse** (`<answerId>.room<N>` + `roomIndex`/`roomName`/`parentAnswerId`), `documents` attachés, `indexStep` par défaut `"all"`. Consommé UNIQUEMENT par la section `coform-resource-directory` (variant posé par la section, pas par la config).

Utilisé pour les sites tiers-lieux qui enrichissent les fiches avec des données CoForm sans étape de lookup supplémentaire.

---

## i18n

Namespace : **`modules/search`**. Enregistré en side-effect par `i18n.ts`.

Structure de `fr.json` / `en.json` : fichiers **mixtes** — clés plates (chaînes françaises littérales) pour les libellés généraux, plus des blocs **imbriqués** par composant : `CardPoiAmenities` + `PreviewPoiAmenities` (POI aménagements), `coformAnswer` (carte + fiche détail réponse CoForm), `days` (jours de la semaine, utilisés par `groupSchedules`), `testimonial` (Card/PreviewTestimonial) et `resource` (Card/PreviewResource).

**Clés plates (exemples représentatifs)** :

| Clé (fr) | Valeur en (en.json) |
|----------|----------------------|
| `"Filtres actifs :"` | `"Active filters:"` |
| `"Filtres"` | `"Filters"` |
| `"Réinitialiser"` | `"Reset"` |
| `"Voir les résultats"` | `"See results"` |
| `"Effacer"` | `"Clear"` |
| `"Carte"` | `"Map"` |
| `"Voir en liste"` | `"See in list"` |
| `"Chargement…"` | `"Loading…"` |
| `"Aucune image"` | `"No image"` |
| `"Description"` | `"Description"` |
| `"Tags"` | `"Tags"` |
| `"Partager"` | `"Share"` |
| `"type.organizations"` | `"Organizations"` |
| `"toast.card.starSuccess"` | `"Updated"` |

**Bloc `CardPoiAmenities`** (carte POI aménagements) — clés fr / en en parité :

| Clé | fr | en |
|-----|----|----|
| `CardPoiAmenities.amenities` | `"Aménagement"` | `"Amenities"` |
| `CardPoiAmenities.pmrAccess` | `"Accès PMR"` | `"PRM access"` |
| `CardPoiAmenities.publicTransport` | `"Transport en commun"` | `"Public transport"` |
| `CardPoiAmenities.lighting` | `"Éclairage"` | `"Lighting"` |
| `CardPoiAmenities.showers` | `"Douches"` | `"Showers"` |
| `CardPoiAmenities.freeAccess` | `"Libre accès"` | `"Free access"` |
| `CardPoiAmenities.yearsAgo` | `"Il y a {{count}} ans"` | `"{{count}} years ago"` |

**Bloc `PreviewPoiAmenities`** (fiche détail POI aménagements) — structure imbriquée :

```
PreviewPoiAmenities.edit / .close / .validated / .fallbackTitle
PreviewPoiAmenities.createdOn  (interpolation {{date}})
PreviewPoiAmenities.yearsAgo   (interpolation {{count}})
PreviewPoiAmenities.yes / .no

PreviewPoiAmenities.sections.general / .management / .accessibility
PreviewPoiAmenities.sections.pmrDetails / .pshsDetails
PreviewPoiAmenities.sections.location / .technical / .tracking

PreviewPoiAmenities.fields.category / .family / .installation / .sport
PreviewPoiAmenities.fields.ownerName / .ownerType / .managementType / .premises / .users
PreviewPoiAmenities.fields.pmrType / .transportType
PreviewPoiAmenities.fields.nature / .floor / .surface / .length / .width / .partnership

PreviewPoiAmenities.features.pmr / .transport / .lighting / .freeAccess / .showers

PreviewPoiAmenities.pmr.access / .path / .showers / .toilets / .stands / .changing
PreviewPoiAmenities.pshs.playArea / .path / .toilets / .stands / .changing / .signage

PreviewPoiAmenities.map.unavailable
PreviewPoiAmenities.tracking.created / .lastSurvey / .lastUpdate
```

**Bloc `coformAnswer`** (carte `CardAnswer` + fiche détail `PreviewCoformAnswer`) — clés plates : `noTitle`, `noDescription`, `address`, `addressEmpty`, `contact`, `schedule`, `scheduleEmpty`, `activity`, `beneficiaries`, `beneficiariesEmpty`, `accessibility`, `reducedMobility`, `notProvided`, `installation`, `installationEmpty`, `validated`, `noName`, `by`, `showLess`, `moreSlots` (interpolation `{{count}}`), `activitySheet`, `structureSheet`.

**Bloc `days`** (jours de la semaine, utilisés par `groupSchedules` via `t("days." + dayKey)`) : `monday` → `sunday` (fr `"Lundi"`…`"Dimanche"` / en `"Monday"`…`"Sunday"`).

**Bloc `testimonial`** (Card/PreviewTestimonial) — clés : `listen` (`"Écouter"` / `"Listen"`), `listenTitle` (`"Écouter le témoignage"` / `"Listen to the testimony"`).

**Bloc `resource`** (Card/PreviewResource) — clés : `open`, `watch`, `download`, `gallery`, `documents`, `audio`, `video`, `links`, `ungrouped` (bloc sans valeur de `layout: "grouped"`), `document`, `externalLink`, `newTab` (design `document`).

**Clés plates news** (`CardNews` / `PreviewNews`) : `Actualité`, `Voir en page`, `Lire`, `Aperçu détaillé indisponible pour cette actualité.`, les verbes activity-stream (`a créé`, `a partagé`, `a modifié`, `a publié`, `sur`, `Quelqu'un`) et les libellés de portée (`Privé`, `Réservé aux membres`).

Aucun des préfixes hiérarchiques génériques (`SearchPro.*`, `SearchFilters.*`, `ActiveFiltersBar.*`, etc.) n'existe dans les fichiers réels — uniquement les blocs ci-dessus.

---

## Exemples de configuration JSON

**SearchPro** (avec sync URL, carte, filtres) :
```json
{
  "type": "searchPro",
  "id": "recherche",
  "props": {
    "placeholder": { "fr": "Rechercher..." },
    "useFilter": true,
    "showMap": false,
    "enableMap": true,
    "searchVariant": "navigator-tl",
    "showDetailedViewToggle": true,
    "baseParams": {
      "defaultTypes": ["organizations"],
      "indexStepList": 12,
      "searchBy": ["name", "tags", "address.addressLocality"]
    },
    "list": {
      "columns": { "lg": 3, "md": 2, "sm": 1 },
      "card": { "type": "tiers-lieux", "detailsMode": "drawer" }
    },
    "map": { "initialZoom": 10, "cluster": true }
  }
}
```

**SearchProStatic** (multi-instances, export CSV) :
```json
{
  "type": "searchProStatic",
  "id": "evenements",
  "props": {
    "title": { "fr": "Événements" },
    "showSearch": true,
    "baseParams": { "defaultTypes": ["events"], "indexStepList": 6 },
    "list": { "columns": { "lg": 3 }, "card": { "type": "event" } },
    "csvButton": {
      "show": true,
      "label": { "fr": "Exporter" },
      "columns": [
        { "header": "Nom", "path": "name" },
        { "header": "Adresse", "path": "address" },
        { "header": "Date", "path": "startDate" }
      ]
    }
  }
}
```

**SearchProStatic avec lien « voir sur la page complète »** (Design A — hero de la home) :
```json
{
  "type": "searchProStatic",
  "id": "hero-search",
  "props": {
    "baseParams": { "defaultTypes": ["organizations"], "costumSlug": "mon-reseau" },
    "list": { "card": { "type": "tiers-lieux" } },
    "customHeader": {
      "title": { "fr": "Espaces de travail" },
      "linkText": { "fr": "Voir tous les lieux" },
      "linkHref": "/lieux",
      "linkIcon": "arrow-right"
    }
  }
}
```

Le lien généré reporte automatiquement les filtres actifs (`?typologies=orga&services=coworking`) et la recherche texte (`&search=paris`) vers `/lieux`.

**Section filters + SearchProStatic dans gridLayout** :
```json
{
  "type": "gridLayout",
  "props": {
    "leftSection": {
      "type": "filters",
      "id": "filtres",
      "props": {
        "filterGroups": [
          {
            "id": "zones",
            "label": { "fr": "Communes" },
            "type": "scopeList",
            "config": { "countryCode": ["RE"], "level": ["2"] }
          }
        ]
      }
    },
    "rightSection": {
      "type": "searchProStatic",
      "id": "resultats",
      "props": {
        "baseParams": { "defaultTypes": ["organizations"] },
        "list": { "card": { "type": "default" } }
      }
    }
  }
}
```

---

## Pièges connus

### 1. `PageFiltersProvider` requis pour `FiltersSection`

La section `filters` lit et écrit dans `PageFiltersContext`. Si elle n'est pas montée dans un `PageFiltersProvider`, elle throw. Le container `gridLayout` et `profile-tab-layout` montent automatiquement un `PageFiltersProvider`. Pour d'autres layouts, l'envelopper manuellement.

### 2. `SearchPro` et query params partagés

Une seule instance de `SearchPro` par page — les filtres sont dans l'URL et une deuxième instance écraserait les query params de la première. Utiliser `SearchProStatic` si plusieurs instances sont nécessaires.

### 3. Cartes SSR (MapLibre / Leaflet)

Les moteurs de carte accèdent à `window` / WebGL → **jamais en SSR**. La carte du search (**MapLibre GL** via `react-map-gl/maplibre` + `@maptiler/sdk`) est chargée client-only par `SearchMapWrapper` (`useClientModule()`, import dynamique de `SearchMap`). La carte du profil (**Leaflet**) passe par `useClientModule()` / `loadLeaflet`. Ne jamais importer `maplibre-gl`, `react-map-gl`, `@maptiler/sdk` ni `leaflet` directement dans un composant rendu en SSR.

### 4. `searchVariant: "navigator-tl"` — support backend requis

Ce variant utilise un endpoint différent qui n'est pas disponible sur tous les serveurs Cocolight. Vérifier que le backend du site supporte `costum/navigator/gettl` avant de l'activer.

### 5. queryKeys et `prefetchSearchResults`

La queryKey de `useSearchQuery` sérialise tous les paramètres actifs en JSON. Pour que le prefetch SSR corresponde au cache client, il faut passer exactement les mêmes paramètres (même ordre de clés dans les objets JSON). Utiliser `canonicalSearchProStaticBaseParams()` de `lib/canonicalBaseParams.ts` pour la normalisation.

### 6. `useAutocomplete` est maintenant dans le module

`useAutocomplete` a été déplacé de `src/hooks/` vers `src/modules/search/hooks/`. Mettre à jour les imports si vous l'utilisiez depuis l'ancien chemin. Il est exporté depuis `src/modules/search/index.ts`.

### 7. `customHeader.showMapButton` supprimé

Le champ `customHeader.showMapButton` (ancienne config) n'existe plus dans le schéma. Le bouton carte dans le `customHeader` s'affiche dès que `enableMap: true`. Retirer ce champ des configs existantes.

### 8. Alignement queryKey `usePageFiltersUrlSync` ↔ prefetch SSR

`usePageFiltersUrlSync` utilise la queryKey `filters-answers-${id}` pour `filtersByAnswers` — identique à la convention de `prefetchFilterSection`. Si vous utilisez un `id` différent dans `usePageFiltersUrlSync` et dans le `prefetchFilterSection` correspondant, le cache SSR ne sera pas consommé (refetch client). Utiliser le même `id`.

### 9. `CardProfile` / `SearchProStatic` — `useAuthModal` requis dans le provider

`CardProfile` et `SearchProStatic` appellent `useAuthModal()` (hook du module `auth`). Ce hook requiert que `AuthModalProvider` soit monté dans l'arbre. Si vous intégrez ces composants dans un contexte sans le module `auth` initialisé, `openLogin()` ne fera rien. Vérifier que `AuthModalProvider` est bien présent (monté via le layout global dans `SiteShell`).

### 10. `PreviewPoiAmenities` — `ProfileMapLeaflet` est SSR-incompatible

La carte Leaflet intégrée dans `PreviewPoiAmenities` (`ProfileMapLeaflet`) ne s'affiche qu'après hydratation côté client. En SSR, elle rend un `<div>` placeholder. Ce comportement est intentionnel — Leaflet ne supporte pas le SSR.

### 11. `SearchProStatic` — conteneur pleine largeur

La zone de résultats de `SearchProStatic` (mode liste en sidebar désactivée) utilise désormais `mx-auto w-full max-w-[1536px]` pour éviter un étalement excessif sur très grands écrans. Ce changement affecte uniquement la mise en page — pas la logique de filtres.

### 12. `baseParams.defaultFilters` — DSL backend des filtres (⚠️ pas du Mongo standard)

`defaultFilters` est envoyé **verbatim** au backend (`buildSearchPayload` → `searchCostum`/`globalautocomplete` → `SearchNew::searchFilters`, `modules/citizenToolKit/models/SearchNew.php`). Ce n'est **pas** du Mongo standard : le backend a sa propre traduction, avec les pièges ci-dessous à connaître avant d'écrire un filtre.

**a. `tags: ["X"]` (tableau) = match SOUS-CHAÎNE non ancré.** Traduit en `tags: {$in: [/.*X.*/i]}` (regex non ancrée, casse-insensible). Donc `"tags": ["TiersLieux"]` matche aussi **`RéseauTiersLieux`** (qui *contient* « TiersLieux ») → les réseaux fuient dans les listes de lieux. À l'inverse, `tags: {"$in": ["X"]}` en **forme objet** fait un match **exact**.

**b. On ne peut PAS combiner `$in` et `$nin` sur la même clé `tags`.** `searchFilters` est une chaîne if/else qui s'arrête au premier opérateur trouvé, et `$nin` est testé **avant** `$in` (~l.589 vs ~l.598). `"tags": {"$in": [...], "$nin": [...]}` n'appliquera donc QUE le `$nin`.

**c. `$or` doit être un OBJET, jamais un tableau.** Le handler `$or` (~l.549) itère un objet `champ => condition`. Si on passe un tableau `[{...}]`, la clé d'itération est l'entier `0` → `array(0 => …)` devient un array PHP **indexé** → encodé en BSON comme un *array* (pas un document) → crash Mongo **« $or/$and/$nor entries need to be full objects »**. Écrire `"$or": { "tags": {...} }`, **jamais** `"$or": [ { "tags": {...} } ]`.

**d. Tout est empilé en `$and`.** `addQuery` (~l.7) pousse chaque clé de `defaultFilters` dans un `$and` top-level → deux clés distinctes = deux conditions ET.

**e. `status: "validated"` ne matche RIEN.** `status` ne porte que le cycle de vie du document (`uncomplete` / `deleted` / `deletePending`) et ne prend jamais la valeur `validated` — cf. [doc/19](19-visibility-system.md). Un `"defaultFilters": {"status": "validated"}` renvoie donc **0 résultat, sans la moindre erreur** (le cas s'est produit en prod sur la cible « paroles » de parent62). La validation costum se pilote par `preferences.toBeValidated.<slug>` / `source.toBeValidated.<slug>`, posés AUTOMATIQUEMENT par `applyValidationGate` dès qu'un `costumSlug` est présent (opt-out `showUnvalidated`).

**f. Une valeur scalaire devient un `$or` à DEUX branches.** `"user": "<id>"` arrive en `{$or: [{user: "<id>"}, {user: "<id>"}]}` : la valeur, puis sa conversion booléenne, identique hors `"true"`/`"false"` (`searchFilters`, SearchNew.php:656-664). Le transport est `x-www-form-urlencoded` : tout part en chaîne ; `$exists` est reconverti en booléen, et `"true"`/`"false"` reçoivent une branche booléenne (scalaires et tableaux). Ça compte pour un hook serveur qui lit le `$and` : celui de SSBE reconnaît exactement cette forme pour montrer à l'auteur ses créneaux non validés (`isBoundToOwnAnswers`).

**Idiome : exiger un tag ET en exclure un autre.** Impossible sur une seule clé `tags` (cf. b) → on utilise deux clés : un `$or` **objet** mono-clause pour le positif + `tags: {$nin: [...]}` pour l'exclusion. Exemple réel (config `tiers-lieux`, les listes de lieux ne doivent pas montrer les réseaux `RéseauTiersLieux`) :

```json
"defaultFilters": {
  "$or": { "tags": { "$in": ["TiersLieux"] } },
  "tags": { "$nin": ["RéseauTiersLieux"] },
  "address.addressCountry": { "$in": ["FR", "BE", "…"] }
}
```

→ backend : `{$and: [ {$or: [{tags: {$in: [/TiersLieux/i]}}]}, {tags: {$nin: ["RéseauTiersLieux"]}}, {address.addressCountry: {$in: […]}} ]}`. Le `$nin` (exact) retire **tous** les réseaux, y compris ceux **double-taggés** `TiersLieux` + `RéseauTiersLieux`. Appliqué aux 3 recherches `navigator-tl` de lieux (hero, aperçu home, page `/lieux`) ; **pas** à la section `data-observatory` (stats).

> ⚠️ JSON n'autorise pas de commentaire inline, donc ce `$or`-objet mono-clause restera cryptique dans le config — c'est un idiome du DSL backend assumé. Une alternative `"$and": [ … ]` **au premier niveau** reste hors de portée (`SearchNew::searchFilters` n'a pas de handler `$and` ; écarté : code partagé par tous les sites). En revanche un `$and` **niché sous `$or`** passe, sans rien ajouter au backend : `searchFilters` (SearchNew.php:549-574) lit `$or` comme une MAP `champ => opérateur` et recopie la valeur **brute**. La forme composée `"$or": { "$and": [ {"$or": […]}, {"$or": […]} ] }` (ET de OU) traverse donc intacte — vérifiée conforme sur les deux backends (legacy 5080 et Node 5099) et c'est celle qu'émettent les facettes sur answers (`searchByFieldsToQuery.ts:110`) puis que compose `mergeMongoFilters` avec le `$or` de la config (cf. [§mongoFilters](#mongofilters--fusion-des-filtres-or)).

---

## Voir aussi

- [Architecture](03-architecture.md) — modules, SectionRenderer, PageFiltersProvider
- [Module Profil](08-module-profil.md) — intégration SearchPro dans onglets profil
- [Visibility System](19-visibility-system.md) — visibilité conditionnelle des sections
- [Performance](12-performance.md) — lazy-loading Leaflet, bundle Recharts
- [Backend & SSR](14-backend-ssr.md) — prefetch search + filters
