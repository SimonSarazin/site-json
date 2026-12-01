[← Retour au projet](../README.md)

# Documentation SiteForge

> Générateur de sites web piloté par JSON — React 19 + Vite 5 + React Router v7 + SSR streaming

## Guide de lecture rapide

| Pour... | Lire... |
|---------|---------|
| Démarrer rapidement | [Introduction & Installation](01-introduction-installation.md) |
| Configurer le projet | [Configuration](02-configuration.md) |
| Comprendre l'architecture | [Architecture](03-architecture.md) |
| Définir une structure JSON | [Schéma principal](04-schema-principal.md) |
| Référence des sections | [Schémas sections](05-schemas-sections.md) |
| Ajouter/personnaliser une section | [Sections dynamiques](06-sections-dynamiques.md) |
| Module de recherche | [Module Search](07-module-search.md) |
| Module agenda (events : liste/calendrier/carte) | [Module Agenda](29-module-agenda.md) — voir aussi `src/modules/agenda/README.md` |
| Module profil | [Module Profil](08-module-profil.md) |
| Formulaires & costums config-driven | [Module formEngine](28-module-formengine.md) |
| Module actualités | [Module News](09-module-news.md) |
| Module articles / blog (POI type=article) | [Module Articles/Blog](32-module-articles-blog.md) — voir aussi `src/modules/blog/README.md` |
| Projet Parent62 (CDC, modèle de données, avancement) | [Projet Parent62](../doc-projets/parent62.md) — doc de travail (déplacée dans [`doc-projets/`](../doc-projets/README.md)) |
| Module cagnotte (financement) | [Module Cagnotte](18-module-cagnotte.md) |
| Module ampli (amplification) | [Module Ampli](22-module-ampli.md) |
| Module interop (Discourse/Mediawiki) | [Module Interop](20-module-interop.md) |
| Module CoForm (formulaires dynamiques) | [Module CoForm](21-module-coform.md) — voir aussi `src/modules/coform/README.md` |
| Module AAC (Appel à Communs) | [Module AAC](34-module-aac.md) — annuaire des communs (`aac-directory`/`aac-highlight`, `/aac`), fiche d'un commun (financement si `coremu`, paliers et actions, contributeurs), dépôt et édition CoForm, droits, endpoint `directoryproposal` ; pièges & roadmap (campagnes, panier, doublonnage) |
| Module auth (connexion/inscription/SSO) | [Module Auth](23-module-auth.md) |
| Module notification (cloche + section) | [Module Notification](25-module-notification.md) |
| Composants média (audio/galerie/fichiers) | [Media Components](33-media-components.md) |
| Restreindre l'accès à une page (`page.auth`) | [Gardes de page](34-gardes-de-page.md) |
| Rattacher une fiche à un costum / à un formulaire (référencement, sous-types, routage d'édition) | [Rattachement et référencement](35-rattachement-et-referencement.md) |
| Donner une autre interface à l'annuaire / la fiche AAC (variantes, maquette projets.re) | [RFC Variantes d'interface AAC](36-rfc-variantes-interface-aac.md) — usage : [Module AAC §3.4](34-module-aac.md) |
| Module observatoire (dashboard déclaratif) | [Module Observatoire](27-module-observatoire.md) |
| Module admin (back-office /admin config-driven) | [Module Admin](30-module-admin.md) |
| Module comment (discussions génériques, toutes entités) | [Module Comment](38-module-comment.md) — fil, panneau « Discussions », non-lus, temps réel et parcours clavier |
| Module compact (tableau de bord de pilotage, section `compactDashboard`) | [Module Compact](42-module-compact.md) — prérequis hors dépôt (`/costum/compact/*`, `/co2/action/*` du legacy, SDK ≥ 1.0.210), endpoints, clés de requête, ce qu'ouvre `actionEditor` |
| Module MyTime (temps, actions et scrum de l'utilisateur, app mobile installable) | [Module MyTime](39-module-mytime.md) — sélection organisation/projet/jalon, panneau d'horaire, favoris, test sur téléphone |
| Panneau d'administration (live edit) | [Admin Panel](24-admin-panel.md) |
| Assistant de configuration | [Assistant Config](26-assistant-config.md) |
| Système de visibilité | [Visibility System](19-visibility-system.md) |
| Système de permissions | [Permissions](10-permissions.md) |
| API et authentification | [API & Auth](11-api-authentification.md) |
| Optimisation | [Performance](12-performance.md) |
| Multi-langue | [Internationalisation](13-i18n.md) |
| SSR et serveurs | [Backend & SSR](14-backend-ssr.md) |
| Tests | [Tests](15-tests.md) |
| Déploiement | [Docker](16-deploiement-docker.md) |
| Palette Cmd+K (implémentée) | [Command Palette](17-module-command-palette.md) — module implémenté ; les sections 1-11 du doc restent l'annexe RFC/justification d'architecture |
| 🚧 RFC : assistant config × costums | [Assistant config costum (RFC)](31-rfc-assistant-config-costum.md) — formulaires costum générés, config admin, cycle de vie sans re-publication |
| Module kanban (kanban de l'élément porteur, `/kanban`) | [Module Kanban](40-module-kanban.md) — 🚧 lots 0 à 7 livrés : écran de liste, couche de données sur le SDK 1.0.205, CORS, tableau des actions et ses vues (liste, table, chronologie, vue d'ensemble, jalons), fiche de carte, kanban des rôles, entrée du menu du compte ; reste la recette contre le vrai backend (PHP sur `master` du legacy, à déployer) |
| RFC du module kanban (décisions, lots) | [Module kanban (RFC)](39-rfc-module-kanban.md) — portage depuis co-kanban, décisions et lots |
| Routes SDK du module kanban | [Module kanban : les routes du SDK](41-module-kanban-sdk.md) — les 20 fiches `KANBAN_*_URL` (livrées en 1.0.205), la bascule de site-json et ce qui reste (recette) |

## Documents annexes (non numérotés)

| Pour... | Lire... |
|---------|---------|
| Nommage & inventaire du système de formulaires (avant un refactor) | [Cartographie & formalisme des formulaires](cartographie-forms-formalisme.md) |
| Doublons, mutualisation, code mort | [Cartographie des fonctions](cartographie-fonctions/RAPPORT.md) — artefact **généré** par `npm run map:functions` (+ `cartographie-fonctions/functions.json`) |

