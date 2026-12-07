[← Retour à l'index](README.md)

# Module Profil

**Sommaire**

- [Module Profil](#module-profil)
  - [Architecture interne](#architecture-interne)
  - [Configuration de module (`module.config.ts`)](#configuration-de-module-moduleconfigts)
  - [Routes dynamiques avec loader SSR](#routes-dynamiques-avec-loader-ssr)
  - [Context et Provider](#context-et-provider)
    - [ProfileEntityContext](#profileentitycontext)
    - [ProfileEntityProvider](#profileentityprovider)
  - [Hook useProfileEntity](#hook-useprofileentity)
  - [Hook useFormatProfileEntity](#hook-useformatprofileentity)
  - [Schéma de configuration (`schema.ts`)](#schéma-de-configuration-schemats)
  - [Sections de profil](#sections-de-profil)
  - [ProfileRenderer](#profilerenderer)
  - [ProfileSectionRenderer](#profilesectionrenderer)
  - [SEO dynamique (ProfileSeo)](#seo-dynamique-profileseo)
  - [i18n et traductions](#i18n-et-traductions)
  - [Configuration JSON dans site-config.json](#configuration-json-dans-site-configjson)
  - [Flux d'exécution complet](#flux-dexécution-complet)
  - [Hooks principaux](#hooks-principaux)
  - [Champs de formulaire partagés (`profile-edit/fields/`)](#champs-de-formulaire-partagés-profile-editfields)
  - [Formulaire POI équipement sportif](#formulaire-poi-équipement-sportif)
  - [Actions et boutons : comportement non connecté](#actions-et-boutons--comportement-non-connecté)
  - [Récapitulatif](#récapitulatif)
  - [Voir aussi](#voir-aussi)

---

Le module **profil** gère l'affichage des pages de profil pour tous les types d'entités du système (organizations, events, projects, citoyens, poi). Il s'agit d'un **module core** (chargé en eager) pour éviter tout flash de loading lors de l'accès aux profils.

## Architecture interne

```
src/modules/profil/
├── actions/                        // Système d'actions refactorisé (config-driven)
│   ├── config/                     // Configurations des actions
│   │   ├── entity-actions.ts       // Config des actions d'entité (follow, join, etc.)
│   │   ├── member-actions.ts       // Config des actions de membres
│   │   └── icons.ts                // Mapping des icônes pour les actions
│   ├── hooks/                      // Hooks d'actions par type d'entité
│   │   ├── useAdminActions.tsx     // Actions admin
│   │   ├── useEntityActions.tsx    // Actions génériques d'entité
│   │   ├── useUserEntityActions.tsx
│   │   ├── useOrgEntityActions.tsx
│   │   ├── useProjectEntityActions.tsx
│   │   └── useEventEntityActions.tsx
│   ├── mutations/                  // Mutations par domaine
│   │   ├── core.ts                 // Mutations de base
│   │   ├── friend.ts              // Mutations ami/follow
│   │   ├── member.ts              // Mutations membership
│   │   └── relationship.ts        // Mutations relations
│   ├── builders/                   // Builders d'objets action
│   │   ├── buildEntityAction.tsx
│   │   └── buildUserAction.tsx
│   └── index.ts
├── components/
│   ├── action-buttons/             // Boutons d'action UI
│   │   ├── AddEntityDropdown.tsx
│   │   ├── ConfirmationDialog.tsx
│   │   ├── SeparateButtonsLayout.tsx
│   │   └── StatusDropdownLayout.tsx
│   ├── actions/                    // Composants d'actions
│   │   ├── EntityStatusButton.tsx
│   │   └── ProfileActions.tsx
│   ├── add/                        // Câblage des modales d'AJOUT (résolution par nom logique `add-<id>`)
│   │   └── ModalRegistry.tsx       // registry statique standards + costumModalThunk (table runtime costum)
│   │                               //   → toutes les modales rendues par forms/EntityFormModal (descripteurs)
│   ├── members/                    // Gestion des membres
│   │   ├── ConfirmationDialog.tsx
│   │   ├── InviteMemberDialog.tsx
│   │   ├── MemberListRenderer.tsx
│   │   └── MemberManagementDialog.tsx
│   ├── profile-edit/               // Édition de profil
│   │   ├── EditBasicInfoTab.tsx
│   │   ├── EditContactTab.tsx
│   │   ├── EditEventDatesTab.tsx
│   │   ├── EditLocationTab.tsx     // Coordonnées géo injectées sur sélection code postal/rue
│   │   ├── EditModalRegistry.tsx   // Registry lazy modales édition (edit-profile + costumEditThunk → table runtime)
│   │   ├── EditProfileModal.tsx
│   │   ├── EditScheduleTab.tsx
│   │   ├── EditSocialTab.tsx
│   │   ├── ProfileEditDropdown.tsx
│   │   ├── ProfileImageUpload.tsx
│   │   └── fields/                 // Champs de DOMAINE profil (montés par les widgets de forms/registerWidgets)
│   │       ├── FormFieldTags.tsx          // widget `tags` ; prop searchable?: boolean (défaut true)
│   │       ├── ImageUploadField.tsx       // widget `image` : upload + recadrage (ImageCropDialog)
│   │       ├── IconFormField.tsx
│   │       ├── ParentInfoReadonly.tsx     // slot parent (lecture seule)
│   │       ├── SelectParent.tsx
│   │       ├── TranslatedFormMessage.tsx
│   │       └── index.ts
│   │                               // (primitives génériques FormFieldText/Number/… + FormFieldUrlList
│   │                               //  déplacées dans formEngine/widgets/fields/)
│   ├── sections/
│   │   ├── ProfileHeader.tsx       // En-tête du profil (hero, simple, cover, minimal)
│   │   ├── ProfileInfo.tsx         // Informations générales (sidebar, inline, tabs)
│   │   ├── ProfileAbout.tsx        // Description et à propos
│   │   ├── ProfileMap.tsx          // Carte de localisation
│   │   ├── ProfileMapLeaflet.tsx   // Carte Leaflet
│   │   ├── ProfileMapWrapper.tsx   // Wrapper carte
│   │   ├── ProfileOrganizer.tsx    // Organisateur/Porteur de projet
│   │   ├── ProfileMembers.tsx      // Liste des membres
│   │   ├── ProfileGallery.tsx      // Galerie d'images (add/delete inline via useGallery)
│   │   ├── ProfileDocuments.tsx    // Documents/fichiers non-image (add/delete inline via useDocuments)
│   │   ├── ProfileRelated.tsx      // Entités liées
│   │   ├── ProfileActions.tsx      // Boutons d'action
│   │   ├── ProfileEventDates.tsx   // Dates d'événement
│   │   ├── ProfileBadges.tsx       // Badges et certifications
│   │   ├── ProfileTags.tsx         // Tags et mots-clés
│   │   ├── ProfileOpeningHours.tsx // Horaires d'ouverture
│   │   ├── ProfileTabLayout.tsx    // Layout deux colonnes pour tabs
│   │   ├── custom/                 // Sections personnalisées
│   │   │   ├── ProfileTiersLieuxInfo.tsx   // Info tiers-lieux
│   │   │   ├── ProfilTiersLieuxAbout.tsx   // À propos tiers-lieux
│   │   │   └── SectionTitleTL.tsx          // Titre tiers-lieux
│   │   └── headers/                // Variantes d'en-tête
│   │       ├── ProfileHeaderBannerOverlay.tsx
│   │       ├── ProfileHeaderComplete.tsx
│   │       ├── ProfileHeaderCover.tsx
│   │       ├── ProfileHeaderHero.tsx
│   │       ├── ProfileHeaderMinimal.tsx
│   │       ├── ProfileHeaderSimple.tsx
│   │       └── index.ts
│   ├── shared/                     // Composants partagés
│   │   ├── CountBadge.tsx
│   │   ├── EmptyState.tsx
│   │   ├── EntityCard.tsx
│   │   ├── EntityCardDetailed.tsx
│   │   ├── EntityEmptyState.tsx
│   │   ├── EntityGrid.tsx
│   │   ├── EntityGridView.tsx
│   │   ├── LoadingState.tsx
│   │   ├── UserListItem.tsx
│   │   └── index.ts
│   ├── social/
│   │   └── FriendRequestDialog.tsx
│   ├── tabs/                       // Tabs spécialisés
│   │   ├── MembershipTab.tsx
│   │   ├── MembershipTabWrapper.tsx
│   │   ├── NewsTab.tsx
│   │   ├── SocialTab.tsx
│   │   └── SocialTabWrapper.tsx
│   ├── templates/
│   │   └── ProfileTemplateDynamic.tsx  // Template dynamique basé sur config
│   ├── EntityActionButtons.tsx
│   ├── ProfileErrorBoundary.tsx
│   └── TabDetailRenderer.tsx
├── constants/
│   ├── index.ts
│   └── queryKeys.ts                // Clés React Query
├── contexts/
│   ├── ProfileEntityContext.tsx    // Context React pour l'entité du profil
│   └── ProfileEntityProvider.tsx   // Provider du context
├── forms/                          // Moteur de formulaires config-driven (voir 28-module-formengine.md)
│   ├── EntityFormModal.tsx         // Modale GÉNÉRIQUE unique (consomme une EntityModalSpec)
│   ├── entityModalSpec.ts          // Type EntityModalSpec (données + clés, sérialisable)
│   ├── resolveModalSpec.ts         // Résout descripteur/defaults/slots/scope/payload depuis les clés
│   ├── specRegistries.ts           // Registres « par clé » (scope/payload/defaults/slots/cleanValues…)
│   ├── registerSpecFns.ts          // Peuple les registres (side-effect)
│   ├── registerWidgets.tsx         // Widgets DOM : location/image/tags/openingHours…
│   ├── jsonFormSubmit.ts           // Pipeline READ/WRITE (buildPipelineDefaults/Payload)
│   ├── EditProfileGenericModal.tsx // Édition de profil standard
│   ├── *.descriptor.ts             // Descripteurs des entités standard (org/projet/event/poi)
│   ├── addPoi.payload.ts           // POI standard (buildAddPoiPayload + POI_SPEC)
│   ├── configs/                    // Specs standard (addStandard, editProfile)
│   └── costum/                     // FORMULAIRES COSTUM
│       ├── compileCostumSchema.ts  // CostumFormSchema → { descriptor, spec } (WIDGET_DEFAULTS)
│       ├── costumFormRegistry.ts   // Table runtime id→EntityModalSpec (+ registerCostumForm zod)
│       ├── registerCostumForms.ts  // Loader : lit window.__CONFIG__.costumForms
│       ├── costumFormSchema.zod.ts // Validation du document costum
│       ├── sharedCodecs.ts         // address/openingHours/social/telephone + omitEmpty/eventDate/eventTimeZone + codecs paramétrés
│       ├── sharedFns.ts            // image:profilUrl, cleanValues, invalidate:standard/blog/event
│       ├── __fixtures__/           // configCostum.ts : charge un document costum depuis config.prod.*.json (tests)
│       ├── tiers-lieux/            // fns.ts (clés de code) + tests — le DOCUMENT vit dans config.costumForms
│       ├── equipements-sportifs/   // fns.ts (clés de code) + tests
│       └── structure/              // fns.ts seul (structure:tagsFromThematic)
├── hooks/
│   ├── mutationUtils.ts            // Utilitaires de transformation pour mutations
│   ├── submitEntityEdit.ts         // Cœur d'ÉDITION (patch + save), réutilisé par useEntityMutation
│   ├── useEntityMutation.tsx       // Mutations CRUD GÉNÉRIQUES (runEntityMutation pur + hook React)
│   ├── usePoiEquipementMatches.ts  // Détection doublons POI (useSearchQuery + debounce)
│   ├── useCommentVotes.tsx         // Votes sur commentaires
│   ├── useConfirmationDialog.tsx   // Dialog de confirmation
│   ├── useCostumAddModal.ts        // Modale d'ajout d'un type : form costum du site (costumCreateKey) ou add-<type>
│   ├── useEntityLabels.tsx         // Labels d'entité
│   ├── useFormatProfileEntity.tsx  // Formatage des données du profil
│   ├── useFriendsQuery.tsx         // Query amis
│   ├── useGetAnwersByFormsQuery.tsx // Query réponses formulaires
│   ├── useGallery.tsx              // Galerie d'images (useGalleryImages lit getGallery + useGalleryMutations add/delete inline)
│   ├── useDocuments.tsx            // Documents fichiers non-image (useDocumentsList lit getGalleryFiles + add/delete inline)
│   ├── useMembershipQuery.tsx      // Query membership
│   ├── useMembersQuery.tsx         // Query membres
│   ├── useNewsDetailUrlGenerator.tsx // Générateur URL détail news
│   ├── useProfileEntity.tsx        // Accès à l'entité typée
│   ├── useProfileMutations.tsx     // Mutations de profil
│   ├── useProfileSetup.ts          // Setup profil
│   ├── useProfilMembersQuery.tsx   // Query membres profil
│   ├── useProfilOrganizationsQuery.tsx // Query organisations
│   ├── useProfilPermissions.ts     // Permissions profil (hook local)
│   ├── useProfilProjectsQuery.tsx  // Query projets
│   ├── useProfilSubscribersQuery.tsx // Query abonnés
│   ├── useRelatedEntities.tsx      // Entités liées
│   └── useUserStatusBadge.tsx      // Badge statut utilisateur
│   // Mutations create/edit unifiées dans useEntityMutation (ex-useAddMutations/useEditTiersLieu/
│   // useOrganizationMutations/useProjectMutations supprimés) ; logique métier costum registrée par clé.
├── permissions/                    // Système de permissions modulaire (voir 10-permissions.md)
│   ├── types.ts                    // ProfilPermissions (27 champs)
│   ├── defaults.ts                 // DEFAULT_PROFIL_PERMISSIONS
│   ├── calculators/                // Calculateurs par type d'entité
│   │   ├── user.ts                 // calculateOwnProfilePermissions, calculateOtherUserPermissions
│   │   ├── organization.ts         // calculateOrganizationPermissions
│   │   ├── project.ts              // calculateProjectPermissions
│   │   ├── event.ts                // calculateEventPermissions
│   │   └── poi.ts                  // calculatePoiPermissions
│   ├── register.ts                 // Enregistrement namespace "profil"
│   └── index.ts                    // Exports
├── prefetch/
│   ├── index.ts                    // Exports
│   └── prefetchProfile.ts         // Pré-chargement SSR du profil
├── pages/
│   └── ProfilePage.tsx             // Page principale des profils
├── utils/
│   ├── errorHandling.ts            // Gestion d'erreurs
│   ├── fileValidation.ts           // Validation de fichiers
│   └── imageCompression.ts         // Compression d'images
├── i18n/
│   ├── en.json                     // Traductions anglaises
│   └── fr.json                     // Traductions françaises
├── module.config.ts                // Configuration du module (type: "core")
├── routes.tsx                      // Routes dynamiques avec loader SSR
├── schema.ts                       // Schémas Zod des profils
├── schemaForm.ts                   // Schémas Zod pour formulaires
├── types.ts                        // Types TypeScript
├── ProfileRenderer.tsx             // Renderer principal de profil
├── ProfileSectionRenderer.tsx      // Renderer des sections
├── ProfileSeo.tsx                  // SEO dynamique
├── i18n.ts                         // Pont vers react-i18next
└── index.ts                        // Exports centralisés
```

## Configuration de module (`module.config.ts`)

```ts
const config: ModuleConfigSchema = {
  name: "profil",
  type: "core",          // Module core = chargé en eager (synchrone)
  enabled: true
};
```

Le module profil est **core** pour garantir qu'il est toujours disponible sans code-splitting, évitant ainsi tout flash de loading lors de l'accès à un profil.

## Routes dynamiques avec loader SSR

Le fichier `routes.tsx` exporte une fonction `routes` (de type `ModuleRouteFactory`) qui crée la route dynamique `/profil/:slug` avec génération automatique des sous-routes pour les tabs:

```ts
export const routes: ModuleRouteFactory = (
  queryClient?: QueryClient,
  config?: SiteConfig
): RouteObject[] => [
  {
    path: "profil/:slug",
    element: <ProfilePage />,
    errorElement: <ProfileErrorBoundary />,
    loader: (args) => profileLoader(args, queryClient, config),
    children: generateTabRoutes(config),
  }
];
```

**Convention**: Les profils sont accessibles via `/profil/:slug`.

**Loader SSR intelligent** (`profileLoader`):
1. Pré-charge les données de l'entité via `prefetchProfileQuery(queryClient, slug)`
2. Détecte le tab actif depuis l'URL (`/profil/:slug/news` → tab "news")
3. Pré-charge les données du tab si nécessaire (ex: news pour les types supportés)
4. Retourne `preloadImages` en plus de `entity` et `activeTab`

```ts
const profileLoader = async (
  { params, request }: LoaderFunctionArgs,
  queryClient?: QueryClient,
  config?: SiteConfig
) => {
  if (!queryClient) return null; // Côté client, skip

  const slug = params.slug;
  if (!slug) {
    throw new Response('Not Found', { status: 404 });
  }

  const url = new URL(request.url);
  const pathSegments = url.pathname.split('/').filter(Boolean);
  const activeTab = pathSegments.length > 2 ? pathSegments[2] : 'about';

  try {
    // 1. Pré-charger les données du profil côté serveur
    const entity = await prefetchProfileQuery(queryClient, slug);

    // Collecter les images critiques pour le préchargement LCP
    const preloadImages: string[] = [];
    const serverData = entity.serverData;
    if (serverData) {
      if (serverData.profilMediumImageUrl && typeof serverData.profilMediumImageUrl === 'string') {
        preloadImages.push(serverData.profilMediumImageUrl);
      }
      // ... bannière, thumb, etc.
    }

    // 2. Pré-charger les données du tab actif (si news)
    if (entity && config?.profiles) {
      const entityType = entity.getEntityType?.() || "";
      const profileConfig = config.profiles[entityType as keyof typeof config.profiles];
      if (profileConfig?.tabs) {
        const tabConfig = profileConfig.tabs.find((tab) => tab.id === activeTab);
        if (tabConfig?.sections?.some(s => s.type === 'news') && NEWS_SUPPORTED_TYPES.has(entityType)) {
          await prefetchNewsQuery(queryClient, entity);
        }
      }
    }

    return { entity, activeTab, preloadImages };
  } catch (error) {
    console.error('Erreur lors du chargement du profil:', error);
    throw new Response('Not Found', { status: 404 });
  }
};
```

**Génération dynamique des routes de tabs** (`generateTabRoutes`):
- Collecte tous les tabs configurés dans `config.profiles`
- Génère les routes enfants: `/profil/:slug/{tabId}`
- Support des sous-routes: `/profil/:slug/news/:newsId`

```ts
const generateTabRoutes = (config?: SiteConfig): RouteObject[] => {
  if (!config?.profiles) return [{ index: true, element: null }];

  const tabsMap = new Map<string, { subRoutes?: ProfileTabSubRoute[] }>();

  // Collecter tous les tabs de tous les types de profils
  Object.values(config.profiles).forEach(profileConfig => {
    profileConfig.tabs?.forEach(tab => {
      tabsMap.set(tab.id, { subRoutes: tab.subRoutes });
    });
  });

  // Générer les routes
  return [
    { index: true, element: null },
    ...Array.from(tabsMap.entries()).map(([tabId, data]) => ({
      path: tabId,
      element: null,
      children: data.subRoutes?.map(sub => ({
        path: sub.path,
        element: null,
      })),
    })),
  ];
};
```

## Context et Provider

### ProfileEntityContext

Le context expose l'entité du profil, sa configuration et son type:

```ts
interface ProfileEntityContextType {
  entity: SearchEntity;      // Entité brute (union type)
  config: ProfileConfig;     // Configuration des sections
  entityType: ProfileType;   // Type: "organizations" | "events" | ...
}
```

### ProfileEntityProvider

Le provider injecte ces valeurs dans le contexte:

```tsx
<ProfileEntityProvider
  entity={entity}
  config={profileConfig}
  entityType={entityType}
>
  <ProfileRenderer />
</ProfileEntityProvider>
```

## Hook useProfileEntity

Ce hook expose l'entité et sa configuration depuis le contexte:

```ts
export function useProfileEntity() {
  const context = useContext(ProfileEntityContext);
  if (!context) {
    throw new Error('useProfileEntity must be used within a ProfileEntityProvider');
  }
  return context;
}
```

**Usage**:

```tsx
function MyProfileComponent() {
  const { entity, config, entityType } = useProfileEntity();
  return <div>{entity.serverData?.name}</div>;
}
```

**Retourne**:
- `entity: SearchEntity` - L'entité brute du profil
- `config: ProfileConfig` - Configuration des sections et tabs
- `entityType: string` - Type d'entité ("organizations", "events", etc.)

## Hook useFormatProfileEntity

Ce hook formatte et normalise les données de l'entité pour l'affichage:

```ts
const {
  logoUrl,
  bannerUrl,
  address,
  organizer,
  name,
  tags,
  badges,
  membersCount,
  projectsCount,
  openingHours,
} = useFormatProfileEntity(entity);
```

## Schéma de configuration (`schema.ts`)

Le module profil utilise **Zod** pour valider la configuration des profils. La configuration principale est définie dans `site-config.json` sous la clé `profiles`:

```ts
// Types d'entités supportés
export const ProfileTypeSchema = z.enum([
  "events",
  "organizations",
  "projects",
  "citoyens",
  "poi"
]);

// Variantes de sections
export const ProfileHeaderVariantSchema = z.enum([
  "hero", "simple", "cover", "minimal", "banner-overlay", "complete"
]);
export const ProfileInfoVariantSchema = z.enum(["sidebar", "inline", "tabs"]);
export const ProfileLayoutVariantSchema = z.enum([
  "default", "modern", "compact", "full-width"
]);

// Schema pour les sous-routes d'un tab
export const ProfileTabSubRouteSchema = z.object({
  path: z.string(),           // ex: ":newsId" pour /profil/:slug/news/:newsId
  component: z.string(),      // ex: "NewsDetailPage"
  loader: z.string().optional(),
});

// Schema pour un tab de profil
export const ProfileTabSchema = z.object({
  id: z.string(),
  label: LocalizedString,
  path: z.string().optional(),    // chemin URL personnalisé (par défaut = id)
  sections: z.array(ProfileSectionSchema).optional(), // Option 1: sections composables
  component: z.enum(["SocialTab", "MembershipTab", "NewsTab", "StructuresTab"]).optional(), // Option 2: composant dédié
  subRoutes: z.array(ProfileTabSubRouteSchema).optional(), // Sous-routes (ex: news/:newsId)
  condition: ProfileTabConditionSchema, // Conditions d'affichage
}).refine(
  (data) => (data.sections && data.sections.length > 0) || data.component,
  { message: "Un tab doit avoir soit 'sections' soit 'component'" }
);

// Conditions d'affichage des tabs
export const ProfileTabConditionSchema = z.object({
  entityTypes: z.array(ProfileTypeSchema).optional(), // Types d'entités compatibles
  permissions: z.array(z.string()).optional(),         // Permissions requises
  userContext: z.enum(["own", "other", "any"]).optional(), // Contexte utilisateur
  auth: z.enum(["required", "anonymous", "any"]).optional(), // Connecté / déconnecté
  access: z.enum(["admin"]).optional(),                // Admin de la fiche OU du site (opt-in)
}).optional();
```

**`condition.access: "admin"`** — onglet visible seulement pour un admin de la fiche affichée ou un
admin du site (admin du porteur du costum, super-admin compris : `isProfileOrSiteAdmin` dans
`lib/tabVisibility.ts`, même gate que `/admin`). Masqué avant hydratation : rien n'en est rendu au
SSR. **Confort d'affichage, pas une protection** : la fiche entière (`serverData`) est sérialisée
dans la page pour tout visiteur ; une donnée qui doit rester privée se restreint côté API. Premier
usage : onglet « Dossier » des organisations de rezo-sante-reunion (coordonnées du représentant
légal, du suivi de dossier et de la direction artistique).

```ts

// Configuration d'un type de profil
export const ProfileConfigSchema = z.object({
  layout: ProfileLayoutVariantSchema.optional().default("default"),
  tabs: z.array(ProfileTabSchema).optional(),     // NOUVEAU: tabs configurables
  sections: z.array(ProfileSectionSchema),        // sections globales (hors tabs)
  hideHeader: z.boolean().optional().default(false),
  hideFooter: z.boolean().optional().default(false),
  seo: z.object({
    titleTemplate: z.string().optional(),
    descriptionTemplate: z.string().optional(),
  }).optional(),
});

// Configuration globale
export const ProfilesConfigSchema = z.object({
  default: ProfileConfigSchema.optional(),
  events: ProfileConfigSchema.optional(),
  organizations: ProfileConfigSchema.optional(),
  projects: ProfileConfigSchema.optional(),
  citoyens: ProfileConfigSchema.optional(),
  poi: ProfileConfigSchema.optional(),
}).optional();
```

### Onglets paramétrables — `tab.props` (MembershipTab)

Un tab en mode `component` accepte `props` (record libre ; `StructuresTab` : validé par le schéma —
`superRefine` — et revalidé à l'exécution, les autres par leur composant). Pour
`MembershipTab` :

```jsonc
{ "id": "membership", "component": "MembershipTab",
  "condition": { "entityTypes": ["citoyens"], "userContext": "own" },
  "props": { "types": ["organizations"], "scope": "costum" } }
```

- `types` : listes affichées parmi `organizations|projects|pois|events` (défaut : les quatre,
  comportement historique) — seules les listes déclarées interrogent le réseau ;
- `scope: "costum"` borne les listes au périmètre du site porteur, **côté serveur**
  (`sourceKey: [slug du porteur]` → `source.keys` OU `reference.costum`, lib ≥ 1.0.179) ;
  `"network"` (défaut) = réseau entier, comme avant. Ne JAMAIS émuler avec un `filters` maison sur
  `source.keys` : on perdrait les fiches rattachées par `reference.costum` seul.

Même commutateur `scope` sur les sections `profile-related` (onglets Projets/Événements d'une
organisation, via `useRelatedEntities`).

### Onglet « Structures » — `StructuresTab` (structures administrées et leurs créneaux)

Sur **son propre** profil, la liste des structures que le compte administre — admin **validé**
(`isAdmin`, sans `isAdminPending`/`toBeValidated`/`isInviting` : la règle serveur
`Authorisation::isElementAdmin`, cf. `lib/adminLinks.ts`), quel que soit leur statut de modération —,
chacune avec ses créneaux de tous statuts (réponses d'un formulaire CoForm) et un bouton « Ajouter
un créneau ». En option : « Modifier » dans le détail d'un créneau, et le groupe des créneaux que le
compte a déposés hors de ses structures. Première config : SSBE.

```jsonc
{ "id": "structures", "component": "StructuresTab",
  "condition": { "entityTypes": ["citoyens"], "userContext": "own", "auth": "required" },
  "props": {
    "answers": { "formId": "<ObjectId du formulaire>",
                 "structureFinderPath": "answers.<étape>.finder<kunik>",   // finder « structure »
                 "editButton": true,                                       // « Modifier » dans le détail
                 "submittedSlots": true },                                 // créneaux déposés ailleurs
    "scope": "costum",                                                     // défaut code
    "structureStatusField": "statusActor",                                 // modération des structures
    "emptyAction": { "label": { "fr": "Voir les structures du réseau" }, "href": "/structure" } } }
```

- **Props validées** par le schéma (`StructuresTabPropsSchema`, `superRefine` de l'onglet) :
  `config:validate` signale un formulaire ou un chemin de finder **mal formé** (ObjectId,
  `answers.<étape>.finder<kunik>`) au bon chemin (`props.answers.structureFinderPath`…) ; un id bien
  formé mais faux ne se voit qu'à l'écran. `structureStatusField` (chemin pointé) est refusé en
  `scope: network` : hors du site porteur, le même champ peut dire autre chose (`statusActor` vaut
  « Une personne morale » dans un autre costum). La config n'étant jamais parsée par Zod au runtime,
  `ProfileTemplateDynamic` revalide les props : invalides, l'onglet ne rend rien ; valides, il les
  transmet NETTOYÉES (`parsed.data`) — une option oubliée du schéma disparaîtrait sans bruit, d'où le
  test « props intactes » de `schema.test.ts`.
- **Affichage** : un accordéon, un bloc par structure (logo, nom, commune, compteurs par statut,
  « Voir la fiche », « Ajouter un créneau ») ; avec `structureStatusField`, une structure **non
  validée** porte une pastille dans son en-tête (« En attente de validation », ou « Validation
  refusée » — deux états pour l'admin, cf. `structureModeration`) et une explication au dépliage
  (« n'apparaît pas encore dans les listes du site » — sa page de profil, elle, reste publique) ; une structure validée n'en porte pas, l'exception seule est
  signalée ; jusqu'à trois structures tout est déplié, au-delà la
  première seule (`defaultOpenStructures`) — seule une structure dépliée charge ses créneaux. Chaque
  créneau tient en une ligne : titre, type, statut de modération (pastille icône + libellé, statut
  NORMALISÉ — cf. `normalizeStatus` : un statut absent se lit « En attente », ici comme dans le
  détail), **bande de la semaine** lundi→dimanche (doublée d'un texte pour les lecteurs d'écran) et
  horaire. La ligne est un bouton nommé par l'action (« Voir le détail du créneau … ») et décrit par
  le reste. Un clic ouvre le détail `coform-answer` (`SlotDetail`, Suspense local : le profil ne
  disparaît pas derrière un spinner au premier chargement), en lecture, ou avec « Modifier » si
  `answers.editButton` — gate du détail : gestionnaire, admin de n'importe quelle structure citée,
  ou auteur (`canEditCoformAnswer`, cf. [07-module-search](07-module-search.md)) ; `user` est projeté
  dans toutes les listes de l'onglet pour que l'auteur soit reconnu partout. Les compteurs d'en-tête ne valent que
  pour une liste complète ; tant qu'une page reste à charger, l'en-tête dit « 50+ créneaux ».
- **Données** : `useUserOrganizations` + `validatedAdminLinkFilters` (+ `sourceKey: [porteur]` en
  `scope: costum`) ; créneaux par `useSearchQuery` filtré sur
  `{ form, "<structureFinderPath>.<id>": { $exists: true } }`. Toutes les listes de l'onglet
  partagent **un préfixe de cache par utilisateur** (`SEARCH_QUERY_KEYS.MANAGED_ANSWERS_PREFIX`,
  défini dans search) et se distinguent par leurs filtres : la réponse dépend du compte, et le
  détail d'un créneau les rafraîchit toutes d'un appel après une modification (un créneau peut
  changer de groupe). Côté SSBE, le hook `SportSanteBienetre::searchAnswers` lève le filtre
  « Validé » quand la recherche est bornée, en `$and`, à une structure que l'utilisateur administre
  (la première condition stricte décide) ou à ses propres créneaux (`isBoundToOwnAnswers`) ; contrat :
  `modules/costum/tests/SportSanteBienetreBoundSearchTest.php`.
  Ce filtre vaut sur le chemin nominal (recherche portant le costum) : **ce n'est pas une frontière
  d'accès** — des chemins hors hook existent côté serveur (cf. doc projet SSBE, §13).
- **Ajout** : `CoFormModal` (lazy) avec le finder **prérempli** (`buildFinderDefaultValues`) et
  **masqué** (`hiddenFields`, cf. [21-module-coform](21-module-coform.md)), `elementId` = la
  structure — le brouillon est rangé par structure, sans quoi un brouillon commencé ailleurs
  changerait en silence la valeur du champ masqué. Après l'enregistrement : toutes les listes gérées
  du compte sont invalidées (préfixe partagé) et cette structure est dépliée, donc rechargée ; rien de
  public (un créneau n'est publié qu'à sa validation). Un ajout depuis une liste publique
  (`/creneaux`, `useAnswerCreated`) invalide aussi ces listes.
  Le formulaire est préchauffé au survol/focus du bouton ; à la fermeture d'une boîte, le focus
  revient à l'élément qui l'a ouverte (au bouton « Ajouter » de l'en-tête si c'était celui de l'état
  vide, que la liste remplace — `useReturnFocus`). Une ligne peut aussi quitter sa liste au
  rechargement qui suit une modification (créneau changé de structure) : dans les secondes qui suivent
  la fermeture, l'arrivée des données relance la vérification — repli sur le déclencheur du groupe,
  puis sur le titre de l'onglet si le groupe entier disparaît.
- **Créneaux déposés ailleurs** (`answers.submittedSlots`) : sous les structures, un groupe « Mes
  autres créneaux » (« Mes créneaux » pour un compte sans structure) liste les créneaux que le compte
  a DÉPOSÉS (`{ form, user: <id> }`, `user` projeté pour reconnaître l'auteur) sous une structure qu'il
  n'administre pas, ou sans structure — tous statuts. Ceux d'une structure listée sont écartés
  côté client (`citedStructures` : toutes les structures du finder, qui est `multiple`) ; chaque
  ligne dit sa structure. Rendu seulement quand la liste des structures est connue (l'exclusion en a
  besoin) et s'il a du contenu. **Exige le hook serveur** : sans `isBoundToOwnAnswers`, un auteur
  non admin n'y verrait que ses créneaux validés.
- **SSR** : tout dépend de `me` → neutralisé avant hydratation (titre + squelette), aucun
  préchargement. La condition `userContext` attend désormais l'hydratation (`lib/tabVisibility.ts`) :
  un onglet `own` n'apparaît qu'après, ce qui supprime aussi l'écart SSR/client d'« Amis » et de
  « Communautés ».
- **Modification** (`answers.editButton`) : le statut ne craint rien — un non-admin du costum ne le
  voit ni ne l'envoie (`isAdminOnly`), et `SaveAnswerAction` fusionne champ par champ ; le finder
  structure reste modifiable (un créneau déplacé change de groupe, ou quitte l'onglet).

### Routage d'ÉDITION — `editModals[]` + clauses `when`

`profiles.<type>` accepte une **table de routage** vers les forms costum d'édition (multi
sous-types) — premier match gagne, repli `edit-profile` :

```jsonc
"poi": {
  "editModals": [
    { "editModal": "edit-institut-bleu-financement",
      "editModalMatch": { "type": "financement" },
      "when": { "or": [ { "field": "sourceKeys", "op": "contains", "value": "institutBleu" },
                        { "field": "reference.costum", "op": "contains", "value": "institutBleu" } ] } },
    { "editModal": "edit-institut-bleu-financement",
      "editModalMatch": { "reference.costumTypes.institutBleu": "financement" },
      "when": { /* périmètre */ } }
  ]
}
```

- `editModalMatch` : égalité plate champ→valeur (`contains` implicite sur tableau), évaluée sur la
  vue `entityMatchData` (chemins **pointés** résolus + champs synthétiques `sourceKey`/`sourceKeys`) ;
- `when` : prédicat complet (grammaire formEngine) — **toujours borner par le périmètre du costum**
  (`sourceKeys` OU `reference.costum`) : sans clause, une route par `type` matche les entités
  homonymes d'AUTRES sites (3 765 `recoveryCenter` en base, la plupart étrangers). Le préflight
  `tests/preflight/edit-modal-scope.test.ts` le vérifie sur toutes les configs ;
- la paire historique `editModal`/`editModalMatch` à plat reste supportée (rétro-compat) ;
- ⚠ un champ non PROJETÉ par `baseParams.defaultFields` vaut `undefined` dans les résultats de
  recherche → la règle ne matche jamais, en silence.

### Champs du profil CITOYEN réservés à un costum

Un champ réservé à un seul site sur le profil CITOYEN (ex. parent62 : `territoires`, liste fermée
de 9 valeurs propres à ce réseau, et `structureRegister`, employeur) suit **exactement la même
recette qu'une organisation/un POI costum**, pas une clé générique dans `site-schema.ts` :

1. **Backend** : déclarer le champ dans `costum.typeObj.<clé>` du costum concerné (`persons`,
   `citoyen`, `citoyens` ou `person` — toutes reconnues, `cocolight-api-client/src/costum/
   liveDigest.ts` `TYPEKEY_TO_COLL`), sous `dynFormCostum.beforeBuild.properties` — même forme que
   pour `organizations`/`poi`. Donnée de costum (base), pas du code.
2. **`SCOPE_COLLECTIONS`** (`cocolight-api-client/src/costum/runtime.ts`) inclut `"citoyens"` depuis
   le SDK `1.0.19x`+ (commit `3a4d7e1`, docs/33 backend côté SDK) : le digest live résout bien les
   champs costum d'un citoyen, et `_costumCtx.schema` élargit le `DraftProxy` exactement comme pour
   une fiche (`BaseEntity.ts`, combinedSchema.allOf). ⚠️ Ne pas confondre avec `ScopeCollection`
   (`runtime.ts`, `"poi"|"organizations"|"projects"|"events"`, SANS `citoyens`) : celle-là ne régit
   que la **création** par costum (`me.costum(slug).organization(...)`) — la lib ne crée jamais de
   citoyen par ce biais (inscription seule), mais la LECTURE/ÉCRITURE de champs costum sur un
   citoyen existant, elle, fonctionne.
3. **Écriture** : `User._update()` (`cocolight-api-client/src/api/User.ts`) sépare automatiquement
   les clés costum déclarées (`_costumOnlyKeys()`) des blocs standards et les envoie en UN seul
   `element/save` collection=`citoyens` (`SAVE_CITOYEN`, `_saveCostumViaElementSave`) — qui passe
   par `DataValidator::validate` AVEC le costum posté, donc jamais rejeté par le `DraftProxy`. Aucun
   correctif PHP (`Person::$dataBinding`/`Element::updateBlock`) n'est nécessaire : ce chemin est
   différent de la liste blanche figée d'`updateBlock`.
4. **Formulaire côté site-json** : un `costumForm` dédié (`entityType:"citoyens"`), routé par
   `profiles.citoyens.editModals` (`userContext:"own"` + un `when` qui borne la route) — PAS une
   option dans le descripteur générique partagé (`editProfileConfig`/`editProfile.descriptor.ts`),
   qui reste identique pour tous les sites. **La condition du `when` n'est PAS universelle — elle
   dépend de comment le site peuple ses citoyens** :
   - `sport-sante-bien-etre`/`maison-sport-sante-la-tampon` (commit `2fe9e545`) : `sourceKeys`/
     `reference.costum` contient le slug — fonctionne car leurs professionnels s'inscrivent via le
     flux costum-scopé (`UserApi.register({costumSlug})`, estampille à l'inscription).
   - `parent62` (`costumForms.parent62-citoyen`) : `links.memberOf.<id de l'organisation porteuse>`
     validé — ses coordinateur·rices étaient déjà des comptes existants AVANT ce lot, jamais
     estampillés `source.key`/`reference.costum` (cette estampille n'est jamais posée
     rétroactivement) ; seule l'adhésion réelle (lien `memberOf` à l'organisation) les identifie.

   Choisir le bon `when` au cas par cas : si le site inscrit ses citoyens via le costum, la
   provenance (`sourceKeys`/`reference.costum`) suffit ; si ses membres existaient déjà (ou
   s'inscrivent hors costum), router sur l'adhésion (`links.memberOf`) est la seule option fiable.

⚠️ Composants `_location`/`editSocial` (widgets dédiés d'`editCitoyenDescriptor`, adresse/réseaux
sociaux) : leur lecture/écriture est câblée dans le pipeline `editProfilePayload.ts`, PAS dispo
tel quel pour un costumForm autonome — reprendre l'adresse via les champs à plat + `serializeGroups.
address` (codecs génériques `address:read`/`address:write`, `sharedCodecs.ts`), comme le fait déjà
le costumForm SSBE/Ekilib.re ; les réseaux sociaux n'y sont pas repris non plus (même choix assumé
par ce précédent).

### Menus d'ajout — `addConfig` (builtins costum-aware + items custom)

Sur la section `profile-header` : `addConfig` gouverne le menu « Créer ». Un builtin
(`organization|project|event|poi`) non désactivé ouvre le **form costum du site** quand il en
existe exactement UN pour ce type (`costumCreateKey`, `components/add/addModals.ts`, lu par
`useCostumAddModal` — même règle que `create: "inherit"` de l'admin : la règle commune
`siteCostumAddModal`) ; ≥ 2 forms → modale
standard conservée, le site déclare l'entrée voulue via `addConfig.custom`. Le bouton « Ajouter »
d'un finder coform ne suit PAS cette règle : un formulaire costum n'y sert que déclaré
(`coform.finderAddNew`, cf. [21-module-coform](21-module-coform.md)) :

```jsonc
"addConfig": { "organization": false, "project": false, "event": false, "poi": false,
  "custom": [ { "modalKey": "add-institut-bleu-acteur",
                "label": { "fr": "Référencer ma structure" }, "icon": "anchor",
                "condition": { "auth": "required", "userContext": "own" } } ] }
```

`condition.userContext` (`own|other|any`) est évalué contre le PROFIL VISITÉ (visibilité) — sans
lui, un item custom apparaît aussi sur le profil d'autrui (les builtins, eux, sont gardés par les
permissions).

## Sections de profil

Le module profil propose **22 types de sections** configurables:

| Section                    | Type                         | Variantes/Options                              | Description                               |
| -------------------------- | ---------------------------- | ---------------------------------------------- | ----------------------------------------- |
| `profile-header`           | ProfileHeaderSection         | hero, simple, cover, minimal, banner-overlay, complete | En-tête avec bannière et logo |
| `profile-info`             | ProfileInfoSection           | sidebar, inline, tabs                          | Informations générales et contact         |
| `profile-info-tl`          | ProfileTiersLieuxInfoSection | —                                              | Informations tiers-lieux (variante custom)|
| `profile-about`            | ProfileAboutSection          | layout: column, grid                           | Description et à propos                   |
| `profile-about-tl`         | ProfileTiersLieuxAboutSection| —                                              | À propos tiers-lieux (variante custom)    |
| `profile-about-ssbe`       | ProfileSsbeAboutSection      | —                                              | À propos SSBE (variante custom)           |
| `profile-parent62-about`   | ProfileParent62AboutSection  | —                                              | À propos parent62 (variante custom, 2 costumForms `organizations` distingués par tag) |
| `profile-map`              | ProfileMapSection            | height, zoom, showMarker                       | Carte de localisation (Leaflet)           |
| `profile-organizer`        | ProfileOrganizerSection      | showLogo, showDescription, showLink            | Organisateur/Porteur de projet            |
| `profile-members`          | ProfileMembersSection        | limit, showRole, showManagement                | Liste des membres                         |
| `profile-gallery`          | ProfileGallerySection        | columns, lightbox                              | Galerie d'images avec lightbox (add/delete inline admin) |
| `profile-documents`        | ProfileDocumentsSection      | —                                              | Documents/fichiers non-image (liste + télécharger ; add/delete inline admin) |
| `profile-related`          | ProfileRelatedSection        | relationType, limit                            | Entités liées (projects, events, poi, organizations) |
| `profile-actions`          | ProfileActionsSectionSchema  | showEditButton, showAddDropdown, layout        | Boutons d'action (éditer, ajouter, email) |
| `profile-event-dates`      | ProfileEventDatesSectionSchema | showType, dateFormat                         | Dates d'événement (start/end)             |
| `profile-badges`           | ProfileBadgesSectionSchema   | layout (grid, flex, list), maxDisplay          | Badges et certifications                  |
| `profile-tags`             | ProfileTagsSectionSchema     | maxDisplay, linkable, searchOnClick, hideTags (tags non affichés, égalité stricte — un marqueur d'annuaire classe la fiche sans se lire) | Tags et mots-clés                         |
| `profile-fields`           | ProfileFieldsSectionSchema   | variant (card, plain), columns (1, 2), fields[] | **Champs d'entité déclarés en config** — dont les champs costum, sans code par site |
| `profile-opening-hours`    | ProfileOpeningHoursSectionSchema | format (table, list, compact), showCurrentStatus | Horaires d'ouverture          |
| `profile-tab-layout`       | ProfileTabLayoutSectionSchema | leftSections, rightSections                   | Layout deux colonnes pour tabs            |
| `profile-template-dynamic` | ProfileTemplateDynamicSchema | —                                              | Template dynamique basé sur config        |
| `profile-tools`            | ProfileToolsSectionSchema    | title, sticky                                  | « Nos outils » générique (`ourTools`), éditable par les admins — équivalent sans vocabulaire tiers-lieux du bloc de `profile-info-tl` |

### Fiches liées dans la carte Informations (`profile-info.linkedEntities`)

Option **opt-in** (absente = aucun rendu) : des lignes « libellé : noms » sous l'adresse et les dates de
la carte `profile-info`, chaque nom renvoyant vers la fiche liée (`/profil/<slug>`, nom seul sans slug).

```json
"linkedEntities": [
  { "label": { "fr": "Porteur du projet" }, "icon": "flag", "linkField": "links.projects", "onlyParent": true },
  { "label": { "fr": "Lieu de santé" }, "icon": "hospital", "linkField": "links.projects", "tags": ["lieux-sante"] }
]
```

Les fiches sont cherchées **du côté lié** (`searchCostum` via `useLinkedEntitiesQuery`) : celles dont
`<linkField>.<id de la fiche affichée>` existe (défaut `links.projects`), bornées par `tags`. Pourquoi
pas depuis la fiche affichée : un lien de contribution ne dit rien de la NATURE de l'organisation liée
(lieu de santé, porteur…), son étiquette si. `onlyParent` ne garde que les fiches déclarées dans
`parent` (le porteur) — sans parent, aucune requête n'est envoyée. `searchType` : `organizations`
(défaut), `projects` ou `events`. Une ligne sans résultat ne s'affiche pas. Logique pure :
`lib/linkedEntities.ts` (filtre, activation, lignes).

### Compteurs de l'encart « Réserver en ligne » (`profile-info-tl`)

`roomPath`, `coworkingPath` et `bedRoomPath` décrivent chacun une ressource réservable :
`{ id, place, type, … }` — `id` est le formulaire CoForm dont on lit les réponses, `place` le chemin
du champ. **`type` décide de ce qu'on compte**, et c'est le piège :

| `type` | Compte | À utiliser pour |
|---|---|---|
| `single` (défaut) | la SOMME du champ numérique sur toutes les réponses | une capacité saisie : places d'hébergement, postes de travail |
| `array` | la somme des longueurs du tableau, moins son en-tête | une liste de lignes : salles de réunion |
| `answer` | le NOMBRE DE RÉPONSES | des offres, quand aucune capacité n'est saisie |

Se tromper de mode donne un chiffre **plausible et faux** : `answer` sur l'hébergement affichait « 1 »
sur un lieu déclarant 10 places dans son unique offre (24/09). Les trois modes vivent dans une seule
fonction pure, `components/sections/custom/compteRessources.ts`, testée — le corps était auparavant
recopié trois fois dans le composant, et celui des salles avait perdu la branche `answer`.

⚠️ Le libellé affiché doit suivre le mode : compter des places et écrire « chambres » est un second
bug. Les clés sont `ProfileTiersLieuxInfo.accommodation`/`accommodationPlural`.

### `profile-fields` — champs d'entité config-driven

Pendant profil de `preview.type: "facets"` (module search) : rend **les champs déclarés en config**,
y compris les champs **costum**, sans une ligne de code par site. C'est l'alternative générique aux
sections nommées par site (`profile-info-tl`, `profile-about-ssbe`) — à préférer pour tout nouveau
besoin d'affichage de champs.

```jsonc
{
  "type": "profile-fields",
  "title": { "fr": "Informations de la structure" },
  "variant": "card",          // "card" (défaut) | "plain"
  "columns": 2,               // 1 (défaut) | 2
  "fields": [
    { "field": "acronym",           "label": { "fr": "Acronyme" },   "icon": "badge" },
    { "field": "categoryThematic",  "label": { "fr": "Catégories" }, "icon": "layers" },
    { "field": "address.postalCode","label": { "fr": "Code postal" },"icon": "map-pin" },
    { "field": "otherSociaNetworks","label": { "fr": "Réseaux sociaux" },
      "icon": "share-2", "format": "socialLinks" }
  ]
}
```

- `field` : dot-path dans `serverData` (`address.addressLocality`…).
- `format` : `text` (défaut) · `link` · `email` · `tel` · `socialLinks`.
- `socialLinks` lit la forme legacy `[{ type, link }]` **et** tolère les entrées où `type`/`link`
  sont des tableaux parallèles (saisie legacy non normalisée) — elles sont aplaties.
- **Les champs vides sont omis** ; si aucun champ n'a de valeur, la section ne rend rien.

Logique pure isolée et testée dans `lib/profileFields.ts` (`buildProfileFieldRows`, `fieldHref`,
tests `profileFields.test.ts`). La résolution de valeur réutilise `resolveServerDataPath` /
`toFacetTokens` du module search — même sémantique que les facettes de recherche (une chaîne
« a, b » compte pour deux valeurs).

Chaque section a son propre schéma Zod avec des options configurables. Exemple pour `profile-header`:

```ts
export const ProfileHeaderSectionSchema = z.object({
  type: z.literal("profile-header"),
  variant: ProfileHeaderVariantSchema.optional().default("hero"),
  showBackButton: z.boolean().optional().default(true),
  showShareButton: z.boolean().optional().default(true),
  showEditButton: z.boolean().optional().default(false),
  showBanner: z.boolean().optional().default(true),
  showAvatar: z.boolean().optional().default(true),
  bannerHeight: z.string().optional().default("384px"),
  avatarSize: z.string().optional().default("160px"),
  avatarOverlap: z.boolean().optional().default(true),
  showLocation: z.boolean().optional().default(true),
  allowUpload: z.boolean().optional().default(true),
  showActions: z.boolean().optional().default(true),
  showAddDropdown: z.boolean().optional().default(true),
  addConfig: AddConfigSchema,
  addDropdownLabel: LocalizedString.optional(),
  showEmailButton: z.boolean().optional().default(true),
  showDeleteButton: z.boolean().optional().default(false),   // cf. encart « Supprimer une fiche »
  deleteRedirectPath: z.string().optional().default("/"),
  showReservationButton: z.boolean().optional().default(false),
  // Opt-in : le bouton « Voir toutes les photos » ne s'affiche QUE si le type de
  // profil courant possède un onglet `gallery` dans sa config (`profiles[type].tabs`).
  // Ce flag permet de le forcer masqué même si l'onglet gallery existe.
  // Lien généré via buildProfileTabUrl(siteConfig, entity, tab => tab.id === "gallery").
  showAllPhotosButton: z.boolean().optional().default(true),
});
```

**Bannière et photo de profil — envoi** (`ProfileImageUpload`) : le recadrage propose un format — « Original » (ratio de la
photo, sélectionné par défaut), 16:9, 3:1, 4:3, carré — ou « Utiliser l'image entière », qui envoie le
fichier d'origine sans le retoucher. Une photo de profil non carrée est complétée, avant l'envoi, en
carré transparent (PNG, image entière centrée — `padFileToSquare`) : elle s'affiche en rond
`object-cover` hors de l'en-tête et le backend en tire une miniature 50×50 recadrée au centre. Le carré
est plafonné à 1024 px (`MAX_SQUARE_SIDE`, image réduite en gardant ses proportions) : sans plafond, une
photo 4000×3000 donnait un PNG de plusieurs dizaines de Mo, et Safari iOS refuse d'exporter un canvas
au-delà de 16,7 Mpx. La mise au carré plafonnant déjà la taille, la photo n'est allégée
(`lightenImage`, comme la bannière) que lorsqu'elle la rend telle quelle — photo déjà carrée, ou mise au
carré en échec : un seul passage canvas dans le cas courant, jamais un envoi à pleine taille. Après un échec d'envoi,
le champ fichier est remis à zéro pour qu'on puisse rechoisir la même photo. La bannière,
elle, est allégée avant l'envoi (`lightenImage` : au-delà de 1 Mo, plus grand côté ramené à 1920 px,
JPEG 0,85) et sa zone de recadrage (`cropW`/`cropH`) suit les dimensions du fichier envoyé (`fitWithin`) :
envoyée telle quelle, une photo d'appareil (15,8 Mo, 6875×4544) dépassait la taille de requête de PHP
— le backend ne recevait aucun fichier (« Le chargement du document ne s'est pas deroulé correctement »). L'affichage, lui, ne change pas (cadre fixe en `object-cover`).
⚠️ `bannerHeight` n'est lu par aucun composant.

### Supprimer une fiche depuis son profil

`showDeleteButton: true` ajoute « Supprimer cette fiche » **en dernier** dans le menu d'actions de
l'en-tête d'une **organisation ou d'un projet**, derrière un séparateur, avec un dialogue de
confirmation. Deux conditions, jamais une
seule : l'option posée par le site ET `permissions.isAdmin` sur CETTE fiche. `deleteRedirectPath`
(défaut `/`) dit où atterrir, la page de la fiche n'existant plus après coup.

⚠️ **Ce n'est pas le « retrait » du référencement.** L'action appelle `element/delete` via
`Organization.delete()` / `Project.delete()` : la fiche quitte Communecter en entier, pour tous les sites, pas seulement
celui qui l'affichait. Pour détacher une fiche d'un costum en la laissant vivre, c'est l'onglet
« Référencement » de l'admin qu'il faut (`reference.costum`).

Trois gardes se superposent et aucune ne remplace les autres : l'option + `isAdmin` côté client, la
garde SDK `isAuthorOrAdmin` (auteur ou administrateur, hiérarchie comprise), puis `canDeleteElement`
côté backend. La mutation (`actions/mutations/lifecycle.ts`) invalide la fiche ET les listes de
recherche — sans quoi le lieu supprimé resterait affiché dans l'annuaire.

Sentinelle de parc : `tests/preflight/profile-delete-button.test.ts` liste les sites qui l'ouvrent,
vérifie que la destination est une page réelle et que l'option ne vit que sur un profil
d'organisation ou de projet (les autres types n'ont pas d'« admin de la fiche »).

## ProfileRenderer

Le `ProfileRenderer` est le composant principal qui:
1. Récupère la configuration via `useProfileEntity()`
2. Applique le layout configuré
3. Rend les sections via `ProfileSectionRenderer`

```tsx
export function ProfileRenderer() {
  const { config } = useProfileEntity();

  return (
    <div className={`profile-layout-${config.layout}`}>
      {config.sections.map((section, idx) => (
        <ProfileSectionRenderer key={idx} section={section} />
      ))}
    </div>
  );
}
```

## ProfileSectionRenderer

Le `ProfileSectionRenderer` utilise `lazy()` de **vite-preload** (pas `lazyNamed`) pour chaque type de section. Il distingue les sections de profil des sections de site generiques :

```tsx
import { lazy } from "vite-preload";
import { SectionRenderer } from "@/components/sections/SectionRenderer";
import { useProfileEntity } from "./hooks/useProfileEntity";

// Lazy load des sections
const ProfileHeader = lazy(() => import("./components/sections/ProfileHeader"));
const ProfileInfo = lazy(() => import("./components/sections/ProfileInfo"));
const ProfileAbout = lazy(() => import("./components/sections/ProfileAbout"));
const ProfileTiersLieuxInfo = lazy(() => import("./components/sections/custom/ProfileTiersLieuxInfo"));
const ProfileTiersLieuxAbout = lazy(() => import("./components/sections/custom/ProfilTiersLieuxAbout"));
// ... etc (17 sections profil + 1 template)

// Profile-specific section types
const PROFILE_SECTION_TYPES = [
  "profile-header", "profile-info", "profile-info-tl",
  "profile-about", "profile-about-tl", "profile-map",
  "profile-organizer", "profile-members", "profile-gallery",
  "profile-related", "profile-actions", "profile-event-dates",
  "profile-badges", "profile-tags", "profile-opening-hours",
  "profile-tab-layout", "profile-template-dynamic", "profile-tools",
] as const;

export function ProfileSectionRenderer({ section }: ProfileSectionRendererProps) {
  const { entity } = useProfileEntity();

  // Check if it's a profile-specific section
  const isProfileSection = PROFILE_SECTION_TYPES.includes(section.type as typeof PROFILE_SECTION_TYPES[number]);

  if (!isProfileSection) {
    // Special handling for news sections - inject profile entity
    if (section.type === 'news') {
      return <SectionRenderer section={{
        ...section,
        props: { ...section.props, entitySlug: entity?.slug }
      }} />;
    }
    // It's a site section - use the SectionRenderer
    return <SectionRenderer section={section as Section} />;
  }

  // Handle profile-specific sections via switch
  switch (section.type) {
    case "profile-header":
      return <ProfileHeader section={section} />;
    case "profile-info-tl":
      return <ProfileTiersLieuxInfo section={section} />;
    case "profile-about-tl":
      return <ProfileTiersLieuxAbout section={section} />;
    // ... etc
    default:
      console.warn(`Unknown profile section type: ${section.type}`);
      return null;
  }
}
```

**Points cles** :
* Utilise `lazy()` de vite-preload (pas `lazyNamed`) -- tous les composants ont un `export default`
* Les sections non-profil sont deleguees au `SectionRenderer` global
* Les sections `news` recoivent automatiquement le `entitySlug` du profil courant

### Variante `complete` — comportements spécifiques

`ProfileHeaderComplete` (`components/sections/headers/ProfileHeaderComplete.tsx`) intègre deux comportements notables :

**Bouton « Voir toutes les photos » — opt-in** :
Le bouton n'est rendu que si le type de profil courant a un onglet `gallery` configuré. Le check est fait via `buildProfileTabUrl(siteConfig, entity, tab => tab.id === "gallery")` : si aucun onglet `gallery` n'existe pour ce type, `galleryHref` est `null` et le bouton est supprimé. Le flag `showAllPhotosButton: false` dans la config permet de le masquer même quand l'onglet existe. Le lien pointe vers `/profil/:slug/gallery`.

**Bouton « Contacter par email »** :
Utilise `<Button asChild>` avec un `<a href="mailto:…">` natif au lieu de `window.location.href`. Cette approche est plus fiable (respect du client mail par défaut, ouverture dans un nouvel onglet possible) et accessible.

**`ProfileActions` (`components/sections/ProfileActions.tsx`)** applique le même correctif mailto (`<Button asChild><a href="mailto:…">`), alignant le comportement de la section `profile-actions` avec la variante `complete`.

## SEO dynamique (ProfileSeo)

Le composant `ProfileSeo` génère les meta tags dynamiquement:

```tsx
<ProfileSeo
  entity={entity}
  isLoading={false}
  entityType={entityType}
/>
```

Il génère:
- `<title>` avec template configurable
- `<meta name="description">` avec template configurable
- Open Graph tags (og:title, og:description, og:image, og:type)
- Twitter Card tags
- Données structurées JSON-LD (Organization, Event, Person, Place)

## i18n et traductions

Le module profil gère ses propres traductions:

```ts
// i18n.ts
import i18n from "@/i18n";
import enTranslations from "./i18n/en.json";
import frTranslations from "./i18n/fr.json";

i18n.addResourceBundle("en", "modules/profil", enTranslations, true, true);
i18n.addResourceBundle("fr", "modules/profil", frTranslations, true, true);
```

Utilisation dans les composants:

```tsx
import { useT } from "@/hooks/useT";
import { useLoadNamespace } from "@/hooks/useLoadNamespace";

function ProfilePage() {
  useLoadNamespace("modules/profil");
  const t = useT("modules/profil");

  return <h1>{t("ProfilePage.title")}</h1>;
}
```

Clés i18n ajoutées récemment :

| Clé (namespace `modules/profil`) | fr | en |
|-----|----|----|
| `ProfileRelated.empty.organizations` | `"Aucune organisation liée"` | `"No related organizations"` |
| `ImageUploadField.dropHint` | `"Glisser-déposer ou cliquer pour choisir"` | `"Drag & drop or click to choose"` |
| `ImageUploadField.remove` | `"Retirer l'image"` | `"Remove image"` |
| `ImageUploadField.imageOnly` | `"Seules les images sont acceptées."` | `"Only images are accepted."` |
| `AddPoiEquipement.*` (100+ clés) | Libellés/étapes/champs du wizard équipement | (parité fr/en complète) |

Les clés `AddPoiEquipement` couvrent : titres/descriptions par mode (add/edit), 4 étapes (`general`, `legal`, `structure`, `usage`), indicateur de progression (`stepIndicator`/`stepAria`), section matches (doublons détectés), tous les champs et placeholders des sélecteurs, blocs PMR, PSHS, boutons de navigation. La parité fr/en est complète dans `i18n/fr.json` et `i18n/en.json` (`src/modules/profil/i18n/`).

Ces clés sont utilisées par `ProfileRelated.tsx` (`getEmptyTitle()`) et les nouveaux composants décrits ci-dessous.

## Configuration JSON dans site-config.json

Exemple de configuration des profils avec **tabs** dans `site-config.json`:

```json
{
  "profiles": {
    "default": {
      "layout": "default",
      "sections": [
        { "type": "profile-header", "variant": "complete" }
      ],
      "tabs": [
        {
          "id": "about",
          "label": { "fr": "À propos", "en": "About" },
          "sections": [
            { "type": "profile-about" },
            { "type": "profile-map", "zoom": 15 }
          ]
        },
        {
          "id": "news",
          "label": { "fr": "Actualités", "en": "News" },
          "sections": [
            { "type": "news", "props": { "maxItems": 20, "showAddButton": true } }
          ],
          "subRoutes": [
            { "path": ":newsId", "component": "NewsDetailPage" }
          ],
          "condition": {
            "entityTypes": ["organizations", "projects", "citoyens"]
          }
        },
        {
          "id": "members",
          "label": { "fr": "Membres", "en": "Members" },
          "component": "MembershipTab",
          "condition": {
            "entityTypes": ["organizations", "projects"]
          }
        }
      ],
      "hideHeader": false,
      "hideFooter": false
    },
    "organizations": {
      "layout": "modern",
      "sections": [
        { "type": "profile-header", "variant": "banner-overlay", "showAddDropdown": true }
      ],
      "tabs": [
        {
          "id": "about",
          "label": { "fr": "À propos", "en": "About" },
          "sections": [
            { "type": "profile-tab-layout",
              "leftSections": [{ "type": "profile-about" }],
              "rightSections": [{ "type": "profile-info" }]
            }
          ]
        },
        {
          "id": "social",
          "label": { "fr": "Réseau", "en": "Network" },
          "component": "SocialTab"
        },
        {
          "id": "organizations",
          "label": { "fr": "Organisations partenaires", "en": "Partner organizations" },
          "sections": [
            { "type": "profile-related", "relationType": "organizations" }
          ]
        }
      ],
      "seo": {
        "titleTemplate": "{name} - Organisation",
        "descriptionTemplate": "{shortDescription}"
      }
    },
    "events": {
      "layout": "default",
      "sections": [
        { "type": "profile-header", "variant": "cover" },
        { "type": "profile-event-dates", "showType": true }
      ],
      "tabs": [
        {
          "id": "about",
          "label": { "fr": "Détails", "en": "Details" },
          "sections": [
            { "type": "profile-about" },
            { "type": "profile-organizer" },
            { "type": "profile-map", "zoom": 15 }
          ]
        }
      ]
    }
  }
}
```

**Système de tabs**:
- Chaque tab génère une route: `/profil/:slug/{tabId}`
- Les sous-routes permettent des pages de détail: `/profil/:slug/news/:newsId`
- `condition` contrôle l'affichage selon le type d'entité ou les permissions

**Onglet « Organisations partenaires » (`relationType: "organizations"`)** :
L'onglet affichant les organisations partenaires doit être placé sous `profiles.organizations` (pas `projects`). Il repose sur le cas `"organizations"` de `useRelatedEntities` qui n'est accessible que si `isOrganization(entity)` est vrai. En config `config.prod.tiers-lieux.json`, le tab est déclaré avec `"id": "organizations"` et `"relationType": "organizations"` directement dans `profiles.organizations.tabs`.

**Hiérarchie de configuration**:
1. Configuration spécifique au type (`organizations`, `events`, etc.)
2. Si absente, fallback sur `default`
3. Si `default` absente, configuration hardcodée dans ProfilePage

## Flux d'exécution complet

1. **URL**: Utilisateur accède à `/profil/mon-organisation`
2. **Route matching**: React Router match la route `profil/:slug` du module profil
3. **Loader SSR** (côté serveur uniquement):
   - Appel API `entityBySlug(slug)`
   - Détection du tab actif depuis l'URL
   - Pre-fetch des données de l'entité ET du tab actif (ex: news)
4. **ProfilePage**:
   - Détection du type d'entité via `entity.getEntityType()`
   - Récupération de la config profil depuis `siteConfig.profiles[type]`
   - Injection dans ProfileEntityProvider
5. **ProfileRenderer / ProfileTemplateDynamic**:
   - Récupération entity + config via `useProfileEntity()`
   - Rendu des sections globales et des tabs via React Router Outlet
6. **Sections individuelles**:
   - Accès à l'entité typée via `useProfileEntity()`
   - Utilisation des type guards si nécessaire
   - Formatage des données via `useFormatProfileEntity()`

## Hooks principaux

Le module profil expose de nombreux hooks specialises :

| Hook | Fichier | Usage |
|------|---------|-------|
| `useProfileEntity` | `hooks/useProfileEntity.tsx` | Accès à l'entité typée depuis le contexte |
| `useFormatProfileEntity` | `hooks/useFormatProfileEntity.tsx` | Formatage des données pour l'affichage |
| `useProfilPermissions` | `hooks/useProfilPermissions.ts` | Permissions du profil courant |
| `useCostumAddModal` | `hooks/useCostumAddModal.ts` | Modale d'ajout d'un type : le form costum du site s'il y en a un seul (`costumCreateKey`), sinon `add-<type>` — `AddEntityDropdown`, agenda d'un commun AAC |
| `useEntityMutation` | `hooks/useEntityMutation.tsx` | Mutations CRUD **génériques** (create/edit) — remplace `useAddPoi`/`useUpdatePoi`/`useAddTiersLieu`/`useEditTiersLieu`/`useOrganizationMutations`/`useProjectMutations` |
| `usePoiEquipementMatches` | `hooks/usePoiEquipementMatches.ts` | Détection doublons POI par adresse/type (debounce 400 ms) |
| `useMembershipQuery` | `hooks/useMembershipQuery.tsx` | Query membership |
| `useMembersQuery` | `hooks/useMembersQuery.tsx` | Query membres |
| `useProfileMutations` | `hooks/useProfileMutations.tsx` | Mutations profil (edit, upload) |
| `useRelatedEntities` | `hooks/useRelatedEntities.tsx` | Entités liées (projets, events, poi, organisations partenaires) |
| `useProfileSetup` | `hooks/useProfileSetup.ts` | Setup initial du profil |
| _(mutations relationnelles)_ | `actions/mutations/` | follow / friend / join / leave — voir [Système d'actions](#système-dactions-entity-actions) |

### `useRelatedEntities` — détail

```ts
// types.ts
export type RelationType = "organizations" | "projects" | "events" | "poi";

export interface UseRelatedEntitiesResult {
  entities: (Organization | Project | Event | Poi)[];
  // ...
}
```

Le hook `useRelatedEntities(entity, relationType, params?)` gère quatre `case` dans son switch :

| `relationType` | Condition sur `entity` | Appel API |
|---|---|---|
| `"projects"` | `isOrganization(entity)` | `entity.getProjects(queryParams)` |
| `"events"` | `isOrganization` ou `isProject` | `entity.getEvents(queryParams)` |
| `"poi"` | `isOrganization(entity)` | `entity.getPois(queryParams)` |
| `"organizations"` | `isOrganization(entity)` | `entity.searchCostum({ searchType: ["organizations"], filters: { ["links.members." + entity.id]: { $exists: true } }, count: true, countType: ["organizations"], notSourceKey: true, ... })` |

Le cas `"organizations"` remonte les **organisations partenaires** : les entités `Organization` dont le champ `links.members` contient l'id de l'organisation courante (c'est-à-dire les organisations dont la courante est membre). Il n'existe pas de méthode dédiée dans le SDK, d'où le recours à `searchCostum` avec un filtre MongoDB.

> `UseRelatedEntitiesResult.entities` est typé `(Organization | Project | Event | Poi)[]` — l'union inclut donc `Organization` depuis l'ajout de ce cas.

**Note schéma** : `ProfileRelatedSectionSchema.relationType` dans `schema.ts` énumère `["organizations", "projects", "events", "poi"]` — `"organizations"` est validé par le schéma Zod, géré par `mapRelationType`/`getEmptyTitle` dans `ProfileRelated.tsx`, et utilisé en config (`config.prod.tiers-lieux.json`).

---

## Formulaires costum

> **Refonte config-driven (branche `feat/costum-scope`).** Les formulaires costum historiques — création de
> **tiers-lieu** et de **POI équipement sportif** — ne reposent plus sur des composants ni des schémas Zod
> dédiés (`AddTiersLieuxModal`/`TiersLieuxForm`/`EditTiersLieuxModal`, `tiersLieuxSchema`, `tiersLieuxMapping`,
> les hooks `useAddTiersLieu`/`useEditTiersLieu`) : tout cela a été **supprimé** de ce module. Chaque costum est
> désormais décrit par **un seul document de données** (`CostumFormSchema`) que `compileCostumSchema` transforme
> en descripteur + spec de modale, rendus par la modale générique unique **`EntityFormModal`**. Le mécanisme
> complet (WIDGET_DEFAULTS, codecs, `enumFrom`, traductions `{fr,en}` inline, table runtime, déclaration en
> config globale `config.costumForms`) est documenté dans **[Module formEngine](28-module-formengine.md)** —
> cette section ne couvre que ce qui est spécifique au module profil.

### Où vit un costum

```
config.costumForms.<id>                     # LE document CostumFormSchema (champs + widgets + sections + chrome
                                            #   + i18n inline) — LA source, en JSON, par déploiement
src/modules/profil/forms/costum/<id>/fns.ts # OPTIONNEL : code irréductible registré PAR CLÉ (scope, defaults
                                            #   structurés, slots, options dynamiques, transforms)
```

Ni `schema.ts` ni `descriptor.ts` ni `spec.ts` : ils ont été **supprimés** parce qu'ils dupliquaient la config.
Le document n'est compilé qu'au boot par `registerCostumForms.ts` (→ `registerCostumForm`), et en test par la
fixture `forms/costum/__fixtures__/configCostum.ts`, qui le relit depuis le vrai `config.prod.*.json`.

Le parc porte **23 déclarations `costumForms` (21 ids uniques) sur 9 `config.prod.*.json`** (`tiers-lieux` et
`equipements-sportifs` sont déclarés par deux sites chacun). Trois seulement ont un dossier TS —
`equipements-sportifs`, `tiers-lieux`, `structure`, un `fns.ts` chacun, tous importés par
`forms/registerSpecFns.ts` ; les 18 autres sont **0 code**. (La table `CONFIG_FILE` de
`__fixtures__/configCostum.ts` n'en résout que 5 par id : c'est le jeu des tests, pas l'inventaire du parc.)
Ajouter un costum = poser le document dans `config.costumForms` — cf.
[formEngine § recette d'ajout](28-module-formengine.md).

### Garde d'authentification des modales d'ajout

Toutes les clés du registre `DynamicModal` sont des modales d'**ajout** (`add-*`), et
`runEntityMutation` crée sur `me` — sans session elle lève `No entity provided`.
`DynamicModal` intercepte donc **avant** de charger le formulaire : un visiteur non
connecté reçoit une invite (`LoginPrompt` dans un `Dialog`) au lieu du formulaire, et
non plus un toast d'erreur technique après avoir tout rempli. Une fois connecté,
`isConnected` bascule et le formulaire prend la place de l'invite **à la même
ouverture** — d'où l'absence de `onSuccess` à passer, il n'y a rien à rejouer.

Le garde est testé sur `open` : au repos et en SSR il ne s'évalue pas, donc ni chunk
chargé pour rien, ni divergence d'hydratation (cf. gotcha #10).

Les textes sont surchargeables **par formulaire**, sous `chrome.authPrompt` — ils
appartiennent au formulaire, pas au bouton qui l'ouvre (la même modale s'ouvre depuis
un bouton flottant, un bouton « créer » de recherche ou un profil) :

```jsonc
"chrome": {
  "title": { "add": { "fr": "…" }, "edit": { "fr": "…" } },
  "authPrompt": {                     // les deux clés optionnelles
    "title":       { "fr": "Un compte est nécessaire" },
    "description": { "fr": "La fiche reste rattachée à votre compte : vous pourrez la compléter plus tard." }
  }
}
```

Chaque clé accepte une clé i18n **ou** un `LocalizedString` inline ; absente, elle
retombe sur `AuthRequired.title` / `AuthRequired.description` du namespace
`modules/profil`. Les textes sont lus depuis `config.costumForms` via `useSite()`, et
**jamais** depuis le module du formulaire — le garde existe précisément pour ne pas le
charger.

Le garde `condition: {auth: "required"}` d'un `floatingActionButton` reste utile pour
ne pas MONTRER l'action à un visiteur, mais il n'est plus le seul rempart : l'oublier
ne produit plus de cul-de-sac.

### Logique métier irréductible (registrée par clé)

Le document ne porte que des **clés string** ; le code correspondant est enregistré dans `fns.ts` (pattern
`registerScopeFn`/`registerDefaultsFn`/`registerOptions`/`registerTransform`/slots) :

- **tiers-lieu** — clés réellement registrées : `tl:video0`/`tl:videoWrite` (transforms), `tl:years`
  (`enumFrom` : les années d'ouverture sont calculées au runtime, courante+5 → 1900, et non figées dans le
  JSON), `tl:emptyDefaults`, `tl:scope`. **`tl:payload` a été SUPPRIMÉ** (chantier stamps) : le payload passe
  par le pipeline générique et le merge des `tags` costum est devenu déclaratif dans la config
  (`mutation.stamps`, `append` `$costum.mainTag` `on:"both"` + `$costum.compagnon` en add seul — cf.
  [formEngine § `mutation.stamps`](28-module-formengine.md)). `getDefaultTiersLieuxValues` reste registré ;
  `buildTiersLieuxPayload` reste exporté mais **n'est plus registré** — il ne sert que d'ORACLE aux tests de
  parité. Codec du widget `openingHours` (`openingHours:read/write`, jours `Mo…Su` schema.org).
- **équipement sportif** — `poi:scope` (création scopée `me.costum(slug)`), `poi:emptyDefaults` (défauts
  structurés), slots `slot:parentInfo`/`slot:poiDoublons`, `image:profilUrl`, nettoyage des URLs vides.
- **structure** (MSS Le Tampon) — `structure:tagsFromThematic` seul : le champ serveur `tags` porte des libellés
  COURTS quand `thematic` porte les libellés LONGS saisis. Un transform de CHAMP ne reçoit pas de `params`
  (seuls les `serializeGroups` en ont) → la table de correspondance ne peut pas vivre dans le JSON. Le write
  MERGE (courants ∖ domaine) ∪ projection(thematic) : les tags ÉTRANGERS au domaine (ex. le marqueur « mss »)
  sont préservés — la version précédente, qui remplaçait `tags`, les effaçait à chaque ouvrir-sauver.

**Codec de groupe `telephone` (`sharedCodecs.ts`).** Le form saisit UNE chaîne, le serveur stocke
`{mobile:[…], fixe:[…]}`. Le codec est un `serializeGroup` (patron `address`) avec deux **membres cachés
porteurs** : `_telSlot` (la clé d'origine — la réécriture retourne dans le MÊME emplacement) et `_telRest`
(les autres clés, en JSON) ; les numéros multiples sont joints par `", "` en lecture et re-splittés en écriture.
C'est ce qui rend l'aller-retour LOSSLESS quand le write ne reçoit pas le `serverData` : la version champ-plat
précédente (`write: {mobile:[v]}`) migrait un `fixe` vers `mobile` et tronquait les numéros multiples au premier.

**Invalidations partagées (`sharedFns.ts`).** Trois clés d'invalidation registrées, toutes paramétrées par
`userList`/`searchKeys` : `invalidate:standard` (userList parent/me en création + about-par-slug en édition +
préfixes de recherche `SEARCH_QUERY_KEYS.RESULTS`), `invalidate:blog` (= standard + la clé détail article par id
`BLOG_QUERY_KEYS.ARTICLE_BY_ID`), et **`invalidate:event`** = `standardInvalidate` + `AGENDA_QUERY_KEYS.CALENDAR_PREFIX()`
+ `AGENDA_QUERY_KEYS.LIST_PREFIX()`. L'espace de clés agenda `["agenda", …]` est **disjoint** de
`SEARCH_QUERY_KEYS.RESULTS` (ce qu'invalide `searchKeys`) : sans ces deux préfixes, un event créé/validé ne
rafraîchirait pas la page `/agenda`. `invalidate:event` crée donc un import cross-module profil→agenda.

**Soumission d'événement costum (`config.prod.parent62.json`).** `invalidate:event` sert de `fn` d'invalidation
au form costum de soumission d'événement, dont les groupes de sérialisation utilisent les codecs WRITE de
`sharedCodecs.ts` : `startDate`/`endDate` en `write:eventDate:write` (ISO offset local sans millis, accepté par
le legacy), `openingHours` en `write:omitEmpty` (omis si vide), `timeZone` en `write:eventTimeZone:write` (fuseau
navigateur si non fourni). Le form embarque un champ DocumentUpload **audio** avec `widgetProps.allowRecording:false`
(upload seul, pas d'enregistrement in-navigateur).

### Mutation : `useEntityMutation` générique

Les anciens hooks par entité (`useAddTiersLieu`, `useEditTiersLieu`, `useAddPoi`, `useUpdatePoi`) sont remplacés
par le couple **`runEntityMutation` (cœur pur, testable) + `useEntityMutation` (hook React)**
(`src/modules/profil/hooks/useEntityMutation.tsx`) : il construit le payload via le pipeline READ/WRITE, exécute
le `payloadFn` registré s'il y en a un (plus aucun costum n'en registre — le pipeline générique suffit), crée
(`scope.X(payload).save()`) ou édite (`submitEntityEdit`), invalide React Query puis navigue. La byte-parité des
defaults/payloads est figée par `tiers-lieux.configDriven.test`, `costum/*/fns.test.ts`, `costum/*/spec.test.ts`
et `useEntityMutation.test.ts`.

**`ambientCostum: false` — créer hors du costum du site.** Par défaut, une création hérite du costum du site :
l'entité reçoit son `source.key` et entre dans les annuaires délimités par `sourceKey`. La cagnotte l'écarte pour
l'organisation créée par un contributeur (`cagnotte/lib/contributorOrganizationConfig.ts`).

**Organisation : homonymes vérifiés.** Toute création d'organisation, par le formulaire standard ou celui d'un
site, cherche avant d'écrire une fiche du même nom : confirmation, ou blocage du doublon exact
([doc/28](28-module-formengine.md) § « Détection de doublons à la création »).

**`schemaCostumSlug` — le pendant à l'ÉDITION du `costumSlug` de création.** En mode edit, `resolveModalSpec`
pose `schemaCostumSlug = descriptor.costumSlug` (pris sur le DESCRIPTEUR, pas sur `spec.scope`, qui décrit la
cible de CRÉATION), et `runEntityMutation` appelle `pinSchemaCostumScope(target, schemaCostumSlug)` —
`entity.setCostumScope(slug, { pinSchema: true })` — **avant** d'écrire le draft. Sans `pinSchema`, c'est la
PROVENANCE de l'entité (`source.key`) qui gouverne le schéma d'écriture : éditer une fiche dont la provenance
diffère du site fait rejeter ses champs costum (`[DraftProxy] Le champ "x" n'est pas autorisé`) alors que la
création, elle, passait par `me.costum(slug)`. ⚠ Un `costumForm` sans `costumSlug` casse donc l'édition — en
silence côté config. Gardes : `useEntityMutation.test.ts` (§ « EDIT costum : épingle du schéma ») et le préflight
`tests/preflight/costum-form-slug.test.ts`.

**Costum LIVE (`VITE_COSTUM_FORCE_LIVE=true`, posé par site dans `sites.json` → `env`)** : la lib ignore ses schémas
bundlés et ne résout un costum que depuis son cache live. Or `get()` ne précharge que le costum de la
PROVENANCE de la fiche (`source.key`). Quand la fiche vient d'ailleurs — cas d'un annuaire : un lieu de
tiers-lieux.org a `source.key: "laRosee"`, `"franceTierslieux"`… —, le costum du FORMULAIRE n'est jamais
chargé, `setCostumScope` épingle un contexte NU (aucun champ) et l'enregistrement rejette
`holderOrganization` (59 lieux sur 59 mesurés). Dans ce mode, `pinSchemaCostumScope` appelle d'abord
`entity.loadCostumScope(slug)` (charge le costum du FORMULAIRE en live, dédupliqué par la lib dans le TTL
du cache, 5 min), PUIS `setCostumScope(slug, { pinSchema: true })` dans tous les cas : lui seul passe
`serverData.type` et garde la variante du sous-type de l'entité (`loadCostumScope` résout par slug et
collection). Un échec du chargement est non bloquant : l'épingle est posée quand même, et si le cache est
resté froid, l'enregistrement échoue sur l'erreur de champ. Même cause sur le formulaire citoyen SSBE
(`typepro` refusé). Une fiche dont la provenance EST le costum du formulaire (parent62) ne dépendait pas de
ce chargement. Hors mode live : inchangé (registre bundlé, aucun appel réseau).

---

### Édition inline d'une propriété `serverData` (pattern `updateField` + `refresh`)

Pour éditer une **propriété simple** de l'entité (hors formulaire de création/édition complet), le pattern est :

1. **Lecture** réactive : `useReactiveProperty(entity.serverData, "<champ>")` (Proxy réactif du SDK).
2. **Écriture** : `entity.updateField("<champ>", value)` (équivalent React du `path2Value` legacy ; `$set` du champ).
3. **Refresh** : dans `onSuccessCallback`, `await entity.refresh()` — re-fetch qui met à jour le `serverData` réactif → re-render (cf. `useProfileMutations.useUploadProfileBanner`). ⚠️ **Ne pas** faire `entity.serverData.x = …` : ESLint `react-hooks/immutability` interdit de muter une prop.
4. **Gate** : `useProfilPermissions(entity).canEditProfile` (édition réservée aux admins du lieu).
5. **Mutation** : `useMutationWithToast({ mutationFn, successKey, errorKey, namespace: "modules/profil", onSuccessCallback })`.
6. Modale **montée conditionnellement** (`{isOpen && <Dialog open …/>}`) → état frais à chaque ouverture.

**Instance concrète — éditeur des outils du lieu (`ourTools`).** Section « Nos outils » de `ProfileTiersLieuxInfo` : bouton « Modifier » (gaté `canEditProfile`) → `OurToolsEditDialog`. La donnée `entity.serverData.ourTools` = `{ [catégorie]: [{name, url?}] }` (catégorie ∈ `TOOLS_MAP`, 11 clés alignées sur le legacy `co2/views/pod/yourTools.php`). Helpers purs `parseRows`/`rowsToOurTools` dans `sections/custom/toolsMap.ts` (testés).

**⚠️ Gotchas `updateField`** (à connaître pour tout champ objet/array) :
- **Objet vide `{}` → 500.** En `application/x-www-form-urlencoded`, un objet vide n'émet **aucun** paramètre `value` → `$_POST["value"]` undefined côté backend. La lib gère l'array vide (`[]` → `""`) mais **pas** l'objet vide. → envoyer **`null`** ($unset) quand la valeur est vide : `updateField("champ", Object.keys(v).length ? v : null)`.
- **`$set` remplace tout le champ.** Un éditeur qui reconstruit l'objet à partir de ses seules clés connues **efface** les clés inconnues présentes en base (le legacy, lui, les préserve). → les recopier depuis la valeur brute avant le merge.

---

### Condition d'auth sur les tabs

Depuis la branche `review`, les tabs de profil supportent une `condition.auth` en config JSON :

```json
{
  "id": "mes-actions",
  "label": { "fr": "Mes actions" },
  "condition": {
    "auth": "required"
  }
}
```

Valeurs : `"required"` (connecté seulement), `"anonymous"` (déconnecté seulement), `"any"` (tous). Évalué par `isTabVisible` (`lib/tabVisibility.ts`), après hydratation seulement.

### Onglets cagnotte d'un projet sans réponse

Sur le profil d'un projet sans réponse AAP liée (`serverData.answer` vide), les onglets qui contiennent
une section cagnotte (`finance`, `actions`, `*-summary`, y compris dans un `cagnotte-layout` ou un
`profile-tab-layout`) sont retirés d'office : leurs paliers et financements vivent dans la réponse.
Aucune clé de config. La règle ne lit que l'entité : elle vaut dès le SSR (`isTabAvailable`,
`lib/tabVisibility.ts`), et l'URL d'un tel onglet renvoie au profil.

---

## Système d'actions (entity-actions)

Le système d'actions est **config-driven** : un tableau de configuration déclaratif définit toutes les actions disponibles, que les hooks du module assemblent et filtrent selon les permissions.

> **À ne pas confondre.** Cette section couvre les **mutations relationnelles** appliquées à une entité
> existante (follow, join, leave, friend…) via la factory `createEntityMutation` (`actions/mutations/`). La
> **création / édition** d'entités (citoyen, orga, projet, event, POI, costums) passe par un système distinct,
> `useEntityMutation` (`hooks/useEntityMutation.tsx`) piloté par les descripteurs/specs — cf.
> [Formulaires costum](#formulaires-costum) et
> [Module formEngine](28-module-formengine.md).

### Architecture

```
actions/
├── config/
│   ├── entity-actions.ts   # ENTITY_ACTION_CONFIG — configuration déclarative des actions
│   ├── member-actions.ts   # Configuration des actions membres (promote, remove, etc.)
│   └── icons.ts            # ActionIconKey → mapping icône Lucide
├── hooks/
│   ├── useEntityActions.tsx         # Routeur principal : délègue selon type d'entité
│   ├── useUserEntityActions.tsx     # Actions User (ami, follow, message)
│   ├── useOrgEntityActions.tsx      # Actions Organisation (follow, join, leave)
│   ├── useProjectEntityActions.tsx  # Actions Projet (follow, join, leave)
│   ├── useEventEntityActions.tsx    # Actions Événement (follow, register)
│   └── useAdminActions.tsx          # Actions admin (promote, demote, remove)
├── mutations/
│   ├── core.ts           # Factories createEntityMutation + createUserMutation
│   ├── friend.ts         # useFollowEntity, useUnfollowEntity, useFriendRequest, etc.
│   ├── member.ts         # useLeaveMember, useJoinRequest, useAcceptMember, etc.
│   └── relationship.ts   # Mutations de relations sociales
└── builders/
    ├── buildEntityAction.tsx  # Construit un objet EntityAction depuis la config
    └── buildUserAction.tsx    # Construit une action de type user
```

### `ENTITY_ACTION_CONFIG`

Registre déclaratif de toutes les actions supportées :

| Action | Type | Icon | Confirmation |
|---|---|---|---|
| `follow` | follow | userPlus | Non |
| `unfollow` | unfollow | userCheck | Oui |
| `sendFriendRequest` | friend | userPlus | Non |
| `removeFriend` | unfriend | userX | Non |
| `acceptFriendRequest` | accept | check | Non |
| `declineFriendRequest` | decline | x | Non |
| `join` | join | userPlus | Non |
| `leave` | leave | userMinus | Oui (destructive) |
| `cancelJoinRequest` | cancelJoin | x | Oui |
| `adminActions` | admin | shield | Non |

### Factory `createEntityMutation`

```ts
// actions/mutations/core.ts
interface EntityMutationConfig<TParams = void> {
  entityTypes?: EntityType[];
  action: (entity: EntityTypes, params: TParams) => Promise<void>;
  i18n: { successKey: string; errorKey: string };
  invalidate: (entity: EntityTypes, me: User | null) => QueryKey[]; // évaluée APRÈS l'action
  remove?: (entity: EntityTypes) => QueryKey[]; // évaluée AVANT l'action, appliquée au succès
  getSuccessParams?: (entity, params) => Record<string, string>;
  getErrorParams?: (error, entity, params) => Record<string, string>;
}

function createEntityMutation<TParams>(config) → (entity: EntityTypes | null) => UseMutationResult
```

**Ce que la factory encapsule :**
- `useMutationWithToast` (namespace `modules/profil`)
- Validation entity non-null + validation entityType si `config.entityTypes` défini
- Invalidation React Query via `config.invalidate(entity, me)` au succès
- Retrait du cache via `config.remove(entity)` : pour une entité qui n'existe plus, invalider relancerait
  un fetch vers un 404 sur la page encore montée. ⚠️ Le SDK VIDE l'instance après `delete()` (`slug` →
  `null`) : `invalidate`, évaluée après l'action, n'y lit plus rien — d'où `remove`, évaluée AVANT.
  Premier usage : `useDeleteEvent` (`deletion.ts`) retire la fiche `ELEMENT_ABOUT_PREFIX(slug)`.

**Factory `createUserMutation`** — similaire mais reçoit un `User` en paramètre (ex: actions admin sur un membre spécifique).

### `useEntityActions(entity)`

Hook routeur principal. Détecte le type d'entité et délègue :

```ts
function useEntityActions(entity: EntityTypes | null): EntityActionsResult | null

interface EntityActionsResult {
  actions: EntityAction[];
  layout: "separate-buttons" | "status-dropdown";
}
```

Les hooks par type (`useOrgEntityActions`, `useUserEntityActions`, etc.) filtrent les actions selon les permissions de l'utilisateur courant et construisent les objets `EntityAction` via `buildEntityAction`.

---

## EditModalRegistry

`src/modules/profil/components/profile-edit/EditModalRegistry.tsx` choisit, par **nom logique**, la modale
d'édition à monter pour une entité — en lazy.

**Registry statique** — une seule entrée en dur, la modale générique d'édition de profil :

```ts
const editModalRegistry: Record<string, () => Promise<{ default: ComponentType<EditModalProps> }>> = {
  "edit-profile": () => import("../../forms/EditProfileGenericModal").then(/* wrap */),
  // edit-tiers-lieux / edit-equipements-sportifs : PLUS listés ici — résolus dynamiquement (costumEditThunk).
};
```

**Résolution dynamique des costums (`costumEditThunk`)** — les modales costum ne sont **plus hardcodées**. Un nom
`edit-<id>` (ex. `edit-tiers-lieux`, `edit-equipements-sportifs`) est résolu au vol : le thunk extrait `<id>`,
importe `EntityFormModal` + le loader `registerCostumForms`, récupère la spec via `getCostumModalSpec(id)`
(**table runtime `costumFormRegistry`**, alimentée UNIQUEMENT par les documents de `config.costumForms` lus au
boot), puis rend `<EntityFormModal spec=… mode="edit" entity=… />`. Même schéma côté création
dans `components/add/ModalRegistry.tsx` (`costumModalThunk`, noms `add-<id>`). `ensureLazyEditModal` essaie
d'abord le registry statique, puis `costumEditThunk` en repli. Mécanique détaillée :
[Module formEngine § le loader](28-module-formengine.md).

**`resolveEditModalName(entity, config)`** — détermine le nom à monter, **config-driven** :
1. `kind = entity.getEntityType()` (déjà au pluriel : `organizations`, `projects`, …) ;
2. table `profiles[kind].editModals[]` : la PREMIÈRE route dont la condition matche gagne ;
3. repli `profiles[kind].editModal` + sa condition (format historique, une seule route) ;
4. rien ne matche → `"edit-profile"` (générique).

Conditions d'une route, toutes optionnelles et **cumulatives** :
- `editModalMatch` — objet `{clé: valeur}`, AND implicite ; `.includes(valeur)` si la valeur courante est un
  array, sinon `===` ;
- `when` — prédicat complet (`and`/`or`/`not`, ops `eq`/`ne`/`contains`/`in`…), même grammaire que
  `list.itemRules`.

Les deux sont évalués sur la vue `entityMatchData(entity)` (`src/lib/entityMatch.ts`), **pas** sur
`serverData` brut : les chemins pointés (`reference.costum`) y sont résolus et les champs synthétiques
`sourceKey`/`sourceKeys` disponibles (ces derniers normalisent la forme « objet à trous » que `source.keys`
prend après un `unset` PHP). Un prédicat malformé fait échouer la route — au pire l'utilisateur obtient le
formulaire générique, jamais un formulaire costum sur une entité qui n'en relève pas.

```jsonc
{ "profiles": { "organizations": {
  "editModal": "edit-tiers-lieux",
  "editModalMatch": { "tags": "TiersLieux" }   // orga taggée TiersLieux → modale costum ; sinon édition générique
} } }
```

⚠ **Une route SANS condition est un catch-all** : elle s'applique à TOUTES les entités du type — y compris
celles étrangères au costum — et court-circuite les routes suivantes. Un formulaire costum doit donc être
borné à son périmètre, et aucun champ *plat* ne le porte : la provenance vit dans `source.key`/`source.keys`,
le rattachement secondaire dans `reference.costum` (posé par l'`afterSave` legacy quand la provenance diffère
du costum). D'où le patron :

```jsonc
{ "profiles": { "organizations": { "editModals": [{
  "editModal": "edit-mon-costum",
  "when": { "or": [
    { "field": "sourceKeys",       "op": "contains", "value": "monCostum" },
    { "field": "reference.costum", "op": "contains", "value": "monCostum" }
  ]}
}] } } }
```

Le schéma des routes est un `strictObject` : une faute de frappe (`wen`) fait échouer la validation au lieu
d'être silencieusement supprimée — sans quoi la route redeviendrait un catch-all sans le moindre signal.
Deux pièges à connaître. Un prédicat portant sur un champ **non projeté** ne matchera jamais, en silence :
`element/about` (fiche profil) renvoie bien `source`, `reference`, `links` et `costum`, mais une entité issue
d'une RECHERCHE est limitée à `baseParams.defaultFields` quand cette liste est renseignée. Et `reference.costum`
est lu **brut** (contrairement à `sourceKeys`) : sa forme « objet à trous », rare mais réelle (16 organisations
en base), échapperait à `contains`.

**`DynamicEditModal`** — wrapper monté par les headers de profil / `ProfileActions` : appelle
`resolveEditModalName`, `ensureLazyEditModal`, puis rend la modale en `Suspense`. Cache `lazyComponents` pour
éviter les imports dupliqués.

---

## Gestion des membres

### `InviteMemberDialog`

Modale d'invitation par email ou recherche. Supporte :
- Recherche d'utilisateurs existants (autocomplete)
- Invitation par email si non trouvé
- Rôle assignable (member, admin, etc.)

### `MemberManagementDialog`

Modale de gestion d'un membre spécifique. Actions disponibles selon permissions :
- Promouvoir en admin (`useAdminActions`)
- Rétrograder
- Retirer de l'organisation

### `MemberListRenderer`

Liste les membres avec `UserListItem`. Supporte pagination et rôles.

### `PendingInvitationModal` — invitation en attente (popup globale)

Complète `InviteMemberDialog` côté invité : modale globale montée une fois dans `RootLayout.tsx`
(`SiteShell`), à côté de `DiscourseGlobalModal` (même principe, cf. [Module interop](20-module-interop.md)).
Si l'utilisateur connecté est invité à rejoindre — ou administrer — l'entité du site courant (organisation
ou projet costum), elle le lui propose sans qu'il ait à aller chercher le bouton de statut sur la page
profil de l'entité (`EntityStatusButton`).

- `usePendingSiteInvitation()` (`hooks/`) : dérive `isInviting`/`isInvitingAdmin` via `useProfilPermissions`
  sur l'entité `useCocolight().entity` (le « carrier » du site) — aucun appel réseau, les flags sont déjà
  dans `me.serverData.links` une fois `me`/`entity` chargés.
- Réutilise les mutations existantes `useAcceptInvitation`/`useRejectInvitation`
  (`actions/mutations/relationship.ts`) — aucune nouvelle mutation créée.
- Réponse obligatoire : pas de croix de fermeture, Échap et clic extérieur neutralisés
  (`showCloseButton={false}` + `onEscapeKeyDown`/`onInteractOutside`) — seuls Accepter/Refuser referment
  la modale (`onSuccess` de la mutation).
- Après la réponse, on quitte la page courante, quelle qu'elle soit : **acceptée → fiche rejointe**
  (`/profil/<slug>`, comme « Continuer » sur `AcceptInvitationPage`), **refusée → accueil** (`/`, aussi
  en repli si l'entité n'a pas de slug).
  La modale s'ouvre aussi par-dessus la page du lien Accepter/Refuser du mail (`AcceptInvitationPage`),
  dont elle masque le bouton : une fois l'invitation tranchée, cette page n'a plus d'objet.
- `useHydrated()` : `me` est toujours `null` au SSR, donc `open` reste `false` au 1er render client pour
  rester identique au HTML serveur — sinon Radix marque `aria-hidden` sur les autres éléments de la page dès
  le montage d'un Dialog ouvert, ce qui produit un mismatch d'hydratation sur des nœuds sans rapport.
- La mémoire de fermeture (`dismissedEntityId`) se réinitialise à chaque connexion : `me` change de
  **référence** à chaque `userLoggedIn`/`sessionReset` dans `CocolightProvider`, même pour le même compte,
  donc une invitation fermée lors d'une session précédente dans le même onglet ne reste pas bloquée après
  une reconnexion sans reload.

---

## `TabDetailRenderer`

`src/modules/profil/components/TabDetailRenderer.tsx` gère le rendu des pages de détail dans les tabs (ex: `NewsDetailPage` dans le tab "news").

Il lit le paramètre `component` de la sous-route active et rend dynamiquement le composant correspondant. Supporte actuellement `"NewsDetailPage"`.

---

## `ProfileErrorBoundary`

`src/modules/profil/components/ProfileErrorBoundary.tsx` est défini comme `errorElement` sur la route principale `profil/:slug`. Affiche un message d'erreur adapté (profil non trouvé, accès refusé, erreur réseau) sans casser le layout global.

---

---

## Champs de formulaire partagés (`profile-edit/fields/`)

Ce dossier ne contient plus que les champs **spécifiques au domaine profil**, désormais consommés par les
**widgets du moteur générique** (`forms/registerWidgets.tsx`, cf. [Module formEngine](28-module-formengine.md)) et
non plus par des formulaires écrits à la main. `fields/index.ts` exporte : `ImageUploadField`, `FormFieldTags`,
`IconFormField`, `ParentInfoReadonly`, `SelectParent` (+ `TranslatedFormMessage` en standalone).

> Les **primitives génériques** (`FormFieldText`/`Number`/`Switch`/`SelectObject`/`Date`/`CheckboxGroup` de
> `genericFields.tsx`, et `FormFieldUrlList`) ont été **déplacées** vers `src/modules/formEngine/widgets/fields/` :
> elles font maintenant partie de la couche widgets du moteur. Voir [Module formEngine](28-module-formengine.md).

### `ImageUploadField` (`fields/ImageUploadField.tsx`)

Champ contrôlé d'upload d'image avec recadrage intégré (réutilise `ImageCropDialog` du module news). Monté par le
**widget `image`** de `registerWidgets.tsx`.

**Props :**

| Prop | Type | Description |
|------|------|-------------|
| `value` | `File \| null` | Fichier choisi (déjà recadré). Contrôlé. |
| `onChange` | `(file: File \| null) => void` | Callback à chaque changement de fichier. |
| `existingUrl?` | `string` | URL de l'image actuelle (édition), affichée en aperçu tant qu'aucune nouvelle n'est choisie — résolue par la clé `image:profilUrl`. |
| `aspect?` | `number` | Ratio de recadrage imposé (défaut `1` = carré). |
| `shape?` | `"square" \| "circle"` | Forme de l'aperçu. Défaut `"square"`. |
| `label?` / `hint?` | `string` | Label / texte d'aide. |

**Comportement :** sélection par clic ou drag-and-drop (valide `file.type.startsWith("image/")`) → `ImageCropDialog`
au ratio `aspect` → renvoie un `File` recadré (`objectURL` révoqué à chaque changement). Le fichier transite par le
champ `_imageFile`, posé dans le draft SDK sous `profil_avatar` avant `save()` (un seul aller-retour).

### `FormFieldTags` — prop `searchable` (`fields/FormFieldTags.tsx`)

Monté par le **widget `tags`**. Prop `searchable?: boolean` (défaut `true`) : à `false`, le `TagInput` interne
passe en saisie libre (valeurs hors tags existants acceptées, sans autocomplète) — p. ex. pour les types de
partenariat de l'équipement sportif.

### `DocumentUploadField` — prop `allowRecording` (`fields/DocumentUploadField.tsx`)

Champ de collecte de **fichiers non-image** (pendant FICHIER de `GalleryUploadField`), monté par le **widget
`file`** de `registerWidgets.tsx`. Rendu en lignes (icône-ext + nom + taille) ; les fichiers sont uploadés
APRÈS le `save()` par l'orchestration (`processGalleryFields` → `entity.uploadDocument(file, {contentKey,
docType:"file"})`). Options via `widgetProps` : `contentKey` (défaut `"file"`), `maxItems`, `accept`, et
`allowRecording`.

**Prop `allowRecording?: boolean` (défaut `true`).** Pour un champ **audio** (`accept` contient `'audio'`), le
composant propose l'enregistrement in-navigateur (`AudioRecorder`) EN PLUS de l'upload :
`isAudioField = accept.includes('audio') && allowRecording !== false`. Poser `allowRecording:false` désactive
l'enregistrement → **upload de fichier seul**. Câblé depuis le widget par
`allowRecording={p.field.widgetProps?.allowRecording}`.

> Le défaut `true` est un défaut de code (le Zod de config n'est jamais parsé au runtime) : pour le désactiver
> il faut écrire explicitement `widgetProps.allowRecording: false` dans le JSON (cf.
> `config.prod.parent62.json`, champ audio « paroles de parents »).

### Autres champs domaine

`IconFormField` (sélecteur d'icône), `ParentInfoReadonly` (slot parent en lecture seule), `SelectParent`
(sélection de l'entité parente) et `TranslatedFormMessage` (message de validation traduit) sont également
réutilisés par les widgets / slots costum.

---

## Formulaire POI équipement sportif

> **Costum config-driven.** L'ancien couple `AddPoiEquipementModal` + `PoiEquipementForm` (wizard
> react-hook-form) et le module `components/add/poiEquipement.ts` (constantes, helpers de coercion,
> `createEmptyDefaults`, `addPoiSchema`, hooks `useAddPoi`/`useUpdatePoi`) ont été **supprimés**. L'équipement
> sportif est maintenant un document `CostumFormSchema` posé dans
> `costumForms["equipements-sportifs"]` (`config.prod.equipements-Sportifs.json`) — son seul fichier TS est
> `forms/costum/equipements-sportifs/fns.ts` —, rendu par la
> modale générique `EntityFormModal` — cf. [Formulaires costum](#formulaires-costum)
> et [Module formEngine](28-module-formengine.md). Cette section ne décrit que les parties **spécifiques au
> domaine équipement** qui ont survécu.

### Câblage modale

Le wizard 4 étapes (`general` / `legal` / `structure` / `usage`) et tous ses champs (~50 : `equip_*`, `inst_*`,
`aps_name`, accessibilité PMR / PSHS…) sont déclarés **comme données** dans le document de config
`costumForms["equipements-sportifs"]`. La
modale est résolue par la table runtime via les noms `add-equipements-sportifs` / `edit-equipements-sportifs`
(`costumModalThunk`/`costumEditThunk`, cf. [EditModalRegistry](#editmodalregistry)) — référencés par les configs
(`config.prod.equipements-Sportifs.json`, `config.prod.sport-sante-bien-etre.json`).

### Scope costum (`poi:scope`)

La création est scopée au costum parent. `resolvePoiEquipementScope(entity)` (registré sous la clé `poi:scope`
dans `fns.ts`) déduit le scope depuis `useCocolight().entity` :

```ts
interface PoiEquipementScope {
  parentId: string;        // id de l'entité costum (source : useCocolight().entity.id)
  sourceKey: string;       // slug du costum
  poiType: string;         // type POI SDK
  addressCountry: string;  // code pays (ex. "RE")
}
```

Un fallback `DEFAULT_POI_EQUIPEMENT_SCOPE` (SSBE Réunion : `sourceKey: "equipementsSportifs974"`) ne sert qu'en
l'absence d'entité. La création passe ensuite par `useEntityMutation` (`scope.X(payload).save()`), l'image posée
en `profil_avatar` dans le même aller-retour.

### Détection de doublons — `usePoiEquipementMatches` (`hooks/usePoiEquipementMatches.ts`)

Toujours d'actualité — consommé par le slot `PoiEquipementDoublonsSlot` (`forms/PoiEquipementDoublonsSlot.tsx`)
pendant l'étape `general`. Affiche les équipements existants à la même adresse via le hook canonique
`useSearchQuery` :

- debounce 400 ms sur `postalCode` / `equipTypeName` / `streetAddress` ;
- recherche déclenchée seulement si `postalCode` **et** `equipTypeName` sont remplis (sinon `searchType: null` →
  court-circuit réseau) ;
- `buildPoiMatchFilters(scope, params)` filtre sur `address.postalCode`, `equip_type_name`,
  `address.streetAddress` (si renseignée) et le scope costum (`source.key` / `source.keys` / `parent.{parentId}`) ;
- `POI_DETAIL_FIELDS` : ~50 champs projetés (dont `profilImageUrl`/`profilMediumImageUrl`/`profilThumbImageUrl`)
  pour que `PoiDetailSSBE`/`CardPoiSSBE` s'affichent sans re-fetch ;
- préfixe de clé React Query `"poi-equipement-matches"`, invalidé par `useEntityMutation` après save.

### `EditLocationTab` — coordonnées géo automatiques

`src/modules/profil/components/profile-edit/EditLocationTab.tsx` est désormais le **widget `location`** du moteur
générique (monté par `forms/registerWidgets.tsx`, donc partagé par tiers-lieu, POI et profil). Il injecte
`geo`/`geoPosition` **en même temps que l'adresse** (champs `writeOnly`, cf. `forms/geoTransforms.ts`) à trois
moments :

1. **Sélection de la ville** (code postal unique auto-sélectionné) : pose `geo`/`geoPosition` depuis
   `pc.geo`/`pc.geoPosition` (coordonnées niveau ville).
2. **Sélection du code postal** (liste) : met à jour `geo`/`geoPosition` depuis le code postal choisi.
3. **Sélection de la rue** (API BAN) : affine au numéro — `street.geo = [lon, lat]` →
   `{ "@type": "GeoCoordinates", latitude, longitude }` pour `geo`, `{ type: "Point", coordinates: [lon, lat] }`
   pour `geoPosition`.

---

## Actions et boutons : comportement non connecté

### Ouvrir une action depuis un lien — `?participer`, `?ajouter=<type>`

Un site tiers (l'extension WordPress de tiers-lieux.org, qui affiche les événements d'un lieu) peut
envoyer le visiteur **directement** sur une action de la fiche, sans lui faire chercher dans les menus :

| URL | Effet | Condition |
|---|---|---|
| `/profil/<événement>?participer` | ouvre la confirmation « Participer à cet événement » | l'action `participate` est disponible (connecté, pas encore participant) |
| `/profil/<lieu>?ajouter=event` | ouvre la modale de création d'un événement | `event` figure dans le menu « Créer » (`canAddEvent`, `addConfig`) — `organization`, `project`, `poi` marchent de même |

Règles, posées par `hooks/useUrlIntent.ts` (`useUrlIntent`, `useProfilePageIntent`) :

- **Mêmes gardes qu'un clic.** Le lien ne crée aucun droit : sans action disponible (déconnecté, déjà
  participant, type non autorisé), rien ne s'ouvre et la fiche s'affiche normalement — le paramètre
  reste alors dans l'URL, et l'action s'ouvrira si les droits arrivent (connexion via le header).
- **Une seule ouverture.** Le paramètre est retiré de l'URL (`replace`) à la **fermeture** de ce qui
  a été ouvert, confirmée ou non. Rien ne part sans confirmation : le lien n'inscrit personne tout seul.
- **L'entité de la page, et elle seule.** `useProfilePageIntent` ne rend l'intention que si l'entité
  est celle de `ProfileEntityContext` : l'aperçu d'un autre événement (agenda, recherche, y compris
  dans un onglet de la fiche) ne la voit pas.
- **Par identité, pas par type.** `?participer` vise l'action `participate`, pas le type `join`, que
  portent aussi « devenir membre » d'une organisation ou « devenir administrateur ».
- **Dérivé, pas posé par un effet.** L'état « ouvert » vaut `clicUtilisateur ?? intentionUrl` au rendu ;
  `react-hooks/set-state-in-effect` est en erreur dans ce dépôt.
- **Création depuis le lien : fermer, puis rediriger.** Avec `?ajouter`, `AddEntityDropdown` passe
  `onCreated` à la modale (qui ne redirige alors pas elle-même) : la fermeture retire le paramètre de
  l'URL du lieu, puis on navigue vers la fiche créée — qui n'hérite ainsi d'aucun paramètre du lien.
- **Une instance par page.** Les composants qui lisent l'intention sont partagés ; une config qui
  monterait deux fois le même (en-tête avec actions **et** section `profile-actions`) ouvrirait deux
  dialogues sur la même intention. Aucune config ne le fait aujourd'hui ; ne pas l'introduire.

Câblage : `EntityActionButtons` choisit l'action et la passe à `StatusDropdownLayout` (`urlAction`,
`onUrlActionDone`) ; `AddEntityDropdown` lit `?ajouter` lui-même. Tests : `hooks/useUrlIntent.test.tsx`,
`action-buttons/StatusDropdownLayout.urlAction.test.tsx`, `EntityActionButtons.urlIntent.test.tsx`,
`action-buttons/AddEntityDropdown.urlIntent.test.tsx`.


### `ProfileActions` (`components/actions/ProfileActions.tsx`)

Depuis le commit `c8ad1e6`, la barre d'actions du profil affiche un `<LoginButton size="sm" />` (module auth) pour les visiteurs non connectés qui ne sont pas sur leur propre profil :

```tsx
{!isOwnProfile && !isConnected && <LoginButton size="sm" />}
```

Ce bouton remplace l'absence de bouton d'action visible pour un utilisateur anonyme. Il déclenche l'`AuthModal` du module auth (voir [doc/23-module-auth.md](23-module-auth.md)).

### `ActionButtonGroup` (`components/ActionButtonGroup.tsx`)

Les deux composants internes `DynamicModalButton` et `JoinDropdownButton` utilisaient `toast.error(t("Vous devez être connecté"))` lorsqu'un utilisateur non connecté cliquait sur un bouton d'action. Ce comportement a été remplacé par `openLogin()` du hook `useAuthModal` (module auth) :

```ts
// Avant
toast.error(t("Vous devez être connecté"));

// Maintenant
const { openLogin } = useAuthModal();
openLogin();
```

L'utilisateur voit ainsi le formulaire de connexion au lieu d'un simple toast d'erreur. Le mécanisme `useAuthModal` / `AuthModal` est décrit dans [doc/23-module-auth.md](23-module-auth.md).

---

## Récapitulatif

| Module | Type | Routes | Usage |
|--------|------|--------|-------|
| **profil** | `core` | Oui (`/profil/:slug` + tabs dynamiques) | Affichage profils entités (orga/projet/user/poi/event) |

---

## Voir aussi

- [Module Search](07-module-search.md)
- [Module News](09-module-news.md)
- [Permissions](10-permissions.md)
- [Backend & SSR](14-backend-ssr.md)
- [Module interop](20-module-interop.md) — pattern de modale globale repris par `PendingInvitationModal`
