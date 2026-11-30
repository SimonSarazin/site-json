[← Index des projets](README.md) · [← Doc technique](../doc/README.md)

# Projet Équipements sportifs scolaires — La Réunion (`ESS974`)

> **Document de travail du projet de configuration.** Déclinaison scolaire du site
> [Équipements sportifs — Région Réunion](equipements-sportifs.md), livrée en **consultation
> seule** (lot 1). **À tenir à jour à chaque lot livré**, selon le formalisme du skill
> [`doc-projet`](../.claude/skills/doc-projet/SKILL.md).
>
> Voir aussi : [Module Observatoire](../doc/27-module-observatoire.md) ·
> [Module Search](../doc/07-module-search.md) · [Module formEngine](../doc/28-module-formengine.md).
> Mémoire : `[[project-ess974]]` · Plan : `.claude/plans/plan-ess974-equipements-sportifs-scolaires.md`
> · Demande backend : [`demande-backend-ess974.md`](../../demande-backend-ess974.md).

Dernière mise à jour : **2026-11-24** (filtres de l'annuaire : commune, activité, équipement, jour de pratique, créneaux — demande de Tib ; le 24/11, activité sans casse ni accents, décision de Peterson ; non commités, §9) ; 17/11 : tags retirés des cartes de l'annuaire, `card.showTags` — §9 ; relecture avant commit du lot du 12/11 au regard des règles de Thomas, gates rejouées avec un build : liste triée qui se figeait sur un grand écran, échec du chargement complet affiché « aucun résultat », description de l'assistant rétablie, chiffre des KPI cliquables annoncé aux lecteurs d'écran, calculs refaits pour rien supprimés, historique des créneaux sans `lazy()` inopérant ; lot commité, non poussé — §9) ; 12/11 : ajustements Équipements, Observatoire et Annuaire, gestion des créneaux reprise sur Saint-Paul : bande des équipements avec créneaux et tri par taux d'occupation, KPI cliquables, bouton « Fiche » de l'usager depuis l'Observatoire, heures sur les cartes de l'annuaire, non commités — §9) ; 09/11 : note de Thomas sur la MR 120 : plafond du dump relevé à sa demande, mesure d'usage protégée — identifiants des usagers, type des fiches, graphes et export pendant le calcul ou en échec —, règle des types tenue une fois, heures disponibles et taux sur les seuls équipements qui ont un planning — §9 ; 30/10 : seconde note de Thomas sur la MR 114 : avec `adminOnly: false`, le bouton d'ajout de la fiche association s'affiche aussi hors connexion et ouvre la connexion, comme sur la fiche équipement — §9 ; production : mise à jour Data ES appliquée — 703 équipements, 128 structurants —, plannings de Petite-Île importés, questionnaire copié avec son identifiant, réglages du formulaire des créneaux posés ; lots CDC-1 à CDC-5 committés et poussés, à proposer dans une nouvelle MR, la MR 114 étant fusionnée depuis le 29/10 — §9 ; revue avant commit des lots CDC-1 à CDC-5, 11 corrections : KPI des structurants juste en anglais, couleurs du statut dans les deux langues, exports après le calcul, mesure d'usage « — » en cas d'échec, filtre de statut indépendant de l'ordre des filtres, doublons retirés, docs et Méthodologie précisées — §9 ; 28/10 : CDC de la DRAJES : lots CDC-1 à CDC-5 livrés et vérifiés au navigateur après l'import de Petite-Île, committés le 30/10 — §9 ; CDC de la DRAJES v1.0 reporté : chantier et synthèse au §1, lots CDC-1 à CDC-5 en checklist §10, questions au §13, plan en attente du go ; review de la MR 114, lot D : nettoyage — une seule notion de date, heures affichées en « h », sablier et garde d'erreur alignés, mentions « non committé » remplacées par les commits ; 27/10, lot C : l'annuaire des associations ne relit plus toutes les réservations à chaque page servie, et les contrôles de créneaux ne se recalculent plus à chaque rendu ; lot B : la fiche équipement des sites d'équipements devient une option, `equipmentDetails`, et sport-santé retrouve la sienne ; un club créé depuis le formulaire de réservation porterait l'étiquette ; semaine type et `periods` annoncés sur les deux sites en ligne ; lot A : la garde de « Modifier l'horaire » compare aussi la période, les contrôles lisent toutes les réservations d'un équipement, le bouton d'ajout de la fiche association est masqué hors connexion — remplacé le 30/10) ; 26/10 : filtre Commune de l'observatoire corrigé : les 5 communes à deux codes postaux se sélectionnent de nouveau, libellés sans virgule ; fusion de `main` dans `ess974`, conflits réglés des deux côtés, lots 8 à 11 revérifiés sur le code fusionné ; lot 11 — ajout d'associations par les admins depuis l'annuaire, avec la clé ESS974, et modification de celles qu'ils ont ajoutées, relu pour la conformité aux règles de Thomas ; ajustements du lot 8 — contrôle en direct des créneaux occupés, à l'ajout et à la modification d'horaire ; bouton d'ajout par association sur la fiche équipement ; fiche association avec les réservations à gauche ; indicateurs agrandis, survol lisible) ; lots 8 et 9 du 23/10 ; mise à jour des données depuis dataES préparée, appliquée en production le 30/10 (§9).

---

## 1. Contexte du projet

Le site parent `equipementsSportifs974` publie le **Recensement des équipements sportifs (RES)**
de La Réunion (3 061 fiches). Une partie de ce parc — **708 équipements** — relève des
**établissements scolaires** (écoles, collèges, lycées) et a été taguée en base avec la clé
`ESS974`. Le besoin : un site dédié à ce périmètre, avec la même chaîne annuaire /
observatoire / data, mais des contenus adaptés au contexte scolaire.

C'est la **deuxième déclinaison** du site équipements, après
[Saint-Paul Sport](../config.prod.saint-paul-sport.json) (filtrage par commune, 28/06). Elle en
diffère sur un point structurant : ESS974 dispose de sa **propre entité costum**, ce qui rend le
scoping automatique — là où Saint-Paul devait filtrer explicitement (cf. §7).

### Identité

| | |
|---|---|
| Slug | `ESS974` |
| Entité backend | `projects` · `6a69e64c7f77a86acc6c9e38` · « ESS974 Equipepement Sportif Scolaire Réunion » |
| Config | [`../config.prod.equipements-Sportifs-Scolaire.json`](../config.prod.equipements-Sportifs-Scolaire.json) — 270 Ko, 11 pages, 16 sections (30/10) |
| CSS | [`../src/index-equipements-sportifs.css`](../src/index-equipements-sportifs.css) — **partagé** avec le site parent et Saint-Paul Sport (jamais modifié : la palette vit dans `theme`, propre au site) |
| Images | `public/images/equipementsSportifs974/` — **mutualisées** avec le site parent |
| Langues | `fr` (défaut) + `en` |
| Header / Footer | `transparent-scroll` / `contact-partners` |
| Déploiement | `site-json-equipements-sportifs-scolaires` · `equipements-sportifs-scolaires.00.re` |
| SDK | `@communecter/cocolight-api-client` **`^1.0.204`** (`package.json`, depuis la fusion de `main` du 30/10) |
| Branche | `ess974` (depuis `main` @ `c2023f65`) |

### Historique des chantiers

| Date | Intervenant | Chantier |
|---|---|---|
| 06/08 | Peterson | Création de l'entrée `sites.json` et du fichier de config (vide) |
| 06/08 | Claude | Sondage du périmètre, lot 1 (config complète en consultation), demande backend |
| 06/08 | Claude | Lot « design » : refonte de la page d'accueil et du footer sur la maquette `campus-sports-kit`, nouvelle palette (§4.4) |
| 28/10 | Claude | CDC de la DRAJES (v1.0) analysé avec les 16 commentaires de Tibor ; plan des tâches réalisables (`plan-ess974-cdc-drajes-taches-realisables.md`), arbitrages tranchés par Peterson le 28/10 |
| 29/10 | Thomas | MR 114 (lots 2 à 11 et corrections de sa review) fusionnée dans `main` (`e9013d80`) |
| 30/10 | Claude | Lots CDC-1 à CDC-5 committés après la revue avant commit (`80186746`, `768ac78e`, `9fc24c04`), poussés par Peterson |
| 30/10 | Peterson | Production : mise à jour Data ES, plannings de Petite-Île, questionnaire, réglages du formulaire des créneaux (§9) |
| 30/10 | Claude | Seconde note de Thomas sur la MR 114 : bouton « Ajouter un créneau » de la fiche association aligné sur la fiche équipement (§9) |
| 04/11 | Peterson | MR 120 (lots CDC-1 à CDC-5) ouverte vers `main` |
| 09/11 | Claude | Note de Thomas sur la MR 120 : plafond du dump, mesure d'usage, heures disponibles et taux sur les équipements qui ont un planning (`b85266ae`, `7c4b22af`, `3779db5a`, §9) |
| 11-12/11 | Claude | Ajustements demandés par Peterson : bande et tri des équipements, KPI cliquables, bouton « Fiche » depuis l'Observatoire, heures sur les cartes de l'annuaire ; mêmes fonctions sur Saint-Paul. Non commités (§9) |
| 17/11 | Claude | Relecture avant commit du lot du 12/11, à la demande de Peterson (règles de Thomas, fonctionnement, optimalité) : correctifs intégrés, dont un hors lot (historique des créneaux, CDC-3) ; lot commité sur `ess974` en 4 commits, non poussé (§9) |
| 23-24/11 | Claude | Filtres de l'annuaire demandés par Tib (activité, commune) et trois de plus (équipement, jour de pratique, créneaux), sur ESS974 et Saint-Paul ; plan `.claude/plans/plan-ess974-saint-paul-filtres-annuaire.md` ; fiche ouverte depuis la palette corrigée ; commités le 24/11 sur `ess974`, non poussés (§9) |

### Cahier des charges de la DRAJES (v1.0, octobre 2026)

Document de travail « Cahier_des_charges_OESS 974_RV_ASD », transmis par Romain et analysé le 28/10 : DRAJES
commanditaire et financeur, Open Atlas prestataire, 16 commentaires de Tibor (15-16/10). Le sommaire est à refaire ;
le corps va de §1 à §13.

| § | Exigence | Où on en est (28/10) |
|---|---|---|
| §3 | Nom « Ouverture des équipements sportifs scolaires 974 », propriétaire DRAJES ; hébergement et durée « ??? » | nom en place ; mentions légales à passer au nom de la DRAJES (CDC-1) |
| §4 | Équipements **structurants** des écoles, collèges et lycées ; Data ES référentiel de départ | 127 structurants = catégorie `structurant` de Data ES ; le site en montre 708 (703 après la mise à jour Data ES) |
| §5 | 14 indicateurs nationaux : recensés, ouverts, ratio, utilisables, conventions, volumes occupé et disponible, freins, demandes non satisfaites, heures demandées, disciplines, type de pratique, publics, évolution N-1 / N | recensés, volume occupé, disciplines en place ; ouverts, ratio, disponible : CDC-2 ; le reste attend la DRAJES ou le questionnaire |
| §6 | Filtres : commune, type d'établissement (public / privé), type d'équipement et disciplines, statut d'ouverture (ouvert, convention, période, modalités d'accès), utilisation | commune, type, sport, créneau disponible en place ; établissement, statut, utilisation : CDC-1 à CDC-3 ; convention, période, modalités : en attente |
| §7 | Collecte multi-sources ; questionnaire des référents communaux (échelle de saturation « à valider ») ; clubs non satisfaits | plannings remis au format d'import (Saint-Paul en production) ; questionnaire : CDC-4 |
| §8 | Taux d'utilisation par club et scolaire, occupation totale par équipement | taux par équipement dans le tableau de bord d'installation ; séparation école / clubs : CDC-2 et CDC-3 |
| §9 | Créneaux structurés (lieu, organisation, activité, créneau) ; synchronisation avec Planitech « à terme » | en place (lots 7 et 8) ; synchronisation plus tard |
| §10 | Présentation commune des plannings ; comparaison entre communes ; occupé, libre et taux | grille commune en place ; fiche et comparaison : CDC-2 et CDC-3 |
| §11 | Accès sans installation, accès par référent communal, traçabilité des dépôts, évolutivité, ergonomie | accès web et guide du 26/10 ; traçabilité : questionnaire (CDC-4) et historique des horaires (CDC-3) ; comptes des référents : en attente |
| §12 | 8 livrables : référentiel, collecte, fiche de diagnostic, cartographie, tableau de bord, historisation, exports, méthodologie | checklist §10, lignes 21 à 25 |
| §13 | Pilote en octobre (Étang-Salé, Le Tampon, Petite-Île, Saint-Leu, Saint-Paul, Saint-Pierre), COPIL fin novembre, généralisation en décembre | plannings reçus des pilotes : Petite-Île et Saint-Paul ; hors pilote : Saint-André, Saint-Joseph, La Plaine-des-Palmistes |

**Règle métier tirée du CDC (§1)** : l'ouverture se mesure « hors activités de l'EPS et de l'AS sportive ». L'EPS et
l'association sportive de l'établissement relèvent de l'usage scolaire.

**Choix de Peterson du 28/10**, provisoires là où le CDC ne tranche pas (la DRAJES peut les faire changer) :
- statut d'ouverture en 3 valeurs : ouvert (au moins un créneau de club en cours ou à venir), non ouvert (des
  créneaux, mais aucun de club : scolaires, ou d'usager non précisé), sans planning ;
- école ou club : colonne « Type usager » du créneau importé, sinon type de la fiche de l'usager
  (`GovernmentOrganization` = école) ;
- plage de référence de 8 h à 22 h, 7 jours sur 7 ; taux et heures libres sur tous les équipements retenus par les
  filtres ;
- fiche : résumé et cases « Libre » visibles de tous ; type d'établissement par listes d'UAI en config (annuaire de
  l'Éducation nationale) ; statut aussi sur la carte ; questionnaire en CoForm ; mentions légales au nom de la
  DRAJES ; page Méthodologie ; historique des changements d'horaire (correctif citizenToolKit).

Plan : `.claude/plans/plan-ess974-cdc-drajes-taches-realisables.md`. Un suivi en langage courant, partagé avec
Tibor et Romain, est tenu hors dépôt.

---

## 2. Objectifs de la configuration

1. **Rendre cherchable** le sous-ensemble scolaire du RES (708 équipements).
2. En donner une **lecture analytique** : répartition par commune, EPCI, type, nature, accessibilité.
3. Offrir une **table brute exportable** pour les réutilisateurs de données.
4. *(lot 2, bloqué)* Permettre à un établissement de **compléter ou corriger** une fiche.

---

## 3. Architecture générale

```
                 ┌────────────────────────────────────────────┐
   Visiteur ───► │  SiteForge (site-json) — slug ESS974       │
                 │   9 pages · 14 sections                    │
                 │   /equipements-sportifs  ← recherche       │
                 │   /annuaire  ← associations usagères       │
                 │   /observatoire  ← tableau de bord         │
                 │   /data          ← table brute + export    │
                 └──────────────┬─────────────────────────────┘
                                │ searchCostum (contexte costum ESS974)
                 ┌──────────────▼─────────────────────────────┐
                 │  Backend Cocolight — projet ESS974         │
                 │  708 POI  (sous-ensemble scolaire du RES)  │
                 │  source.keys = [equipementsSportifs974,     │
                 │                 ESS974]                     │
                 └────────────────────────────────────────────┘
```

**Voie de filtrage** : aucune. Les `baseParams` ne portent **ni `sourceKey` ni `notSourceKey`** —
le scoping vient du contexte costum de l'entité résolue par `VITE_SLUG` au boot
([`../src/lib/apiClient.ts:117-126`](../src/lib/apiClient.ts)). Seul
`defaultFilters.type = "recoveryCenter"` discrimine le type de POI, comme sur le site parent.

---

## 4. Ce que la config met en œuvre

### 4.1 Les 11 pages

| Page | Sections | Rôle |
|---|---|---|
| `/` | 5 | `hero-parallax` · `categories-grid` · `searchProStatic` · `hero-quick-access` · `gridLayout` — cf. §4.4 |
| `/equipements-sportifs` | 2 | `searchHeader` + `searchProStatic` — la recherche ; vue carte en liste + carte (icône et couleur par type), vue observatoire intégrée (§9 lot 4) |
| `/annuaire` | 2 | `searchHeader` + `searchProStatic` — les associations usagères des équipements scolaires (périmètre calculé, §9 lot 3) ; les admins y ajoutent une association et modifient celles qu'ils ont ajoutées (§9 lot 11) |
| `/observatoire` | 2 | `searchHeader` + `data-observatory` — le tableau de bord, avec les heures réservées (§9 lot 6) |
| `/data` | 2 | `searchHeader` + `data-observatory` — la table brute |
| `/questionnaire` | 1 | `html` — présente le questionnaire des communes et ouvre son CoForm (§9, CDC) |
| `/methodologie` | 1 | `html` — sources, périmètre, définitions et calculs des chiffres (§9, CDC) |
| `/rejoindre` | 1 | `registerForm` |
| `/mentions-legales` · `/confidentialite` · `/accessibilite` | 1 chacune | socle légal |

Structure **identique au site parent**. L'observatoire reprend ses 13 dimensions, 7 KPI,
5 graphes et sa table à 9 colonnes ; `/observatoire` y ajoute 2 KPI d'heures réservées (lot 6), puis la
catégorie, le type d'établissement et la mesure d'usage des créneaux (CDC, 28/10) : 15 KPI, 12 graphes.

### 4.2 Les 11 filtres, dimensionnés sur la donnée réelle

> Mis à jour le 15/10/2026 (lot 2 — fiche équipement, filtres multi-valeurs et communes, cf. §9) ; filtre « Sport pratiqué » ajouté le 23/10 (lot 8).
> L'état d'origine (06/08) comptait 5 filtres.

| Filtre | Champ | Options | Comparaison |
|---|---|---|---|
| `poi-postalCode` | `address.postalCode` | **23 communes** (28 codes regroupés, 97434 compris depuis le 23/10) — liste reprise par l'observatoire (`valueMapFrom`), donc libellés sans virgule (« Saint-Paul (97411 / 97434) », 26/10) | exacte, `values` par commune |
| `type` — « Type d'équipement » | `equip_type_name` | **34** | exacte |
| `categorie` — « Catégorie » | `categorie` | **2** (structurant, proximité) | exacte |
| `etablissement` — « Type d'établissement » (28/10, CDC-1) | `inst_uai` | **5** listes d'UAI : école 148, collège 65, lycée 38, supérieur 3, CREPS 1 — annuaire de l'Éducation nationale, 5 codes classés à la main | exacte, `values` |
| `secteur` — « Public / privé » (28/10, CDC-1) | `inst_uai` | **2** listes d'UAI : public 243, privé 11 | exacte, `values` |
| `sport` — « Sport pratiqué » (23/10, lot 8) | `aps_name` | **50** sports présents | **jeton** |
| `particularite` — « Type de particularité » | `inst_part_type` | **5** (valeurs présentes) | **jeton** |
| `poi-amenities` | 5 booléens | **5** | inchangé |
| `propertyType` | `equip_prop_type` | **6** | exacte |
| `utilisateur` — « Type d'utilisateur » | `equip_utilisateur` | **9** (repris du parent) | **jeton** |
| `availableSpaces` | `equip_loc_type` | **10**, 1 valeur corrigée | **jeton** |

Le filtre `utilisateur` avait été **retiré** le 06/08 (non discriminant — ~92 % des POI portent
« Scolaires » — et une valeur à virgule jugée incompatible avec l'URL). **Rétabli le 15/10 à la
demande de Peterson** : les options utilisent des identifiants sans virgule (`scolaires-universites`),
et la comparaison par jeton rend les autres options utiles (Clubs sportifs 163, Individuel(s) 190).

`availableSpaces` : la valeur `"Salle(s) de réunion / cours"` du parent ne matche **aucun**
document (la donnée écrit `"Salle(s) de réunion/cours"`, sans espaces). Corrigée ici le 06/08 ; le
parent et Saint-Paul sont corrigés le 15/10 en interrogeant les deux graphies (`values`), celle du
formulaire de saisie comprise — sans objet ici tant que la saisie reste bloquée (§12).

À ces 11 dropdowns s'ajoutent, depuis le 20/10, le filtre **« Créneau disponible »** (`slotFilter`,
param `?creneau=`) : une plage horaire, des jours de la semaine et une période facultative, il retire
les équipements réservés sur ce créneau hebdomadaire — §9, lot 5 ; et depuis le 28/10 le filtre
**« Statut d'ouverture »** (`usageFilter`, param `?statut=`) : ouvert, non ouvert ou sans planning, d'après
la mesure d'usage des créneaux — §9, CDC.

### 4.3 Accès rapides

Les 14 cartes de la home ont été reconstruites sur les **14 types les plus fréquents du
périmètre** — 3 des 14 cartes du parent (Boucle de randonnée, Bassin ludique de natation,
Terrain de boules) ne ramenaient aucun résultat ici. Couverture : **444 / 500 POI** de
l'échantillon. 11 icônes reprises du parent, **3 SVG neufs** (Aire de saut, Terrain de handball,
Salle de danse).

---

## 5. Modèle de données réel (sondé le 2026-08-06, backend `communecter74-dev`)

Périmètre : **708 POI**, tous `type: "recoveryCenter"`. Agrégations sur un échantillon de 500.

| Champ | Distribution |
|---|---|
| `source.key` | `equipementsSportifs974` (100 %) |
| `source.keys` | `["equipementsSportifs974", "ESS974"]` (100 %) |
| `equip_type_name` | 34 distincts — Multisports/City-stades 139 · Volley 43 · Gymnase 43 · SAE 42 · Piste d'athlé 31 |
| `address.postalCode` | 27 CP / 27 communes — Saint-Denis 79 · Saint-Pierre 61 · Bois-de-Nèfles 59 |
| `equip_prop_type` | Commune 185 · Région 135 · Département 130 · Ét. d'enseignement privé 34 · Ét. Public 9 · Association(s) 7 |
| `equip_gest_type` | Commune 271 · Département 85 · Ét. d'enseignement privé 41 · État 41 · Région 33 |
| `equip_nature` | Découvert 350 · Intérieur 129 · Extérieur couvert 16 |
| `inst_nom` | **215 installations**, 0 avec virgule, 0 `inst_numero` manquant |
| `equip_surf` | renseignée à **100 %** |
| Accessibilité | `inst_acc_handi_bool` 279 TRUE / 221 FALSE · `equip_pmr_acc` 11 TRUE seulement |

**Costum backend** : le projet `ESS974` porte un costum `costumize` **minimal** — pas de
`typeObj`, pas de `lists`, pas d'`import.mapping` (le parent a les trois). C'est la cause du
blocage du lot 2 (§12).

---

## 6. Fichiers concernés

| Domaine | Fichiers |
|---|---|
| Config | [`../config.prod.equipements-Sportifs-Scolaire.json`](../config.prod.equipements-Sportifs-Scolaire.json) |
| Déclaration du site | [`../sites.json`](../sites.json) — entrée `ESS974` |
| CSS | [`../src/index-equipements-sportifs.css`](../src/index-equipements-sportifs.css) *(partagé, non modifié)* |
| Assets | `public/images/equipementsSportifs974/` *(partagés, non modifiés)* |
| Demande backend | [`demande-backend-ess974.md`](../../demande-backend-ess974.md) |
| Plan | `.claude/plans/plan-ess974-equipements-sportifs-scolaires.md` |

Aucun fichier de `src/` n'a été touché : le lot 1 est **100 % config**.

---

## 7. Choix techniques et justifications

| Décision | Pourquoi |
|---|---|
| **Aucun `sourceKey` dans les `baseParams`** | `ESS974` est une vraie entité costum : le scoping par contexte donne 708, mesuré. Ajouter un filtre explicite serait redondant et fragile. |
| **Ne pas reprendre le pattern Saint-Paul Sport** | `notSourceKey` + `defaultFilters["source.key"] = "ESS974"` renvoie **0** — la clé `ESS974` vit dans `source.keys`, pas `source.key`. |
| **Consultation seule au lot 1** | Le formulaire costum est inutilisable tant que l'entité n'a pas ses `lists` (§12). Livrer un bouton qui mène à une impasse aurait été pire que ne pas le livrer. |
| **Filtres réduits au réel** | 6 codes postaux réels manquaient dans la liste du parent : 58 POI étaient inatteignables par le filtre. |
| **`valueMap` EPCI complété** | Le mapping du parent laissait 123 POI sur 500 sans EPCI (`97410`, `97418`, `97450`, `97470`, `97490` absents). Corrigé ici. |
| **Bloc `reservations` conservé** | Les 708 POI sont les **mêmes documents** que ceux du parent : le CoForm de réservation reste pertinent. |
| **Images et CSS mutualisés** | Même charte, même thème. Un dossier d'images dédié serait vide. |
| **Ids de sections renommés** | Le parent traîne `hero-rezo-la-mer` et `hero-sport-sante`, vestiges de copier-coller. Fichier neuf ⇒ `hero-accueil`, `piliers`, `acces-rapide`. |
| **Carte sans contours de bassins de vie** (lot 4, décision de Peterson du 16/10) | Les seuls contours en base (`zoniris`, spec `bassins_vie_saintpaul`) sont les 7 bassins de vie de Saint-Paul ; le site couvre toute l'île — ils ne dessineraient que Saint-Paul. |

---

## 8. Étapes de mise en place

1. Entité `ESS974` créée en base *(fait, hors dépôt)*.
2. Entrée `sites.json` + fichier de config *(fait)*.
3. Gates locales *(fait, §10)*.
4. Lots 2 à 11 fusionnés dans `main` *(fait, MR 114, 29/10)*.
5. Données de production *(fait le 30/10, §9)* : mise à jour Data ES, plannings de Petite-Île,
   questionnaire, réglages du formulaire des créneaux.
6. **À faire** : MR des lots CDC-1 à CDC-5 vers `main`, puis déploiement Coolify
   (`site-json-equipements-sportifs-scolaires`, domaine `equipements-sportifs-scolaires.00.re`) —
   DNS à poser.

---

## 9. Impacts des modifications

### Correctif de la palette (2026-11-24)

Ouvrir un équipement depuis la palette (Ctrl+K) faisait planter sa fiche, ici comme sur Saint-Paul : la palette était
rendue hors du provider de connexion. Le correctif est commun aux deux sites, commité le 24/11 sur `ess974` (non poussé) :
- ordre des providers dans `RootLayout` ;
- garde de la carte de la fiche (`ProfileMapLeaflet`).

Détail et validation : [saint-paul-sport.md §9](saint-paul-sport.md).

### Filtres de l'annuaire (2026-11-24)

**Contexte** : Tib (23/11) demande des filtres sur la page Annuaire, « par activité et commune par ex » ; Peterson y
ajoute deux ou trois filtres de plus, sur ESS974 et Saint-Paul. Plan validé :
`.claude/plans/plan-ess974-saint-paul-filtres-annuaire.md`. Saint-Paul : §9 de [saint-paul-sport.md](saint-paul-sport.md).

**Ce qui change** : cinq filtres dans le bandeau de `/annuaire`, avec compteur et réinitialisation :
- **Commune** : la commune de l'association (`address.localityId`, renseignée sur toutes les fiches), 24 communes en
  options. Le filtre « Communes » de la page Équipements (`optionsFrom.shapes`) n'est pas repris : le préflight
  `options-from-shapes` exige la couche des communes sur la même page. Le « Code postal » d'ESS974 non plus : son
  option Saint-Paul ne couvre que 97411 et 97434, alors que 21 des 26 associations sont en 97460 ;
- **Activité**, **Équipement**, **Jour de pratique**, **Créneaux** (avec ou sans créneau en cours ou à venir) : tirés
  des réservations, nouvelle option `searchHeader.reservationFilters` du moteur. Une association ne porte ni activité
  ni jour en base. Mêmes règles que la bande, le tri et les heures : créneaux en cours ou à venir, équipements du
  périmètre de la fiche (`poiFilters`). Les options sont lues dans les données. Les équipements sont libellés avec leur
  établissement (« Gymnase · Complexe sportif du lycée Evariste de Parny ») : deux s'appellent « Gymnase ».

**Décisions de Peterson (24/11)** : l'activité ignore la casse et les accents — une option par activité, libellée de
sa graphie la plus fréquente (`normalizeFilterValue`, la règle d'égalité des listes dynamiques), et l'URL porte sa clé
(`?activite=danse` ; `?activite=DANSE` coche la même option). Les activités d'ESS974 n'ont aucun doublon de casse : rien
ne change à l'écran, sauf l'URL. Saint-Paul ne compte plus que les équipements de son costum, dans ses filtres comme
dans ses fiches et les heures de ses cartes, et son annuaire reprend le périmètre calculé de celui d'ESS974 (§9 de
[saint-paul-sport.md](saint-paul-sport.md)).

**Relecture** (mêmes critères que `mr-review`, revue au niveau `high`) — corrigé : « avec » et « sans » cochés
ensemble, ou une valeur inconnue dans l'URL, laissaient un sablier sans fin ; une activité saisie avec une virgule
aurait été coupée par l'URL (la virgule sépare désormais aussi les activités) ; deux filtres au même `id` sont refusés
par `config:validate` ; indentation de la config de Saint-Paul. Gardé : « aujourd'hui » fixé au montage de la page,
comme les autres hooks des créneaux.

**Validation** :
- navigateur (23/11, base locale, visiteur, aucune écriture, aucune erreur de page), nombres recoupés en base :
  - sans filtre 26 ; Créneaux « avec » 24, « sans » 2 ; Danse 6, Karaté 2, Danse ou Karaté 8 ; mercredi 12 ;
  - Commune : Petite-Île 3, Saint-Paul 23, Le Port « Aucun résultat » ; Saint-Paul et « avec » 21 ;
  - à la souris : Activité → Danse (6, URL `?activite=DANSE`), options Équipement libellées, Réinitialiser (26) ;
    heures sur les 24 cartes ;
- gates (24/11) : lint ✅ 0 erreur (23 avertissements préexistants) ; typecheck ✅ ; tests ✅ 1 257 dans 116 fichiers (modules recherche et observatoire), dont les 3 nouveaux (`reservationFilters`, `useReservationFilters`, `useResourceLabelsQuery`) et ceux de `usage` et `useResourcesInPerimeterQuery`, complétés ; contre-épreuve du sablier sans fin ; build ✅ ; préflight 925/927 (`environment` et `bundle-size`, préexistants, §12) ;
  `config:validate` ✅, `audit:config` ✅ 0 constat, `config:render` ✅ 11/11 pages, 17/17 sections ;
- navigateur (24/11, après les décisions) : sans filtre 26 ; Danse 6, par `?activite=danse` comme par l'ancien
  `?activite=DANSE` ; Karaté 2 ; « avec » 24, « sans » 2 ; mercredi 12 ; Petite-Île 3 ; à la souris, Activité → DANSE
  donne `?activite=danse` et 6 associations, Réinitialiser 26, heures sur les 24 cartes ;
- gates (24/11, après les décisions) : lint ✅ 0 erreur (23 avertissements préexistants, aucun dans le lot) ;
  typecheck ✅ ; tests ✅ 1 260 dans 116 fichiers ; contre-épreuve de la casse des activités ; build ✅ (bundle
  principal 2 191 166 octets, inchangé) ; préflight 925/927 (mêmes échecs préexistants) ; `config:validate`,
  `audit:config` (0 constat) et `config:render` (11/11 et 12/12 pages) ✅ sur les deux configs.

**Commité** le 24/11 sur `ess974`, non poussé ; MR vers `main` à ouvrir par Peterson.

### Tags retirés des cartes de l'annuaire (2026-11-17)

**Contexte** : demande de Peterson du 17/11, limitée à ce point. Les cartes des usagers de `/annuaire` affichaient
leurs tags, ou « Aucun tag », sous leurs heures.

**Ce qui change** : nouvelle option `card.showTags` de la carte `profile` — absente, les tags restent affichés, comme
pour `showStats` ; `false` retire le bloc, « Aucun tag » compris. Posée sur la carte de `/annuaire`. Saint-Paul, qui
a la même carte, n'est pas touché.

**Validation** (17/11) :
- tests ✅ 116 dans 3 fichiers (`CardProfile`, `prop-descriptions` et `config-integrity` du préflight) ; typecheck ✅ ;
  eslint ✅ sur les fichiers touchés ; `config:validate` ✅ ;
- navigateur (base locale, visiteur) : 24 cartes, ni tag ni « Aucun tag », heures sur les 24, aucune erreur de page.

**Commité** le 17/11 sur `ess974`, avec l'accord de Peterson, après les 4 commits du lot du 12/11. Non poussé.

### Créneaux visibles, tri par taux, KPI cliquables, annuaire (2026-11-12)

**Contexte** : demande de Peterson du 11/11, réalisée en autonomie (analyse, choix, implémentation), sans commit. Plan :
`.claude/plans/plan-ess974-saint-paul-creneaux-kpi-annuaire.md`. Saint-Paul reçoit les mêmes fonctions (§9 de
[saint-paul-sport.md](saint-paul-sport.md)).

**Ce qui change**, par page :
- **Équipements** :
  - bande de gauche jaune (`accent` du thème) sur les cartes des équipements qui ont des créneaux en cours ou à venir,
    avec leur taux sous le type (« 30 % d'occupation »). Une légende est posée au-dessus de la liste, avec un sablier
    pendant la lecture des réservations (`card.slotsBand`) ;
  - sélecteur « Trier » au-dessus de la liste : par nom (défaut), ou taux d'occupation décroissant ou croissant
    (`usageSort`, `?tri=desc|asc`). Les équipements avec créneaux viennent d'abord, classés, puis les autres par nom.
- **Observatoire** :
  - 12 des 15 KPI deviennent cliquables (`kpi.filter`). Le clic pose un filtre de la barre, qui restreint la liste, les
    graphes et les autres KPI ; un second clic le retire. Les correspondances :
    - structurants → Catégorie ;
    - ouverts aux clubs et part des ouverts → Statut « Ouvert » ;
    - PMR → PMR ;
    - PSHS → PSHS (filtre ajouté à la barre) ;
    - Intérieur → Nature ;
    - type principal → Type ;
    - 4 KPI d'heures et taux moyen → les équipements avec créneaux (Statut « Ouvert » + « Non ouvert », dimension
      `planifie` sur le nouveau champ `__usage.planned`).
  - Restent inertes : Équipements, Communes, Surface totale ;
  - **correction** : la fiche d'un équipement ouverte depuis l'Observatoire montre le bouton « Fiche » de chaque usager.
    Il manquait `orgaLink` sur les fiches de `/observatoire`, de `/data` et de la palette.
- **Annuaire** :
  - « Toutes les associations » devient « Tous les usagers » (« All users ») ;
  - chaque carte porte « Heures / semaine » et « Heures cumulées » en petit (`card.bookedHours`). Ce sont les chiffres
    de la fiche à l'ouverture : mêmes équipements scolaires, période par défaut, même calcul (`orgaBookedHours`, mis en
    commun avec la fiche) ;
  - une association sans créneau affiche 0.

**Choix tranchés en l'absence de consigne** (à revoir par Peterson) :
- « a des créneaux » = un créneau en cours ou à venir, la règle du « sans planning » ;
- couleur = `accent` du thème ;
- « Filtre par taux d'utilisation » lu comme un TRI ;
- taux affiché sur la carte, pour que l'ordre se comprenne et que la couleur ne soit pas le seul signe ;
- vocabulaire « taux d'occupation », celui des KPI et de la fiche ;
- « Part des équipements ouverts » et « Taux d'occupation moyen » cliquables, comme leurs voisines ;
- PSHS ajouté à la barre de filtres ;
- tri placé au-dessus de la liste, et non dans le bandeau de filtres.

**À savoir** :
- **Affichage de la page Équipements** : il lit désormais les réservations (une requête, celle du filtre « Créneau
  disponible »), parce que la bande en dépend. En local, la lecture prend de 25 à 45 s : les cartes gardent leur bande
  d'origine jusque-là, et la légende l'annonce.
- **Tri par taux** : la liste lit tout le périmètre (le chargement de la carte), puis s'affiche par tranches de 24.
- **Données locales** : les 9 équipements qui ont un planning sont tous « ouverts ». « Ouverts aux clubs » et les KPI
  d'heures posent donc le même filtre et s'affichent actifs ensemble.
- **Tranche de taux** : le filtre existe déjà dans l'Observatoire (« Taux d'occupation »), si c'est un filtre et non
  un tri qui était attendu.

**Relecture avant commit (17/11)** — demande de Peterson : vérifier le lot au regard des règles de Thomas, son
fonctionnement et l'optimalité des solutions, corriger ce qui ne va pas sans régression. Revue du diff (niveau `high`,
comme `mr-review` au-delà de 30 fichiers), chaque point relu dans le code, gates rejouées avec un build frais.
Corrigé :
- **liste triée figée** sur un grand écran ou avec des cartes denses : la sentinelle restait visible et l'observateur
  ne rappelait plus. Il est recréé à chaque tranche (motif de `useInfiniteQueryScroll`) ; le test ajouté échoue sur
  l'ancien code ;
- **échec du chargement complet affiché « Aucun résultat trouvé »** : `isComplete` vaut aussi pour une requête
  désactivée ou en échec (contrat `isPending` de `useSearchAllResults`). La liste par nom reste affichée et le
  sélecteur propose « Réessayer », qui relance ce qui a échoué ;
- **retour en haut de la liste triée** à chaque rafraîchissement en arrière-plan (retour sur l'onglet après
  5 min) : la remise à la première tranche suit l'ordre et la recherche, plus le tableau ;
- **description `card.collapsible` de l'assistant**, écrasée le 12/11 par celle de `card.slotsBand` : rétablie ;
- **KPI cliquables** : un `aria-label` taisait le chiffre aux lecteurs d'écran (nom = libellé et chiffre, action en
  description) ; un KPI qui poserait plusieurs valeurs sur un filtre à choix unique reste inerte (aucun cas dans les
  deux configs) ; `kpiLayout: "inline"` avertit en dev qu'il ignore `filter` ;
- **calculs refaits pour rien** : le taux des cartes ne passe plus par la mesure complète (parts école et clubs
  calculées puis jetées) ni par un second relevé des équipements planifiés ; les cartes de l'annuaire partagent un
  index des réservations par organisation au lieu de parcourir chacune tout le formulaire ;
- **hors lot, CDC-3 (30/10)** : l'historique d'une réservation (`AnswerActivityDialog`) était chargé en `lazy()`
  alors qu'il est déjà dans le chunk d'entrée : rien n'était découpé et le préflight `lazy-entry-facades` (build
  requis) échouait, sur `main` aussi. Import statique, poids inchangé.

Gardé, et dit dans le code : une réservation compte pour la première organisation de son finder `userOrga`, comme
le périmètre de l'annuaire (base locale du 17/11 : 202 réponses sur 204 n'en citent qu'une, 2 aucune).

**Validation de la relecture** (17/11) :
- tests ✅ 249 dans 16 fichiers (ceux du lot et des fichiers modifiés, dont `reservationUsers` et `reservations`) ;
  contre-épreuve : le cas « sentinelle toujours à l'écran » échoue sur l'ancien hook ;
- lint 0 erreur (23 avertissements préexistants, aucun dans le lot) ; typecheck ✅ ; build ✅ ;
- préflight avec un build frais 925/927 : `lazy-entry-facades` repasse ; restent `environment` (`.env` du poste) et
  `bundle-size`, préexistant (§12) ;
- `config:validate` ✅, `audit:config` ✅ 0 constat, `config:render` ✅ 11/11 pages, 17/17 sections ; dump
  `section:searchProStatic` 72 114 caractères pour un plafond de 80 000 ;
- navigateur (base locale, visiteur, aucune écriture, aucune erreur de page) :
  - tri décroissant sur un écran de 9 000 px : 72 cartes sans défilement (48 au plus avant le correctif), 9 taux de
    30 % à 3 % puis les autres ;
  - 12 KPI cliquables, nommés par leur libellé et leur chiffre ; PSHS 206 puis 708 au second clic, heures 9 puis 708 ;
  - annuaire : AD2S à 5,5 h/semaine et 288 h cumulées, sur sa carte comme sur sa fiche.

**Validation** (11-12/11) :
- tests ✅ 151 dans 14 fichiers : 7 nouveaux (`usageSort`, `slotUsage`, `useSlotUsage`, `useUsageSort`,
  `useProgressiveCount`, `useOrgaBookedHours`, `CardBookedHours`) et ceux des fichiers modifiés, dont `CardProfile`
  (cael) et `dashboard` (aboire), complétés ;
- typecheck ✅ ; lint 0 erreur (23 avertissements préexistants) ;
- préflight 923/927 : les 4 échecs d'environnement local (§12). L'exemple `data-observatory` de l'assistant a été
  resynchronisé après vérification de chaque écart ;
- `config:validate` ✅ 11 pages, 17 sections ; `audit:config` ✅ 0 constat ; `config:render` ✅ 11/11 pages, 17/17
  sections ; dump `section:searchProStatic` 72 114 caractères pour un plafond de 80 000 ;
- navigateur (base locale, visiteur, aucune écriture, aucune erreur de page) :
  - tri décroissant : 9 équipements avec créneaux, de 30 % à 3 %, puis les autres ; croissant : de 3 % à 30 %. Le
    défilement ajoute 24 cartes ; la bande et la légende sont vérifiées sur capture, bureau et mobile ;
  - Observatoire : 12 KPI cliquables, filtre posé puis retiré (PSHS 206, Intérieur 174, type principal 214,
    structurants 129, ouverts 9, avec créneaux 9) ;
  - fiche ouverte depuis la liste : 5 boutons « Fiche » d'usagers (`/annuaire?preview=…`) ;
  - annuaire : « Tous les usagers », heures sur les 24 cartes, celles d'AD2S identiques à sa fiche (5,5 h/semaine,
    288 h cumulées).

**Commité** le 17/11 sur `ess974`, avec l'accord de Peterson, en 4 commits : historique des créneaux (hors lot),
moteur, config d'ESS974, config de Saint-Paul. Non poussé ; MR vers `main` à ouvrir par Peterson. → Poussé avec le
commit des tags, puis fusionné dans `main` par Thomas le 17/11 (MR !127).

### Note de Thomas sur la MR 120 (2026-11-09)

**Contexte** : Thomas relit la MR 120 (lots CDC-1 à CDC-5, `ess974` → `main`) sur `c5459b92`. Son verdict est
bloquant pour une seule raison : le préflight `prop-descriptions` échoue, `section:searchProStatic` passant à
71 053 caractères pour un plafond de 70 000 (68 094 sur `main`) — le bloc `reservations.usage` s'ajoute à la carte
des communes venue de `main`. Le reste tient : fusion à blanc avec `main` sans conflit, code partagé opt-in,
Saint-Paul ne gagne que « Historique ». Il relève aussi 5 points « À vérifier » et 3 de nettoyage, tous confirmés
dans le code le 09/11.

**Ce qui change** (choix de Peterson du 09/11), en 3 commits :
- **Lot A — bloquant et sûreté de la mesure** (`b85266ae`) :
  - plafond du test porté à 80 000, à la demande de Thomas, avec la date et la raison en commentaire ;
  - `isObjectId` partagé (`src/lib/objectId.ts`) : `usagerIdsOf` n'envoie plus que des identifiants de base. Une
    seule clé d'usager saisie à la main faisait échouer la lecture des types pour tout le parc (KPI d'usage à
    « — », filtre de statut sur « Réessayer » sans fin, résumé de fiche masqué). `usageFilter` et `slotFilter`
    l'utilisent à la place de leur copie, avec la même règle ;
  - type de la fiche usagère lu dans `serverData` seul : une fiche sans type en base n'est plus comptée club ;
  - observatoire : l'export de la liste et de la table est masqué aussi sur une mesure en échec ; les graphes qui
    lisent la mesure montrent le sablier des KPI pendant le calcul, puis « Mesure indisponible pour le moment. ».
- **Lot B — nettoyage** (`7c4b22af`) : `useUsageMeasure` tient une seule fois la règle « jamais sans les types des
  fiches », pour l'observatoire, la fiche équipement et le filtre de statut ; la commune de la carte est lue une
  fois par carte et par langue, et non plus à chaque rendu.
- **Lot C — équipements sans planning** (`3779db5a`, la première des deux options de Thomas) : les heures
  disponibles et le taux d'occupation ne portent que sur les équipements qui ont un planning — KPI, barres par
  commune, camembert et filtre des tranches de taux, export. La fiche équipement ne change pas. Page Méthodologie
  (fr, en), docs 07 et 27.

**À savoir** :
- **Chiffres en local** (09/11) : « Heures disponibles / semaine » 712,6 h et « Taux d'occupation moyen » 19,1 %,
  sur les équipements qui ont un planning (9). L'ancienne règle aurait donné environ 69 200 h et 0,2 % sur les 708
  (estimation déduite, non mesurée) ; Thomas lisait 68 410 h et 0,7 % sur sa base.
- **Filtre « Sans planning »** : heures disponibles et taux affichent « — », faute de mesure.
- **« Historique » sur Saint-Paul** : citizenToolKit `17ee95d8` est déjà déployé en production (Peterson, 09/11).
  Les modifications d'horaire faites avant son déploiement n'ont pas de ligne d'historique.
- **Copies restantes de la garde ObjectId** (`coformAnswer`, `comment`, `coform`, `aac`, `ampli`) : non
  fusionnées, leurs options de casse divergent (note « dette » de `objectId.ts`).

**Reste, pour `main` (Thomas)** : stabiliser `t` dans `useT`, qui fera tomber les `eslint-disable` du même type,
dont celui de la carte (lot B) ; unifier, s'il le souhaite, les copies de la garde ObjectId.

**Validation** :
- tests ✅ 260 dans 18 des 19 fichiers de test de la MR, dont `prop-descriptions` du préflight et
  `dashboard.test.ts` (accord de Peterson) ; `dropdownFilters.test.ts`, co-écrit par mirana et non touché, n'a pas
  été relancé ;
- préflight 899/903 (les 4 échecs d'environnement local, §12) ; lint 0 erreur (23 avertissements préexistants) ;
  typecheck ✅ ; `config:validate` ✅ 11 pages, 17 sections ; `audit:config` ✅ 0 constat ; `config:render` ✅
  ESS974 11/11 pages et 17/17 sections, Saint-Paul 12/12 pages et 21/21 sections ; fusion à blanc avec `main`
  (`e3f8e138`) sans conflit ;
- navigateur (base locale, visiteur, aucune écriture), aucune erreur de page :
  - `/observatoire` pendant le calcul : les 5 graphes d'usage en sablier, celui des types rendu, pas d'« Exporter
    CSV » ; après le calcul (≈ 1 min 30) : tout est rendu, « Exporter CSV » et « Chiffres clés » présents ;
  - page Équipements : « Commune : … » sur les 10 cartes ; `?statut=open` → 9 équipements, autant que le KPI
    « Ouverts aux clubs » ;
  - fiche du gymnase du collège Joseph Suacot inchangée (« Occupé 18 h/sem (école 17 h · clubs 1 h) · libre
    80 h/sem · taux d'occupation 18 % ») ;
  - Saint-Paul : fiche « Salle de danse » avec ses 9 réservations par club, sans résumé d'usage.

### Seconde note de Thomas sur la MR 114 (2026-10-30)

**Contexte** : la seconde note de Thomas sur la MR 114 relit en delta les commits posés depuis sa première note,
jusqu'à `bfca9eb`, avant sa fusion du 29/10. Rien à corriger : les 10 points de la première note sont vérifiés, et
ses gates sont vertes (dont préflight 896/896). Elle laisse deux suites, non bloquantes.

**Ce qui change** (choix de Peterson du 30/10) :
- **Fiche association, bouton « Ajouter un créneau »** (`PreviewBookedResources`) : aligné sur la fiche équipement.
  Avec `booking.adminOnly: false`, un visiteur déconnecté voit le bouton, et le clic ouvre la connexion
  (`openLogin()`) au lieu du formulaire ; l'ajout n'est pas repris après la connexion, comme sur la fiche
  équipement. Remplace le choix du 27/10 (bouton masqué hors connexion, lot A), contraire à la règle de Thomas.
- Fichiers : `PreviewBookedResources.tsx`, nouveau `PreviewBookedResources.test.tsx`, doc 07.

**À savoir** : rien ne change à l'écran. Aucune config ne pose `booking.adminOnly: false` ; les deux `false` du parc
(sport-santé-bien-être, maison sport-santé du Tampon) sont des `addButton`. Les palettes de commandes d'ESS974 et de
Saint-Paul, rendues hors de `AuthModalProvider`, ne cherchent que des équipements : elles n'ouvrent jamais la fiche
association.

**Reste, pour `main` (Thomas)** : stabiliser `t` dans `useT` (`useCallback` sur `[tNs, tData]`) ferait tomber les
5 `eslint-disable` cités par la note, et un 6ᵉ du lot CDC-2 (`DataObservatorySection.tsx:146`). Le `t` de
`LocalizationProvider`, recréé à chaque rendu du fournisseur, est à mémoïser aussi.

**Validation** : test du composant (4 cas : défaut sans bouton hors connexion, admin, visiteur déconnecté avec
`adminOnly: false`, membre connecté non admin) ✅ ; eslint ✅ sur les deux fichiers ; typecheck ✅ sur tout le dépôt
(0 erreur : client d'API local en 1.0.204 depuis le 30/10). Pas de vérification au navigateur : le cas changé n'est
atteignable par aucune config.

### Mise en production des données, commits des lots CDC (2026-10-30)

**Contexte** : Thomas a fusionné la MR 114 (lots 2 à 11, corrections de sa review) dans `main` le 29/10
(`e9013d80`). Le 30/10, Peterson fusionne `main` dans `ess974` (`fb44f0e5`) ; les lots CDC sont committés par-dessus,
puis poussés : CDC-2 `80186746`, CDC-3 `768ac78e`, fichiers communs `9fc24c04`. Ils sont à proposer dans une
nouvelle MR. Côté serveur, poussés sur `master` : citizenToolKit `17ee95d8` (`UpdatePathValuedAction` inscrit
toute modification de réponse dans `answerChanges`) et costum `db5150afb` (table d'import de Petite-Île).

**En production, le 30/10** (opérations de Peterson, aucune écriture de notre part) :
- **Mise à jour Data ES** (import des 19 nouveaux équipements, puis `/co2/migration/majess974dataes` ; plan
  `maj-ess974-dataes.md` de communecter-php74) : 703 équipements `ESS974` (708 − 26 + 19 + 2) et 128 structurants,
  comme prévu. Les 26 fiches absentes de Data ES quittent le site scolaire ; aucune ne porte de réservation.
- **Plannings de Petite-Île** : import, puis `creneauxusagersorgs` — 3 fiches créées (le collège Joseph Suacot, son
  association sportive et son foyer socio-éducatif), 80 déjà présentes — et `creneauxlienorga` — 12 réponses
  rattachées par nom exact, 190 déjà liées, les 2 « MONTAGNE REUNION » exclues, 251 organisations taguées. Un
  premier import, le 29/10, était resté sans effet : la table d'import de Petite-Île n'était pas encore poussée.
- **Questionnaire (CDC-4)** : ses 2 documents `forms` (formulaire `6ae219cc66167fa175d15414`, étape
  `6ae219cc66167fa175d15413`) copiés à l'identique depuis la base locale, identifiants compris : le lien
  `/coform/6ae219cc66167fa175d15414` de la config vaut tel quel. Vérifié avant la copie : rien d'autre ne cite le
  questionnaire, hors la réponse d'essai locale ; mêmes clés que le formulaire des créneaux, sauf `coformviews`.
- **« Formulaire créneaux E.S. »** (commun aux 3 sites d'équipements) : « Une réponse par personne » est décoché
  (`oneAnswerPerPers: false`, constaté le 30/10) ; la règle d'affichage conditionnel est posée sur « Association
  usagère » (renseignée → « Type usager » et « Président » masqués), au format du constructeur de formulaires
  (`inputs.<champ>.conditionalDisplay` de l'étape `6a4e4e4105e5972f7b4b1824`).

**Reste** : la MR des lots CDC, puis le déploiement d'ESS974 (Coolify, DNS) ; un essai du dépôt de fichier du
questionnaire en production, jamais testé faute de la route dans le module `survey` local.

**Validation** : contrôles en lecture lancés par Peterson en production — 703 équipements et 128 structurants ;
questionnaire : 2 documents, formulaire actif, 10 champs ; règle d'affichage : `matchedCount` 1, `modifiedCount` 1.
La base locale reste au dump du 20/10 : 708 équipements, 129 structurants, ni règle d'affichage ni
`oneAnswerPerPers: false`.

### CDC de la DRAJES — lots CDC-1 à CDC-5 (2026-10-28)

**Contexte** : les tâches du cahier des charges v1.0 de la DRAJES réalisables tout de suite (plan
`.claude/plans/plan-ess974-cdc-drajes-taches-realisables.md`, arbitrages de Peterson du 28/10), implémentées
d'affilée puis vérifiées en une fois. Les 3 statuts d'ouverture sont **provisoires** tant que la DRAJES n'a pas
défini « ouvert » (§13).

**Ce qui change** :
- **CDC-1 — périmètre et établissements** (config) : filtres « Type d'établissement » et « Public / privé » sur
  la page Équipements et dans l'observatoire (listes d'UAI en config, §4.2) ; filtre « Catégorie », KPI
  « Équipements structurants » et 2 camemberts dans l'observatoire ; export enrichi (type d'établissement, public /
  privé, UAI, commune de rattachement par `valueMapFrom`) ; les 3 pages légales au nom de la DRAJES, coordonnées
  « [à compléter] ».
- **CDC-2 — usage des créneaux dans l'observatoire** : mesure opt-in `reservations.usage`
  (`modules/observatoire/usage.ts`). École ou club : le « Type usager » importé (`fields.userType`, l'AS comptée
  scolaire), sinon le type de la fiche usagère (`useUsagerTypesQuery`). Statut ouvert / non ouvert / sans
  planning ; heures scolaires, clubs et libres, taux sur la plage 8 h-22 h, 7 j/7 (98 h/sem) — un équipement sans
  planning compte 98 h libres (dans l'observatoire, remplacé le 09/11 : ni heures libres ni taux sans planning,
  note de Thomas sur la MR 120). Les champs `__usage.*` alimentent 3 filtres (statut, tranches de taux et d'heures
  clubs), 5 KPI, 2 camemberts et 3 barres par commune (`value` : somme ou moyenne, `aggregateBy`). Bouton
  « Chiffres clés » (`export.kpis`), affiché une fois les calculs terminés.
- **CDC-3 — fiche, cartes et carte** : sur la fiche équipement, résumé d'occupation, part de la plage par
  usager, cases « Libre » visibles de tous et bouton « Historique » des réponses pour les gestionnaires
  (`AnswerActivityDialog`) ; commune de rattachement sous l'adresse des cartes (`card.communeFrom`) ; filtre
  « Statut d'ouverture » du bandeau (`usageFilter`), qui restreint liste et carte par `_id` (`INCLUDE_TYPE`). Côté
  serveur, `UpdatePathValuedAction` (citizenToolKit, `master`) inscrit chaque modification de réponse dans
  `answerChanges`, comme l'enregistrement d'un formulaire.
- **CDC-4 — questionnaire des communes** : page `/questionnaire` (entrée de menu) qui ouvre le CoForm du
  questionnaire, 10 questions. Le CoForm existe en base LOCALE (`6ae219cc66167fa175d15414`), créé par script sur le
  modèle du formulaire des créneaux (mêmes clés) : à recréer en production par le constructeur de formulaires de
  Communecter, puis reporter son identifiant dans la config — remplacé le 30/10 par une copie à l'identique, avec
  le même identifiant (entrée ci-dessus). Il s'ouvre par la route `/coform/:formId` (`CoFormPage` :
  connexion, page de remerciement), comme sur tiers-lieux et sport-santé ; la section `coform` n'a ni garde d'accès ni
  page de remerciement.
- **CDC-5 — méthodologie** : page `/methodologie` (sources, périmètre, définitions, calculs, limites), lien en
  pied de page et bouton « Comment sont calculés ces chiffres ? » de l'observatoire ; docs moteur 05, 07 et 27.

**Sites touchés** : ESS974 ; Saint-Paul Sport, seulement le bouton « Historique » des gestionnaires sur la fiche
équipement (modification d'horaire active, pas de bloc `usage`). Côté Communecter, toute modification d'une réponse
par `co2/element/updatepathvalue` est désormais tracée, sur tous les sites.

**Revue avant commit (29-30/10)** : tout le non-poussé relu selon le processus de Thomas (gates, `/code-review`
high, chaque candidat contre-vérifié dans le code), 11 corrections validées par Peterson :
- en anglais, le KPI « Équipements structurants » comparait le libellé traduit (« Major facility ») à
  « Structurant » et tombait à 0 : il lit la dimension brute `categorieCode` (valeur de base `structurant`). Les
  couleurs du camembert « Statut d'ouverture » déclarent les libellés des deux langues ;
- l'export de la liste et de la table attend la fin du calcul de la mesure d'usage : ses colonnes `__usage.*`
  sortaient vides ;
- mesure d'usage en échec (réservations ou types des fiches illisibles, `useUsagerTypesQuery.failed`) : elle n'est
  pas posée, ses KPI disent « — » au lieu d'un sablier sans fin (`KpiCards.unavailableDimensions`) et « Chiffres
  clés » reste masqué ; le filtre « Statut d'ouverture » ne publie rien et propose un nouvel essai ; le résumé de la
  fiche attend les types des fiches et ne s'affiche pas sans eux ;
- `INCLUDE_TYPE` : les restrictions s'appliquent après toutes les entrées — une entrée posée après le filtre de
  statut ne l'élargit plus ;
- doublons retirés : une seule boucle de pagination, `searchCostumEach` (`searchCostumIds`, `fetchUsagerTypes`) ;
  `formatUsageShare` passe par `utilizationRate` ;
- doc 05 (ligne `usageFilter` du bloc de code du schéma), doc 07 (états d'échec, ordre des entrées), doc 27
  (`value` des graphes, ordre des tranches, valeurs traduites), commentaire de `bandLabel` ; page Méthodologie :
  « non ouvert » = des créneaux, mais aucun de club (scolaires, ou d'usager non précisé).

**Validation** (base locale après l'import de Petite-Île — 204 réponses, dont les 12 nouvelles typées et liées ;
serveur de dev sur 5174) :
- `/observatoire` : 708 équipements, 129 structurants, 9 ouverts aux clubs, 116,3 h clubs / semaine, taux moyen
  0,2 % ; filtres Commune (Petite-Île : 9 équipements, 2 ouverts), Catégorie (129) et Statut (9) ; « Chiffres clés »
  et CSV (708 lignes, nouvelles colonnes) ;
- fiche du gymnase du collège Joseph Suacot : « Occupé 18 h/sem (école 17 h · clubs 1 h) · libre 80 h/sem · taux
  d'occupation 18 % », parts 3 / 14 / 1 %, 73 cases « Libre », pas de bouton « Historique » pour un visiteur ;
- page Équipements : commune sous l'adresse ; Petite-Île 2 ouverts, 0 non ouvert, 7 sans planning, 9 ouverts sur
  l'île — les comptes de l'observatoire ;
- connecté : questionnaire envoyé, réponse d'essai enregistrée (10 champs, auteur) ; le dépôt de fichier échoue en
  local, la route `coform/uploadanswerfile` manquant aussi au module `survey` local (`aabacec5`, 24/03) ; horaire d'un
  créneau modifié puis rétabli (12:00 → 12:15 → 12:00) : 2 entrées
  `answerChanges` (« update », étape des créneaux, auteur). La fenêtre « Historique » s'ouvre, traduite, mais sa
  lecture échoue en local : le module `survey` local a 74 commits de retard et n'a pas la route
  `coform/getanswerhistory` (`afaab35a`, 07/05) ;
- Saint-Paul, site témoin : fiche « Salle de danse » et observatoire inchangés ;
- après la revue (30/10, même base) : « Équipements structurants » 129 / 579 en français ET en anglais ; camembert
  du statut aux mêmes couleurs dans les deux langues (`--chart-2`, gris) ; « Exporter CSV » et « Chiffres clés »
  présents une fois le calcul fini ; fiche du gymnase de Suacot inchangée ; `?statut=open` pose la pastille
  « Statut : Ouvert » ; page Méthodologie à jour en français et en anglais ; Saint-Paul, site témoin :
  `config:render` 12 pages, 21/21 sections (annuaire préchargé au rendu serveur par `searchCostumIds`).

**Gates** (30/10, après la revue) :
- tests : 25 fichiers, 364 tests ✅ (`vitest.config.unit.ts`, comme la gate de `mr:review`) — cas ajoutés aux
  tests existants des 10 fichiers modifiés qui en ont un, 4 tests nouveaux (`usage`, `usageFilter`, `useUsageFilter`,
  `useUsagerTypesQuery`), et les tests qui importent les modules touchés ;
- lint ✅ (0 erreur ; 23 avertissements, aucun dans les fichiers du lot) · typecheck ✅ · `php -l` ✅ ;
- `config:validate` ✅ ESS974 11/16 · `audit:config` ✅ 0 constat · `config:render` ✅ 11 pages, 16/16 sections ;
- préflight en lecture seule : 898/903 — les 4 échecs d'environnement et le plafond de `prop-descriptions`
  (71 Ko, §12).

### Review de la MR 114, lot D — nettoyage (2026-10-28)

**Contexte** : les 5 points « Nettoyage » de la note de Thomas, sans changer de résultat sur les données
actuelles. Déjà réglés en route : la phrase du skill (lot B), le doublon `DEFAULT_MAX_ANSWERS` (lot A), les tests
de `useBookingChecks` et `useUpdateSlotHours` (lot C).

**Ce qui change** :
- **Une seule borne ISO** : `isIsoDay` (jour calendaire réel) passe dans `reservations.ts`, et `isoBound` s'en sert
  pour les chevauchements comme pour les heures (`reservationHours`). Une date impossible (un 30 février) est une
  borne ouverte partout : chevauchement présumé, comme une date absente. Aucune date invalide sur 384 en base locale.
- **Doublons** : `JOUR_MS` et `JOURNEE_MINUTES` exportés de `reservations.ts` ; `localIsoDay` passe par `format`
  de date-fns, même date locale.
- **Affichage** : la fiche équipement masque ses 2 indicateurs d'heures après un rafraîchissement en échec, comme
  la fiche organisation ; les KPI en ligne de l'observatoire (`KpiCards`, `inline`) montrent un sablier pendant le
  calcul.
- **Formulaire** : la lecture seule de `SmartCoForm` respecte `hideStepHeaders` ; aucun appelant ne combine les deux
  aujourd'hui.
- **Docs et config** : exemple de la doc 07 sans virgule ; les 21 mentions « non committé » ou « peter-dev » des trois
  docs projet remplacées par leurs commits, vérifiés dans `git log` ; 3 descriptions de props et la JSDoc de
  `slotFilter.label` ; `"unit": "h"` sur les 2 KPI d'heures d'ESS974.

**Validation** (base locale, serveur de dev sur 5174, visiteur) : `/observatoire` affiche « 135 h » et « 7 044 h ».

**Gates** :
- tests : 9 fichiers, 221 tests ✅, dont 10 cas nouveaux — date impossible, sablier (`KpiCards`), lecture seule
  (`SmartCoForm.test.tsx`, d'aboire, Schumann Juda et cael), `slotCheck` et `hideStepHeaders`
  (`CoFormModal.test.tsx`, d'aboire et cael), `useSlotFilter` et `usePeriodFilter` (nouveaux) ;
- lint ✅ (0 erreur, 23 avertissements préexistants) · typecheck ✅ ;
- `config:validate` ✅ ESS974 9/14 · `audit:config` RAS ;
- préflight en lecture seule : 898/903, avec les seuls 4 échecs d'environnement (§12) ; références inchangées.

### Review de la MR 114, lot C — performances (2026-10-27)

**Contexte** : points 3 et 9 de la note de Thomas. Choix de Peterson : le mémo serveur est ajouté, mais une
association ajoutée doit s'afficher au rafraîchissement et au retour sur la page.

**Ce qui change** :
- **Mémo serveur de l'annuaire** (point 3). Le périmètre est découpé : `fetchReservationPerimeter` (toutes les
  réservations, puis leurs équipements du site) et les organisations rattachées au costum. Au rendu serveur, seule
  la première passe par le mémo des facettes (`facetCache`, 5 min par défaut), sous la clé de la liste sans
  `includeCostumOrganizations`.
  - Les organisations du costum sont relues à chaque rendu : une association ajoutée apparaît au rechargement. Au
    retour sur la page, le cache du navigateur la contient déjà (insertion immédiate, puis relecture).
  - Limite : un club hors costum n'entre au rendu serveur qu'au renouvellement du mémo qui suit son premier
    créneau, 5 min au plus. Le navigateur ne passe pas par ce mémo.
- **Contrôles et mémos stables** (point 9). `useBookingChecks`, `useUpdateSlotHours` et `useResolvedDimensions`
  dépendent de la langue (`useTranslation().i18n.language`) au lieu de `t`, que `useT` recrée à chaque rendu
  (idiome de `useAacDetailSections`). Les avertissements en direct ne repartent plus à chaque rendu du parent,
  seulement à la saisie ou au changement de langue. Le refus d'enregistrer garde son contrôle sur des réservations
  relues. `useT` n'est pas touché.
- Doc 07 (annuaire, mémo des facettes, contrôles), en-têtes de `facetCache.ts` et du préchargement.

**Validation** (base locale, serveur de dev sur 5174) :
- **annuaire `/annuaire`, visiteur** : sans le mémo (`SSR_FACET_CACHE_TTL_MS=0`, le comportement d'avant), chaque
  rendu prend 11,4 à 11,7 s, dont 11 s de chargement des données. Avec le mémo, 0,85 à 0,98 s une fois l'entrée
  remplie. Les 23 organisations et 7 équipements servis sont identiques dans les deux cas ;
- **« Modifier l'horaire », admin, sans enregistrer** : l'avertissement suit la saisie. Une fin à 6 h affiche
  « L'heure de fin doit suivre l'heure de début. » ; une fin corrigée l'efface et le contrôle relancé signale un
  chevauchement déjà présent en base (samedi 14 h, Salle de danse, AD2S et TWIRL CLUB OUEST 974) ;
- le formulaire d'ajout s'ouvre depuis une case libre, avec ses champs.

**Gates** :
- tests : 5 fichiers, 25 tests ✅, dont 15 cas nouveaux (`useBookingChecks`, `useUpdateSlotHours` et
  `useResolvedDimensions` testés pour la première fois). Contre-épreuve : sans le mémo, ou avec `t` remis en
  dépendance, les tests du mémo et de l'identité échouent ;
- lint ✅ (0 erreur, 23 avertissements préexistants) · typecheck ✅ ;
- préflight en lecture seule : 898/903, avec les seuls 4 échecs d'environnement (§12).

### Review de la MR 114, lot B — sites en ligne (2026-10-27)

**Contexte** : points 4, 6, 7 et 8 de la note de Thomas, selon les choix de Peterson.
- La fiche de sport-santé-bien-être ne doit pas bouger.
- La semaine type du tableau de bord et le réglage `periods` de Saint-Paul sont à annoncer.
- Un club créé depuis le formulaire doit porter l'étiquette.

**Ce qui change** :
- **Fiche équipement en option, `preview.equipmentDetails`** (point 4). Sans l'option, `PreviewPoiAmenities` rend
  la fiche de main : « Catégorie » sur `equip_type_name`, sport en texte, rangée « Partenariat », ni SIRET ni UAI.
  - L'option est posée sur les 4 aperçus poi-amenities des 3 sites d'équipements (liste, observatoire, table Data,
    palette) et sur la fenêtre des doublons (slot écrit en dur). Ces sites gardent leur fiche du lot 2.
  - Sport-santé, qui ne la pose pas, retrouve exactement main, avec la traduction « Partenariat » rétablie.
  - La colonne de droite de la fiche organisation reprend aussi la classe de main hors `placement: "column"`.
  - Doc 05, doc 07 (dont sa table des champs, encore fausse sur `partenariat`), `prop-descriptions` et skill sont
    à jour.
- **Club créé depuis le formulaire de réservation** (point 8) : `coform.finderAddNew` déclare le formulaire
  `ess974-association` pour la seule question « club usager »
  (`finderequipementsSportifs974872026_1619_0n0a7usagerorga1k9z`). Le club créé porterait l'étiquette et le
  rattachement à ESS974. Les autres finders d'organisations gardent le formulaire standard.
  - Aucun effet visible aujourd'hui : le bouton « Ajouter » de cette question est désactivé en base (`addNew:
    false`, §13).
- **Annonces** (points 6 et 7) dans les docs d'[Équipements sportifs](equipements-sportifs.md) et de
  [Saint-Paul](saint-paul-sport.md) : la semaine type du tableau de bord d'installation, et l'effet de `periods`
  sur Saint-Paul (réglage non demandé, posé par cohérence).
- **Skill** : la phrase du patron « ajouter une association » dit que `profileAdd: false` garde le formulaire
  standard dans l'« Ajouter » des profils, et que c'est `addButton.adminOnly` qui réserve l'ajout aux admins. Cela
  règle par avance un point de nettoyage de Thomas.

**Validation** (base locale, serveur de dev sur 5174, visiteur, aucune écriture) :
- **ESS974** : la fiche « Salle de danse » ouverte depuis la liste, puis depuis la table Data, montre « Type
  d'équipement », « Catégorie », « Type de particularité », SIRET et UAI, sans « Partenariat » ;
- **sport-santé-bien-être** (même serveur, relancé le temps du contrôle sur sa config) : la fiche « Boulodrome »
  montre « Catégorie : Terrain de pétanque », le sport en texte et « Partenariat : Complexe sportif, Etablissement
  scolaire », sans type, particularité, SIRET ni UAI. C'est la fiche de main ;
- **résolution de la déclaration** : la question « club usager » ouvre `add-ess974-association`, tout autre finder
  d'organisations `add-organization`.

**Gates** :
- tests : `PreviewPoiAmenities.test.tsx` (nouveau, 5 cas, avec et sans l'option) et `PreviewStructure.test.tsx`
  (Nicolas, lancé avec l'accord de Peterson) ✅ ;
- lint ✅ (0 erreur, 23 avertissements préexistants, aucun dans les fichiers du lot) · typecheck ✅ ;
- `config:validate` ✅ ESS974 9/14, Équipements sportifs 8/14, Saint-Paul 12/21 · `audit:config` RAS sur les 3 ;
  config de sport-santé inchangée ;
- références du préflight vérifiées écart par écart :
  - `__effective__` d'ESS974 : une seule ligne, la question « club usager », resynchronisée ;
  - les photos d'Équipements sportifs et de Saint-Paul ne bougent pas ;
  - l'exemple `data-observatory` du skill, extrait de Saint-Paul : seul écart `equipmentDetails`, resynchronisé
    avec l'accord de Peterson ;
- préflight en lecture seule : 898/903, avec les seuls 4 échecs d'environnement (§12).

### Review de la MR 114, lot A — sûreté des créneaux (2026-10-27)

**Contexte** : la note de Thomas sur la MR 114 (`ess974` → `main`, relue au commit `5f66f905`) n'a rien de
bloquant. Peterson a demandé de corriger tous ses points, en 4 lots validés un par un (plan
`plan-ess974-mr114-corrections-review-thomas.md`). Ce lot traite les points 1, 2 et 5.

**Ce qui change** :
- **« Modifier l'horaire »** : avant d'écrire, la garde vérifie aussi la PÉRIODE du créneau relu (`isSameSlot`).
  Deux cycles jumeaux (même jour, mêmes heures, périodes différentes) ne se confondent plus si le tableau des
  créneaux change entre l'ouverture de la fenêtre et l'enregistrement.
- **Fiche équipement et contrôles d'enregistrement** : ils lisent toutes les réservations d'un équipement, jusqu'à
  5 000, au lieu de 200 au plus. Ils ne tiennent plus compte de `maxAnswers`, qui ne borne plus que la fiche
  association. Au-delà de 200 réponses, un doublon pouvait s'enregistrer sans avertissement.
- **Fiche association** : le bouton « Ajouter un créneau » n'apparaît jamais à un visiteur déconnecté, même avec
  `adminOnly: false` — remplacé le 30/10 : il s'affiche et ouvre la connexion, comme sur la fiche équipement
  (seconde note de Thomas, §9). Aucune config ne pose ce réglage aujourd'hui.

**À savoir** : rien ne change à l'écran avec les données actuelles. En base locale, un équipement d'ESS974 a au
plus 18 réservations.

**Validation** (base locale `prod201026`, serveur de dev sur 5174, Chrome sans fenêtre, aucune écriture en base) :
- **préalable** : le compte de test a été refait admin d'ESS974. Réappliquer le dump retire ce lien, et le rôle de
  super-admin ne suffit pas, car l'ajout de créneaux lit le lien d'admin de l'entité ;
- **fiche « Salle de danse », en admin** :
  - 69 cases libres cliquables ;
  - dans le détail d'AD2S, le bouton « Ajouter un créneau » et 3 crayons ;
  - « Modifier l'horaire » affiche l'avertissement en direct (fin avant début), et la fenêtre se ferme sans
    enregistrer ;
- **fiche de l'association KAFLOW 974** : 1 bouton « Ajouter un créneau » en admin, 0 en visiteur déconnecté.

**Gates** :
- tests : 6 fichiers, 139 tests ✅, dont 2 cas nouveaux (cycle jumeau refusé, lecture au-delà de 200 réponses) ;
- lint ✅ (0 erreur, 23 avertissements préexistants) · typecheck ✅ ;
- préflight en lecture seule : 897/902, avec les seuls 4 échecs d'environnement (§12).

### Correction — filtre Commune de l'observatoire (2026-10-26)

**Constat**, pendant les captures du guide utilisateur : dans l'observatoire, les 5 communes à deux codes postaux ne
se sélectionnaient pas. Ce sont Le Tampon, Saint-Benoît, Saint-Denis, Saint-Louis et Saint-Paul. Le filtre restait sur
« Tous » et les chiffres ne bougeaient pas. C'est une régression du lot 9 : ses vérifications avaient compté les
options sans en sélectionner aucune.

**Cause** : depuis `valueMapFrom` (lot 9), le filtre de l'observatoire prend le libellé de l'option pour valeur. Or il
joint les valeurs choisies par des virgules (`MultiCheckboxField` de `search/components/filterFields.tsx`,
`observatoire/dashboard.ts`). « Saint-Paul (97411, 97434) » était donc coupé en deux morceaux qui ne correspondaient à
aucune option.

**Ce qui change**, en config seule, comme pour « Type d'utilisateur » le 15/10 :
- les 5 libellés de `poi-postalCode` s'écrivent sans virgule, par exemple « Saint-Paul (97411 / 97434) », en français
  et en anglais ;
- les identifiants (`saint-paul`…) et les codes interrogés ne changent pas : les liens existants
  (`?poi-postalCode=saint-paul`) restent valables ;
- la règle est écrite là où `valueMapFrom` est décrit : [doc/27](../doc/27-module-observatoire.md), skill
  `config-assistant` et `prop-descriptions`.

**À savoir** :
- seul ESS974 déclare `valueMapFrom` ;
- aucune autre valeur des filtres de l'observatoire ne contient de virgule. Les sports en contiennent (`aps_name`), mais
  la dimension `list` les découpe un par un.

**Validation** (base locale `prod201026`, Chrome sans fenêtre, visiteur anonyme, aucune écriture) :
- **observatoire** :
  - 0 option à virgule parmi les 23 communes (24 entrées avec « Tous ») ;
  - chaque commune se sélectionne et donne le compte de la base, avec 1 commune : Saint-Benoît 37, Saint-Denis 108,
    Saint-Louis 49, Saint-Paul 89, Le Tampon 85 ;
  - une fois décochée, on revient à 703 ;
  - Saint-Paul et Saint-Denis ensemble : 197 équipements, 2 communes, « 2 sélectionnés » ;
  - Saint-Paul seule : 135 h/sem et 7 044 h cumulées ;
- **page Équipements** : « Saint-Paul (97411 / 97434) » donne 89 équipements, URL `?poi-postalCode=saint-paul` ;
- **page Data** : même sélection, 89 équipements ;
- **non testé** : le clic sur une barre de graphique (sélection, drill-down), ici comme dans la vue observatoire de la
  page Équipements.

**Gates** :
- `config:validate` ✅ ESS974 (9 pages, 14 sections) · `audit:config` ESS974 RAS ;
- lint ✅ · typecheck ✅ (`prop-descriptions.ts`) ;
- préflight en lecture seule : 897/902, avec les seuls 4 échecs d'environnement (§12). Un premier passage avait relevé
  la description de `valueMapFrom` trop longue (294 caractères pour 220 au plus) ; elle est raccourcie.

### Fusion de `main` et vérification des lots 8 à 11 (2026-10-26)

**Ce qui change** : Peterson a fusionné `main` (91 commits) dans `ess974` (merge `7dac007a`), puis réappliqué le
travail des lots 8 à 11, alors non committé (committé depuis : `d66c426e`, `e0afde8d`, `4de0553f`, `56d4edd5`, fichiers communs `ef67807c`). Les conflits sont réglés en gardant les deux côtés :
- **merge** (5 fichiers) :
  - `SmartCoForm` garde `beforeSubmit` et `slotPeriods` (lot 7) avec `submitButtonText` et `hideBanner` (`main`).
    Son enveloppe `withFormContext` pose les catalogues, puis les discussions des questions (`main`), puis la
    période des créneaux ;
  - les tests de `SmartCoForm` et de `CoFormReadOnly` gardent les cas des deux côtés ;
  - la doc 21 garde les deux contextes et les deux paragraphes ;
  - `config.prod.equipements-Sportifs.json` garde la mise en forme de `main` avec `inst_siret` et `inst_uai`
    (lot 2) ;
- **travail réappliqué** (3 fichiers) :
  - `SmartCoForm` et `CoFormModal` portent aussi `slotCheck` et `hideStepHeaders` ;
  - l'enveloppe ajoute le contrôle en direct des créneaux au plus près du formulaire ;
  - la doc 21 range `TimeSlotCheckContext.ts` et place le paragraphe `slotCheck` après `beforeSubmit`.

Contrôles faits pendant la résolution :
- toute ligne ajoutée par l'un ou l'autre côté depuis la base commune est dans le résultat ;
- pour la config, toutes les valeurs changées de chaque côté y sont aussi.

**Conformité** : `fetchResourceReservations` et `resourcesReservations` (lot 8 et ajustements) sont exportés
par `useReservationsQuery.ts` sans être testés dans son `useReservationsQuery.test.ts` (règle `X.ts` ↔
`X.test.ts`). Cinq cas y sont ajoutés :
- le chemin du finder ;
- le cache lu pour l'avertissement en direct ;
- la relecture avant l'enregistrement ;
- plusieurs équipements à la fois ;
- le repli sur le cache quand le réseau manque.

**Validation** sur le code fusionné (base locale `prod201026`, Chrome sans fenêtre) :
- **lot 8** :
  - fiche du Gymnase de vue belle : 29,5 h par semaine, 1 538 h cumulées, périodes affichées ;
  - un clic sur « Badminton » filtre la page (`?sport=badminton`) ;
  - filtre de période et crayon d'horaire sur les deux fiches ;
- **lot 9** :
  - le filtre créneau a quatre listes (heure puis minutes ; minutes 00, 15, 30 et 45, grisées sans heure) ;
  - observatoire : 703 équipements et 23 communes ; le filtre Commune a 24 options, dont « Saint-Paul (97411, 97434) » ;
  - les KPI d'heures affichent le sablier pendant le calcul, puis 383,9 h par semaine et 13 562,7 h cumulées ;
- **ajustements**, mêmes résultats que le 26/10 :
  - grille de 576 px et survol ;
  - avertissement en direct et refus d'enregistrer, à l'ajout comme dans la fenêtre d'horaire ;
  - réservations à gauche sur la fiche association, au-dessus sur téléphone ;
- **Saint-Paul** : même avertissement à l'ajout ;
- **lot 11** : mêmes résultats que dans son entrée ci-dessous. L'association de test a été retirée avec
  sauvegarde.

Les réservations de la base sont identiques, octet pour octet, à leur sauvegarde d'avant les essais.

**Gates** :
- typecheck ✅ ;
- lint ✅ : 0 erreur, et les 23 avertissements du dépôt sont tous hors de nos fichiers ;
- tests ✅ 466/466, sur 31 fichiers : les nôtres, et, avec l'accord de Peterson, ceux des composants coform et
  de `PreviewStructure` ;
- `config:validate` ✅ : équipements, scolaire et Saint-Paul ;
- préflight en lecture seule : 897/902, avec les seuls 4 échecs d'environnement (§12).

### Lot 11 — ajout et modification des associations (2026-10-26)

**Ce qui change** (commit `56d4edd5`, fichiers communs `ef67807c` ; demande de Peterson du 26/10, plan `plan-ess974-lot-11-associations-ajout-modification.md`) :
- **Bouton « Ajouter une association »** dans l'en-tête de l'annuaire, réservé aux admins du site. Ce sont les
  mêmes que pour les créneaux : admins du projet ESS974 et de la DRAJES. Le formulaire a trois onglets :
  - Association : nom, logo, présentations ;
  - Contact : e-mail, téléphone, site ;
  - Adresse.

  Le type « Association » est imposé.
- **Clé ESS974** : le serveur la pose à la création (`source` = `{insertOrign: "costum", key: "ESS974",
  keys: ["ESS974"]}`), sans code, parce que la création passe par le costum du site.
- **Étiquette usager** ajoutée d'office (`usagerEquipementSportif`) : l'association est aussitôt proposée par le
  finder « club usager » du formulaire de réservation, sans quoi elle ne pourrait recevoir aucun créneau.
- **Doublons** : pendant la saisie, les associations étiquetées usager au nom proche sont signalées. Il y en a
  280 en base, dont 185 de Saint-Paul, et 37 seulement dans l'annuaire. Un club existant se réserve, il ne se
  recrée pas.
- **Apparition immédiate** (décision de Peterson) : l'association ajoutée est listée tout de suite, même sans
  créneau.
- **Modification** (décision de Peterson) : l'admin qui ajoute une association en devient l'administrateur. Le
  bouton « Éditer » de sa fiche ouvre le même formulaire. Les 37 associations existantes n'ont ni administrateur
  ni clé ESS974 : elles restent non modifiables depuis le site, ce qui pourra faire l'objet d'un lot suivant.
- **Ajout réservé aux admins** (décision de Peterson) :
  - le menu « Créer » des profils garde le formulaire d'organisation standard ;
  - l'annuaire ne liste que les organisations étiquetées usager.

  Une organisation créée par un inscrit depuis son profil est elle aussi rattachée à ESS974 par le costum du
  site, mais elle n'apparaît pas dans l'annuaire.

**Côté moteur** (cf. [doc/05](../doc/05-schemas-sections.md), [doc/07](../doc/07-module-search.md), [doc/28](../doc/28-module-formengine.md)), inactif
sans configuration — aucun autre site ne change :
- **search** :
  - option `reservationUsers.includeCostumOrganizations` : le périmètre réunit les usagères et les organisations
    rattachées au costum (clé et périmètre testés dans `useReservationUsersQuery.test.ts`) ;
  - helper pur `withCostumOrganizations` (testé) ;
  - pagination `searchCostumIds`, partagée avec la recherche des équipements (testée dans
    `useResourcesInPerimeterQuery.test.ts`) ;
  - hook `useAddCostumOrganization`, branché sur `onCreated` de la modale d'ajout.
- **profil** : option `profileAdd` des formulaires de configuration (`siteCostumAddModal`), testée dans
  `addModals.test.ts` (nouveau).

**Conformité aux règles de Thomas**, signalée par le préflight et corrigée :
- `costumSlug: "ESS974"` est déclaré sur le formulaire (préflight `costum-form-slug`). La création passe alors
  par `me.costum("ESS974")`, résolu en direct, et la clé posée reste `ESS974` (vérifié en base) ;
- l'inventaire des stamps du parc (préflight `stamps`) reçoit la ligne du formulaire, avec sa justification ;
- la route de modification est bornée par la provenance (`sourceKeys` / `reference.costum`, préflight
  `edit-modal-scope`).

**Relecture de conformité** (26/10, à la demande de Peterson), corrigée :
- le nouveau contrat a ses tests, dans les fichiers de tests des hooks modifiés (règle `X.ts` ↔ `X.test.ts`) :
  la clé et le périmètre avec l'option, et `searchCostumIds`. Ces deux fichiers couvraient déjà le code modifié,
  mais n'avaient pas été lancés à la première validation ;
- la doc 05 et la description du schéma citent l'option : la doc 05 suit le schéma ;
- la doc moteur et le commentaire du hook ne citent plus le délai mesuré en local, qui reste ici (« À savoir »).

**À savoir** :
- **Délai de relecture.** En local, la relecture du périmètre prend environ 25 s : les 305 réservations sont
  relues en 3 pages de 7 à 8 s, faute d'index sur `answers` (seul `_id` en a un). L'insertion immédiate le
  rend invisible.
- **Identité du site.** La modification d'une association rattachée part en `element/save` avec
  `costumSlug: ESS974` et l'identité du projet. D'après le code PHP, un autre admin direct du projet est donc
  reconnu par le serveur. Ce n'est pas testé avec un compte non super-admin.
- **Édition ouverte.** Créée sans réglage explicite, l'association reçoit le défaut du SDK,
  `preferences.isOpenEdition: true` (schéma `common253`), comme une organisation créée par le formulaire
  standard, qui ne le règle pas non plus ; le formulaire CAE de Thomas le pose même explicitement. Côté serveur,
  `updateField` et `updatePathValue` acceptent alors la modification par tout utilisateur connecté
  (`Authorisation::canEditItemOrOpenEdition`). Le site ne montre « Éditer » qu'aux admins. Hors du lot, à
  trancher par Peterson.

**Validation** (base locale `prod201026`, Chrome sans fenêtre ; associations de test créées puis supprimées,
sauvegardes dans le scratchpad ; passage complet refait le 26/10 sur le code final, après la relecture de
conformité, avec les mêmes résultats) :
- **Visiteur anonyme** : pas de bouton ; l'annuaire reste à 37 avec le filtre d'étiquette.
- **Admin, ajout** :
  - le bouton est présent ;
  - « JS SALINE » est signalé en doublon pendant la saisie ;
  - la création affiche « Organisation créée avec succès » et l'on reste sur l'annuaire ;
  - le compteur passe de 37 à 38 en 2 s, sans recharger.
- **En base** : `source` `{insertOrign: "costum", key: "ESS974", keys: ["ESS974"]}`, type NGO, étiquette usager,
  compte de test administrateur.
- **Fiche, modification** :
  - « Éditer » ouvre « Modifier l'association » (onglets Association, Contact, Adresse) ;
  - l'enregistrement affiche « Profil mis à jour avec succès » et la fiche est à jour ;
  - la requête `element/save` porte `costumSlug: ESS974` et `costumType: projects` ;
  - en base, seule la présentation change : les champs vides envoyés avec elle (`geo`, `description`,
    `telephone`, `url`…) ne sont pas écrits.
- **Formulaire de réservation** : le finder « Rechercher un club usager » propose l'association. Rien n'est
  enregistré.
- **Profil du compte de test** : « Créer » → « Organisation » ouvre « Créer une organisation », le formulaire
  standard.
- **Nettoyage** :
  - organisations, slugs, activité, actualités et liens d'appartenance sont retirés ;
  - les compteurs sont revenus à l'état initial : 32 369 organisations, 305 réponses, aucun mail en file.

**Gates** (relancés après la relecture de conformité) :
- typecheck ✅ ;
- lint ✅ : 0 erreur, et les 23 avertissements du dépôt sont tous hors du lot ;
- tests ✅ 36/36 : `addModals`, `reservationUsers`, `prefetchReservationUsers`, `useReservationUsersQuery`,
  `useResourcesInPerimeterQuery` ;
- `config:validate` ✅ · `audit:config` RAS ;
- préflight en lecture seule : 893/898, avec les seuls 4 échecs d'environnement (§12). La référence
  `effective-config` d'ESS974 est resynchronisée après vérification de chaque écart.

### Ajustements du lot 8 — contrôle des créneaux en direct (2026-10-26)

**Ce qui change** (commit `4de0553f`, fichiers communs `ef67807c` ; demande de Peterson du 26/10, plan `plan-ess974-ajustements-creneaux-26-10.md`) :
- **Fiche association** : les réservations passent à gauche, dans la colonne large, et la localisation à
  droite. Sur téléphone, les réservations viennent en premier.
- **Fiche équipement** : chaque association rattachée à une fiche porte, dans son détail, un bouton
  « Ajouter un créneau ». L'équipement et l'association y sont pré-remplis et verrouillés, comme depuis la
  fiche de l'association.
- **Contrôle en direct à l'ajout** : dès que les dates de la réservation et l'horaire d'un créneau sont
  saisis, le formulaire indique sous ce créneau s'il est déjà occupé sur la période saisie, par quelle
  association et à quelles dates. Il signale aussi un chevauchement avec un autre créneau du formulaire.
  Le contrôle vaut pour les trois formulaires d'ajout : case libre de la grille, bouton par association,
  fiche association.
- **Contrôle en direct à la modification d'horaire** : même avertissement sous les heures, dès qu'elles
  diffèrent de l'horaire actuel.
- **Blocage** : « Envoyer » et « Enregistrer » restent cliquables, mais un créneau occupé est refusé,
  avertissement lu ou non. Ce contrôle relit les réservations au moment d'enregistrer.
- **Visuel** :
  - les indicateurs d'heures de la fiche équipement sont agrandis ;
  - au survol, les cartes de créneaux passent en gris clair au lieu du jaune de l'accent, sur lequel le
    texte gris ne se lisait plus.
- **Saint-Paul** reçoit les mêmes ajouts, sans changement de config (décision de Peterson du 26/10).
  Aucune autre plateforme n'est touchée.

**Côté moteur** (cf. [doc/07](../doc/07-module-search.md), [doc/21](../doc/21-module-coform.md)) :
- **coform** :
  - option `slotCheck` de `CoFormModal` / `SmartCoForm` ;
  - contexte `TimeSlotCheckContext` et hook `useTimeSlotNotices`, partagés par `DynamicCoForm` et `MultiStepCoForm` ;
  - propriété `TimeSlotsField.notices`.

  Sans `slotCheck`, rien ne change : SSBE, Le Tampon et les autres formulaires ne voient rien.
- **search** :
  - `slotIssues` (pur, testé) dans `lib/reservationBooking.ts` ;
  - hook `useBookingChecks`, qui porte l'avertissement et le contrôle d'enregistrement des trois formulaires d'ajout ;
  - `resourcesReservations` : les réservations en cache de la fiche pour l'avertissement, relues pour l'enregistrement ;
  - `useUpdateSlotHours` porte aussi la fenêtre de modification (`editing`, `submit`, `checkLive`) ; avec
    `SlotHoursDialog.onCheck` ;
  - mise en page `bookedResources.placement: "column"` inversée.
- **observatoire** : `KpiCard` gagne une taille `size="lg"`.

**Relecture de conformité aux règles d'aboire** (demandée par Peterson le 26/10, sur tout le travail non
committé des lots 8, 9 et de ces ajustements) :
- les deux fiches chargeaient le formulaire avec le `lazy` de React. Elles passent au `lazy` de
  `vite-preload` (règle §1), comme les cinq autres appelants de `CoFormModal` ;
- quatre doublons entre les deux fiches sont mis en commun (règle §11) :
  - l'état du filtre de période, dans un hook `usePeriodFilter` ;
  - l'envoi et l'avertissement de la fenêtre d'horaire, dans `useUpdateSlotHours` ;
  - le rafraîchissement après un ajout, dans `useBookingChecks.afterSave`. La fiche équipement ne relisait que
    son propre équipement : elle fait désormais relire aussi les fiches association et le filtre créneau ;
  - la relecture « fraîche » de la fiche équipement, qui passe par `resourcesReservations` ;
- trois commentaires devenus faux sont corrigés (règle §10) : deux sur les clés de cache, qui disaient
  « aucune invalidation », et un qui parlait de la colonne de droite.

L'exemple `data-observatory` de l'assistant est resynchronisé avec l'accord de Peterson. Seule la ligne
`editHours` change.

**À savoir** :
- l'avertissement se calcule sur les réservations en cache de la fiche (5 minutes) ; l'enregistrement les
  relit ;
- il n'y a toujours aucun contrôle côté serveur.

**Validation** (base locale `prod201026`, Chrome sans fenêtre, aucune écriture) :

Fiche du Gymnase de vue belle (JS SALINE y occupe le mercredi de 16 h 30 à 20 h 30, du 17/08/2026 au 13/08/2027) :
- le bouton « Ajouter un créneau pour BADMINTON DE LA SALINE » ouvre le formulaire, équipement et club verrouillés ;
- aucun avertissement tant que la date de fin manque ;
- mercredi 18 h – 19 h, du 02/11 au 18/12 : « Mercredi 18:00 – 19:00 est déjà réservé par JS SALINE (Du 17 août
  2026 au 13 août 2027). » s'affiche sous le créneau ;
- « Envoyer » est refusé et le formulaire reste ouvert ;
- à 10 h – 11 h, l'avertissement disparaît ;
- case libre du mercredi 10 h (début pré-rempli au 26/10), déplacée sur 18 h – 19 h : même avertissement ;
- crayon du lundi 17 h – 19 h de BADMINTON, fin passée à 20 h : « Lundi 17:00 – 20:00 est déjà réservé par
  JS SALINE (…) » en direct, puis « Enregistrer » refusé ; revenu à 19 h, plus rien ;
- grille des indicateurs : 576 px au lieu de 448 ;
- survol d'une carte : fond blanc → gris clair du thème.

Fiche BADMINTON DE LA SALINE :
- réservations à gauche, localisation à droite ;
- en 390 px, réservations au-dessus ;
- ajout sur le Gymnase de vue belle : même avertissement.

Saint-Paul : même scénario d'ajout, même avertissement.

Base inchangée : 304 réponses, aucune créée le 26/10, créneaux de BADMINTON intacts.

Gates :
- tests ✅ 299/299, sur 13 fichiers : réservations, observatoire, et, avec l'accord de Peterson, `TimeSlotsField`,
  `DynamicCoForm`, `MultiStepCoForm`, `SmartCoForm`, `CoFormModal` et `PreviewStructure` ;
- typecheck ✅ · lint ✅ (0 erreur ; les 23 avertissements du dépôt sont tous hors de nos fichiers) ;
- préflight en lecture seule : 888/894 avant la relecture de conformité, puis 889/894 une fois l'exemple de
  l'assistant resynchronisé. Ne restent que les 4 échecs d'environnement (§12) ;
- après la relecture de conformité, nouveau passage au navigateur sur les deux fiches. Le filtre de période
  donne « Aucun créneau sur cette période. » au 01/01/2028, signale une fin avant le début, puis l'effacement
  remet les créneaux. Le crayon et l'ajout donnent les mêmes avertissements et refus qu'avant. La base reste
  inchangée.

### Lot 9 — filtres et observatoire (2026-10-23)

**Ce qui change** (commit `e0afde8d`, fichiers communs `ef67807c` ; plan `plan-ess974-lots-8-9-fiches-creneaux-filtres.md`) :
- **Filtre « Créneau disponible »** : chaque borne horaire se choisit en deux listes, l'heure puis la
  minute (00, 15, 30, 45 seulement). Une minute d'un lien plus ancien reste proposée telle quelle.
- **Observatoire : les 23 communes de la page Équipements.** Plutôt qu'une seconde liste écrite en dur,
  la dimension « Commune » lit désormais les options du filtre des communes de la page Équipements
  (`valueMapFrom`, option générique du moteur). Filtre, KPI « Communes » (28 lieux-dits → 23 communes),
  graphique « Équipements par commune » et recherche affichent les mêmes libellés que la page
  Équipements. C'est aussi le cas pour la vue observatoire de la page Équipements et pour la page Data.
- **Code postal 97434** ajouté à l'option Saint-Paul, désormais « Saint-Paul (97411, 97434) ». C'est le
  code d'un équipement importé de dataES : « Plateau polyvalent 2 », collège Les Aigrettes, La Saline-les-Bains.
  Jusqu'ici, aucune commune ne permettait de le trouver. Il est aussi ajouté à l'EPCI TCO de l'observatoire.
- **KPI d'heures de l'observatoire** : un sablier s'affiche pendant le chargement des réservations, qui
  prend plusieurs secondes, à la place de « — ».

**Côté moteur** (cf. [doc/27](../doc/27-module-observatoire.md), [doc/07](../doc/07-module-search.md)) :
- clé de dimension `valueMapFrom` (`withFilterValueMaps`, pur, testé ; hook `useResolvedDimensions`) ;
- `KpiCard` extraite dans son propre fichier, avec un état `loading` ;
- helpers `SLOT_HOURS`, `SLOT_QUARTERS`, `splitTime`, `joinTime`, `minuteOptions` dans `lib/slotFilter.ts`, testés.

**À savoir** : les listes de communes et de sports restent des listes de configuration. Un nouveau code
postal n'y entre pas tout seul ; il apparaît brut dans l'observatoire, sans erreur, ce qui rend l'oubli
visible.

**Validation** (base locale `prod201026`, Chrome sans fenêtre) :
- filtre créneau : 4 listes (heure et minute pour chaque borne), minute grisée sans heure, minutes
  « 00, 15, 30, 45 » ; 14 h 45–17 h appliqué donne `?creneau=_14h45-17h00` ;
- observatoire chargé en entier (703 équipements) : KPI Communes = 23, filtre « Commune » = « Tous » + 23
  communes aux libellés de la page Équipements, dont « Saint-Paul (97411, 97434) » ;
- sablier visible sur les deux KPI d'heures pendant un chargement retardé exprès ;
- valeurs une fois chargées : 376,9 h/semaine, 13 499,7 h cumulées ;
- tests ✅ (lots 8 et 9 : 10 fichiers, 208 cas) · typecheck ✅ · lint ✅ (0 erreur, aucun avertissement
  sur les fichiers touchés) · `config:validate` ✅.

### Lot 8 — fiches et créneaux (2026-10-23)

**Ce qui change** (commit `d66c426e`, fichiers communs `ef67807c`), demandes de Peterson du 23/10 et vérification face à l'import
« une réservation par période » (option B, communecter-php74) :

- **Fiche équipement** :
  - chaque sport pratiqué est cliquable et filtre la liste, comme le type et la catégorie. Un filtre
    « Sport pratiqué » rejoint la page Équipements : 50 sports tirés des 703 équipements, comparaison par
    jeton. Un sport absent de la liste reste du texte, par exemple celui de la piscine Michel-Debré, qui
    n'est pas dans le périmètre scolaire ;
  - le volume horaire s'affiche en deux indicateurs bien visibles : heures / semaine et heures cumulées ;
  - sous chaque association, même repliée, ses périodes s'affichent (« Du 19 août 2026 au 5 nov. 2026 ·
    Du 9 nov. 2026 au 18 févr. 2027 · … »).
- **Grille des créneaux** :
  - une plage continue ne fait plus qu'une carte. Un créneau de 7 h 35 à 15 h 10 était répété dans les 9
    rangées d'une heure qu'il recouvre ; il occupe désormais une seule cellule ;
  - les créneaux d'un même club qui se suivent sans interruption (même activité, même période) sont
    fusionnés en une carte ;
  - les autres jours ne bougent pas ;
  - chaque carte porte la période de son créneau (« 19/08/2026 → 06/11/2026 »).
- **Modifier l'horaire d'un créneau** : un crayon sur chaque créneau, dans le détail d'une association sur
  la fiche équipement et dans la liste d'un équipement sur la fiche association. Seules les heures se
  modifient, ni le jour ni la période. Le contrôle refuse une fin avant le début, un chevauchement avec un
  autre créneau de la même réservation ou avec un autre club sur une période commune. L'occupant est nommé.
- **Fiche association** :
  - localisation à gauche, équipements réservés à droite (`bookedResources.placement: "column"`) ;
  - deux indicateurs d'heures au-dessus de la liste ;
  - même filtre « du … au … » que la fiche équipement (défaut : en cours ou à venir) ;
  - un bouton « Ajouter un créneau » sur chaque équipement : formulaire pré-rempli, équipement et
    association verrouillés, même contrôle des chevauchements.
- **Formulaire de réservation** :
  - plus de mention « Étape 1 » ;
  - « Type usager » et « Président » sont masqués dès qu'une association est choisie. C'est une règle
    d'affichage conditionnel posée dans la définition du formulaire, et non du code : elle vaut aussi pour
    Saint-Paul et pour communecter.org. Elle est écrite en base locale et reste à poser en production (§13) —
    posée le 30/10 (entrée « Mise en production des données »).
- **Conséquences de l'option B** (décisions de Peterson du 23/10) :
  - le total « par semaine » se lit au jour de référence : les créneaux actifs aujourd'hui, ou au début de la
    période choisie, sinon la prochaine semaine réservée. Additionner tout ce qui était en cours ou à venir
    comptait chaque trimestre : à la piscine Michel-Debré, 128,6 h/sem affichées pour 47,6 h réelles.
    Le cumul est inchangé ;
  - la saisie d'une période par créneau, ajoutée au lot 7, est retirée du formulaire du site : une
    réservation correspond à une période. Les créneaux déjà datés restent lus ;
  - le tableau « installation » calcule désormais son taux d'occupation sur la même semaine type, et plus
    sur toutes les saisons ensemble.

**Côté moteur** (cf. [doc/07](../doc/07-module-search.md), [doc/21](../doc/21-module-coform.md)) :
- options `reservations.booking.editHours` et `bookedResources.placement` ;
- `booking` et `periods` lus aussi sur le bloc `reservations` de l'annuaire ;
- prop `hideStepHeaders` du formulaire générique ;
- helpers purs et testés dans `lib/reservations.ts`, `reservationHours.ts`, `reservationBooking.ts`,
  `reservationPrefill.ts` et `reservationPeriod.ts` ;
- écriture d'un créneau par `updateField` sur le seul élément du tableau (`useUpdateSlotHours`).

Aucune modification de l'API client ni du backend.

**Prérequis données en production** (§13) : poser la règle d'affichage conditionnel et décocher « Une
réponse par personne » — faits tous deux au 30/10 (entrée « Mise en production des données »).

**À savoir** :
- le contrôle des chevauchements reste côté site, sans contrôle serveur ;
- une modification d'horaire ne porte que sur la réservation de SA période : un horaire changé pour l'année
  se modifie trimestre par trimestre ;
- la plateforme n'écrit pas d'historique (`answerChanges`) pour une modification d'horaire, seulement
  pour un ajout ;
- droit de modifier : `Answer::canEdit`, soit les admins du contexte de la réponse (DRAJES ES974, dont
  Tibor) et le super-admin. Ce droit a été lu dans le code, pas éprouvé avec un compte admin ordinaire ;
- le formulaire d'édition complet d'un équipement fera l'objet d'un lot séparé, après la demande backend (§13).

**Validation** (base locale `prod201026`, Chrome sans fenêtre). Écritures locales préalables, avec
sauvegarde :
- règle d'affichage conditionnel ;
- `oneAnswerPerPers` à false ;
- compte de test admin du projet `ESS974`.

Piscine Michel-Debré :
- indicateurs 47,6 h/sem et 1 879,3 h cumulées ; 47,6 h est la valeur recalculée en base pour la semaine en
  cours ;
- périodes sous chaque association ;
- 9 cellules fusionnées, aucune carte répétée dans une colonne ;
- périodes sur les cartes.

Salle de tennis de table :
- le Collège Mille Roches occupe une seule carte de 8 h à 16 h par jour (8 rangées) ;
- un clic sur « Tennis de table » ajoute `?sport=tennis-de-table`.

Fiche BADMINTON DE LA SALINE (association à droite de la localisation, indicateurs 4 h/sem) :
- formulaire d'ajout sans « Étape 1 », sans Type usager ni Président, avec 2 champs date seulement ;
- refus attendu : « Mercredi 18:00 – 19:00 est déjà réservé par JS SALINE (Du 17 août 2026 au 13 août 2027) » ;
- un créneau de test le mercredi de 10 h à 11 h est enregistré ;
- modification de l'horaire : refus d'une fin avant le début, puis 10 h–11 h 30 enregistré (« Horaire modifié. ») ;
- la réservation de test est ensuite supprimée de la base locale, avec sa ligne d'historique (sauvegardes
  dans le scratchpad).

Fiche équipement, compte admin :
- 14 crayons ;
- formulaire de réservation sans « Étape 1 », avec Type usager et Président visibles tant qu'aucune
  association n'est choisie.

Saint-Paul :
- cellules fusionnées, périodes sous les clubs, crayons ;
- fiche association avec filtre et bouton d'ajout ;
- pas d'indicateurs d'heures, option absente.

Gates :
- tests ✅ 208/208 (10 fichiers, réservations et observatoire) · typecheck ✅ · lint ✅ (0 erreur) ;
- `config:validate` ✅ ESS974 (9 pages, 14 sections), Saint-Paul (12 pages, 21 sections) et parent ;
- préflight 887/894 en lecture seule : les 4 échecs d'environnement (§12), plus l'exemple `data-observatory`
  de l'assistant, dont la seule dérive est `editHours` sur Saint-Paul. Sa resynchronisation, acte conscient,
  attend l'accord de Peterson.

### Conformité aux règles d'aboire — suite du préflight (2026-10-23)

Le préflight du 23/10 a relevé un vrai écart du lot 3. Il a été lancé sans écriture ni réseau, avec
l'accord de Peterson. Le préchargement SSR du périmètre « organisations usagères »
(`prefetch/prefetchReservationUsers.ts`) appelait `initApi()` lui-même. Le garde-fou
`ssr-init-api-unique` d'aboire (15/10) l'interdit : chaque init directe recrée un client API et refait
la résolution du porteur à chaque page servie. Le préchargement passe désormais par l'init de la requête
(`ensureInitApi(queryClient)`, partagée avec entry-server et les autres loaders) ; un test est ajouté
dans `prefetch/__tests__/`. Dans la même passe :
- un test est ajouté à `lib/reservationPeriod.ts`, helper pur sans test depuis le 23/09 (§9 des bonnes
  pratiques), dont le cas « date seule lue à minuit local » ;
- les fixtures `effective-config` des 3 sites équipements sont resynchronisées. Leurs écarts, tous
  voulus, viennent des lots 3 à 6 : `inst_siret`/`inst_uai`, `equip_numero`, page `/annuaire` ;
  `periods` n'y est pas projeté ;
- l'exemple `data-observatory` de l'assistant config est resynchronisé lui aussi.

**Validation** :
- préflight ✅ 889/894. Restent les 4 échecs d'environnement (§12) ; le test réseau est écarté ;
- tests ✅ 28/28 (préchargements, période, périmètre usagers) ;
- typecheck ✅ · lint ✅ (0 erreur) · `config:validate` ✅ sur les 3 configs équipements.

### Lot 7 — ajout de créneaux par période (2026-10-23)

**Ce qui change** (commit `97e5699c`, fichiers communs `35df7f94`) : les admins ajoutent des créneaux depuis la fiche équipement, et un
créneau ne bloque plus que SA période.

- **Filtre « du … au … »** dans la section Réservations de la fiche : ne restent que les créneaux dont
  la période recouvre l'intervalle. Sans date, les créneaux en cours ou à venir (décision de Peterson,
  la règle du filtre « Créneau disponible » et des heures). La liste des clubs, le nombre de créneaux,
  les heures et la grille suivent.
- **Prise de réservation** (grille horaire, cases « + ») activée sur les 4 points d'entrée de la fiche
  (Équipements, Observatoire, Data, palette de recherche), réservée aux admins du site (ceux du projet
  `ESS974` et, par la hiérarchie, ceux de DRAJES ES974). Une case n'est occupée que par un créneau de la
  période choisie : un créneau d'août à septembre ne bloque plus octobre à décembre. Le formulaire
  s'ouvre avec Date début / Date fin pré-remplies (la période choisie ; sans date, Date début =
  aujourd'hui).
- **Période propre à chaque créneau** (décision de Peterson du 23/10 : une réservation par saison,
  chaque créneau porte sa période — contrat partagé avec l'import des créneaux des communes,
  communecter-php74, plan `import-creneaux-ess974-communes.md` § 5.5) : dans le formulaire, chaque
  créneau reçoit deux dates facultatives (vides = toute la réservation) ; elle s'affiche à côté du
  créneau sur les fiches équipement et association quand elle diffère de celle de la réservation ;
  conflits, filtre « Créneau disponible » et heures la prennent en compte partout.
- **Enregistrement refusé** (formulaire laissé ouvert, message clair) : sans Date début et Date fin,
  ou fin avant début ; période d'un créneau à l'envers ou hors de la réservation ; deux créneaux du
  formulaire qui se chevauchent ; créneau qui chevauche un créneau déjà enregistré sur l'équipement
  (même jour, heures sécantes, périodes communes — l'occupant et sa période sont nommés).

**Côté moteur** (cf. [doc/07](../doc/07-module-search.md), « Périodes — `reservations.periods` », et
[doc/21](../doc/21-module-coform.md)) : option `reservations.periods` (opt-in, exige les champs de
dates) ; lecture de la période par créneau (`slotPeriod`) pour tous les sites ; logique de la prise de
réservation dans `lib/reservationBooking.ts` (testée) ; deux options facultatives du formulaire générique,
`beforeSubmit` et `slotPeriods`, inactives par défaut — les formulaires de créneaux de SSBE (424
réponses) et du Tampon (65), qui partagent le champ, ne changent pas. Aucune modification de l'API
client ni du backend.

**Prérequis données** : le formulaire « Formulaire créneaux E.S. » doit accepter plusieurs réponses par
personne. Avec `oneAnswerPerPers: true` (valeur du dump de production du 20/10), le serveur refuse
toute nouvelle réservation à un compte qui en a déjà une (« Vous avez déjà soumis une réponse à ce
formulaire »), alors que la fenêtre s'ouvre normalement. Décoché en local le 23/10 (avec le compte de
test rendu admin du projet `ESS974`) ; à faire en production (§13) — décoché en production, constaté le 30/10
(entrée « Mise en production des données »).

**À savoir** : aucun contrôle serveur des chevauchements — deux admins qui enregistrent au même
instant peuvent encore se chevaucher (fenêtre réduite par les relectures). Le formulaire PHP de
communecter.org efface encore la période d'un créneau modifié : chantier d'import (décision de Peterson).
Saint-Paul reçoit la même gestion des périodes (décision de Peterson, cf. son §9).

**Validation** (base locale `prod201026`, Chrome sans fenêtre, fiche « Salle EPS / expression
corporelle ») : par défaut, 5 clubs de la saison en cours et le mardi 19 h–20 h libre (Karaté Club Léo
l'occupait la saison passée) ; période du 01/03 au 30/06/2026 : 6 clubs, case occupée par Karaté Club
Léo ; formulaire ouvert avec Date début = 23/10/2026 et les dates par créneau ; enregistrement refusé
sans date de fin, puis « Mardi 19:00 – 21:00 est déjà réservé par UNIVERS METISS (Du 18 août 2026 au
10 août 2027) », puis réservation 19 h–20 h enregistrée (dates et créneau au format des réponses
importées) et case devenue occupée ; cette réponse de test a été supprimée ensuite de la base locale.
Filtre lisible en 1440 et 390 px, sans défilement horizontal ;
message « La date de fin doit suivre la date de début » sur une saisie inversée. Tests ✅ 227/227
(13 fichiers des réservations, fiches et observatoire) et ✅ 289/289 (6 fichiers du module formulaire,
dont 16 cas ajoutés ; tests de Juda, Cael et Thomas lancés avec l'accord de Peterson) · typecheck ✅ · lint ✅ (0 erreur, aucun avertissement sur les fichiers touchés) ·
`config:validate` ✅ (9 pages, 14 sections) · `audit:config` RAS. Préflight et fixtures
`effective-config` repassés le même jour (entrée « Conformité » ci-dessus).

### Lot 6 — volume horaire des réservations (2026-10-20)

**Ce qui change** (commit `cb978210`, fichiers communs `35df7f94`) : le volume horaire réservé s'affiche en deux valeurs — **par
semaine** (somme des durées des créneaux hebdomadaires) et **cumulé** (chaque créneau multiplié par le
nombre de fois où son jour tombe réellement dans la période de la réservation, bornes incluses) :

- fiche **association** (`/annuaire`) : le total de l'association sur les équipements listés, puis
  celui de chaque équipement ;
- fiche **équipement** : le total de l'équipement sous le titre « Réservations », puis celui de chaque
  association, sur une ligne sous sa rangée ;
- **observatoire** (`/observatoire`) : deux cartes, « Heures réservées / semaine » et « Heures
  réservées cumulées », recalculées sur les équipements affichés (filtres, recherche, sélection).

**Règle tranchée par Peterson (20/10)** : seules comptent les réservations **en cours ou à venir** —
celle du filtre « Créneau disponible » (lot 5). Deux saisons coexistent en base (janv.–août 2026,
terminée ; août 2026–août 2027, en cours) : compter la saison passée doublerait l'hebdomadaire d'un
club qui a reconduit ses créneaux (277,9 h au lieu de 135). Deux cartes plutôt qu'une seule à deux
valeurs (Peterson).

- **Moteur** (opt-in, cf. [doc/07](../doc/07-module-search.md), « Volume horaire », et
  [doc/27](../doc/27-module-observatoire.md), « KPI `reservationHours` ») : `reservations.hours`,
  `bookedResources.hours` et le KPI `reservationHours` (`period`). Logique pure dans
  `lib/reservationHours.ts`, testée ; arrondi au dixième d'heure. Le KPI lit les réservations du
  formulaire de la fiche de la page (`rowAction.preview.reservations`), chargées seulement s'il est
  déclaré, par la requête du filtre créneau. Aucune modification de l'API client ni du backend.
- **Config** : `hours: true` sur les 4 blocs de fiche équipement (Équipements, Observatoire, Data,
  palette de recherche) et sur `bookedResources` de l'Annuaire ; 2 KPI ajoutés à `/observatoire`.
- **5 cartes par ligne** (Peterson, 21/10) : les 9 KPI de `/observatoire` se répartissent 5 + 4 dès
  1024 px — option moteur `kpiColumns` (3 à 6, opt-in, section `data-observatory` seule), posée sur
  cette page uniquement ; la vue observatoire intégrée à la page Équipements garde la grille
  automatique. Sans l'option, la grille se remplissait seule et laissait la 9ᵉ carte seule sur sa
  ligne en pleine largeur.

**À savoir** : le temps « effectivement utilisé » du cahier des charges n'est pas mesurable — le champ
« Valide » vaut « Non » sur toutes les réservations (non filtré, décision antérieure). **Tranché par
Peterson (21/10)** : on affiche le seul temps OCCUPÉ PAR LES RÉSERVATIONS — ce que fait le lot. Ni
jours fériés ni vacances ne sont déduits du cumul (aucune donnée) ; deux réservations qui se
chevauchent s'additionnent, le total restant la somme des lignes. Le nombre de créneaux affiché à côté
compte toutes les réservations listées, saison passée comprise ; les heures, non. À 1024 px, la
valeur « 174 / 534 » (Intérieur) frôle son icône — même largeur de carte qu'avec la grille
automatique, donc préexistant.

**Régressions à revalider** : fiches et observatoire sont partagés ; sans l'option, ils rendent le
même balisage (ajouts conditionnels uniquement) — vérifié sur Saint-Paul : fiches équipement et
association rendues sans heures, observatoire sans carte d'heures, aucune erreur.

**Validation** (base `prod230926`, Chrome sans fenêtre), contre un calcul indépendant en base — 26
réservations scolaires en cours ou à venir : observatoire sans filtre 135 h/sem · 7 044 h ; nature
« Découvert » 8,5 · 442 ; type « Salle multisports (gymnase) » 73,3 · 3 817 ; fiche « Salle de
danse » total 27,5 h/sem · 1 440 h, AD2S 5,5 · 288, TWIRL CLUB OUEST 974 6 · 318, EKOP REUNION
1,8 · 91 ; fiche « Centre étude karaté Saline » total 4,8 · 247, Salle de danse 3,5 · 182, Salle EPS
1,3 · 65 ; mobile : lignes d'heures entières, pas de défilement horizontal de la page. Tests unitaires
✅ 155/155 (6 fichiers) · typecheck ✅ · lint ✅ · knip : rien sur le lot · `config:validate` ✅
(9 pages, 14 sections) · `audit:config` ESS974 RAS. Préflight et fixtures `effective-config` à
repasser avec l'acquittement en attente. Grille des KPI (21/10) : 5 + 4 à 1440 et 1024 px, 3 + 3 + 3
à 800 px, 2 par ligne à 390 px, aucun défilement horizontal ni erreur ; Saint-Paul (sans l'option) :
classes de la grille inchangées, 7 cartes sur une ligne. Tests ✅ 40/40 (`dashboard.test.ts`, cas
`kpiColumns` compris) · typecheck ✅ · lint ✅ · `config:validate` ✅.

### Lot 5 — filtre « Créneau disponible » (2026-10-20)

**Ce qui change** (commit `ed279c6b`, fichiers communs `35df7f94`) : le bandeau de `/equipements-sportifs` reçoit un filtre de
disponibilité, `slotFilter` (param `?creneau=`), à la suite des 8 dropdowns. Une réservation étant un
créneau **hebdomadaire** valable sur une période, on y cherche comme on réserve : une **plage
horaire** (critère principal), des **jours de la semaine** et, au besoin, une **période** — « chaque
lundi et chaque jeudi de 15 h à 18 h, du 17/08/2026 au 12/08/2027 ». **Règles tranchées par Peterson
(20/10)**, qui remplacent le jour même, à sa demande, une première version à jour daté : plusieurs
jours → libre **chacun** d'eux, aucun jour → les 7 ; début seul → jusqu'à 22 h, fin seule → depuis
8 h (amplitude déclarée), aucune heure → toute la journée ; période facultative qui, sans début, part
d'aujourd'hui — une réservation **terminée** ne bloque plus, une réservation **à venir** bloque déjà ;
une période de moins d'une semaine ne garde que ses jours ; un équipement **sans réservation
enregistrée est disponible** — le filtre ne retire que les occupés.

- **Moteur** (opt-in, cf. [doc/07](../doc/07-module-search.md), « Filtre créneau ») : occupé = une
  réservation du formulaire dont un créneau chevauche la plage l'un des jours cherchés et dont la
  période recouvre celle de la recherche — la détection de conflit de la prise de réservation,
  réutilisée. Les occupés partent en `_id: {$nin}` par `searchByFieldsToQuery` : le filtre se combine
  en ET avec les autres, et la liste, son compteur, la carte, l'observatoire intégré et l'export CSV
  le suivent.
  Même URL, même pastille, même compteur et même réinitialisation que les dropdowns. Aucune
  modification de l'API client ni du backend.
- **Réservations chargées à la demande** (ouverture du filtre, ou créneau dans l'URL) : les 192
  réponses du formulaire qui pointent un équipement, tous sites confondus — les occupés hors
  périmètre sont sans effet sur la liste.
- **Config** : `slotFilter` avec le bloc `reservations` de la liste et `amplitude` 8 → 22.
- **Prise de réservation** (« l'ajout d'un créneau doit contenir la période », Peterson, 20/10) :
  c'est déjà le cas. Le formulaire « Formulaire créneaux E.S. » porte « Date début » et « Date fin »
  juste après les horaires, et « Ajouter un créneau » pour d'autres jours — vérifié à l'écran sur
  Saint-Paul (compte admin local, ouverture depuis une case libre de la grille, rien enregistré). Sur
  ESS974, la fiche n'a pas de prise de réservation : `booking` n'est pas activé, le site est en
  consultation.

**Régressions à revalider** : le bandeau est partagé par tous les sites ; sans `slotFilter`, il rend
la même barre, la même requête au caractère près (tests de `searchByFieldsToQuery`) — vérifié sur
Saint-Paul (cf. son §9 du 20/10).

**Validation** (base `prod230926`, Chrome sans fenêtre), contre un calcul indépendant en base — 7
équipements scolaires ont des réservations : lundi 14:00–17:00 → 708 (aucune réservation le lundi
avant 17 h) ; lundi + jeudi 15:00–18:00 → 702 ; 17:00–17:30 : lundi 704, jeudi 704, les deux 703 ;
sans jour 18:00–20:00 → 702 ; début seul 20:30 → 704 ; fin seule 09:00 → 706 ; lundi seul → 702 ;
lundi 17:00–17:30 sur la saison passée (01/02 → 30/06/2026) → 706 ; sans jour 17:00–17:30 sur le seul
lundi 26/10 → 704 ; lundi + jeudi 15–18 du 17/08/2026 au 12/08/2027 → 702 ; avec le type « Salle
multisports (gymnase) » 55 → 52, pastille du créneau retirée → 55, type conservé ; « Réinitialiser »
→ 708, URL vidée ; « expression corporelle » : 0 le lundi 18–20 h, 1 de 20:30 à 22:00 ; lien partagé
avec période → 702 et pastille ; observatoire sous le créneau : 702 ; heures inversées, période
inversée, jour absent de la période : refusés par le formulaire et ignorés dans l'URL, ancien format
compris ; mobile : fenêtre dans l'écran, 702, pas de défilement horizontal. Tests unitaires ✅
318/318 (18 fichiers : circuit des filtres et routage) · typecheck ✅ · lint ✅ 0 erreur · knip :
rien sur le lot · `config:validate` ✅ 18 configs · `config:render` ✅ 17/18 sites (seul échec : la 404 préexistante de `nos-commune` `/manifeste`), ESS974 9/9 pages, Saint-Paul 12/12, sans erreur serveur. Préflight à
repasser avec l'acquittement du lot 3.

**Limite constatée** : en local, le premier chargement des réservations prend ~12 s (2 appels de
~6 s). `answerslist` joint à chaque réponse ses documents, et le dump n'a pas d'index sur
`documents.id` (97 345 documents parcourus par réponse). La production a probablement cet index —
non vérifié. Pendant l'attente, le bouton affiche un indicateur et aucune pastille ne paraît.

### Lot 4 — page Équipements alignée sur Saint-Paul (2026-10-16)

**Ce qui change** (config seule, fichiers communs `35df7f94`) : à la demande de Peterson, la section
`section-equipements-cards` de `/equipements-sportifs` reprend **tels quels** trois blocs de la même
section de Saint-Paul Sport. 100 % config, aucun fichier de `src/` touché.

- **Bouton « Fiche » de chaque association** dans la fiche équipement
  (`list.preview.reservations.orgaLink` → `/annuaire`) : il ouvre la fiche de l'association dans
  l'annuaire du lot 3. Toute organisation qui a un créneau sur un équipement scolaire est, par
  construction, dans cet annuaire, et `/annuaire` porte `list.previewFetch` : le lien aboutit
  toujours. Pas d'organisation reliée (2 réservations aujourd'hui), pas de bouton — comme à Saint-Paul.
- **Vue carte** : `map.layout: "split"` + `splitRatio: "30-70"` (liste resserrée à gauche, carte
  synchronisée à droite) et marqueurs à **icône et couleur par type** (`marker.by` sur
  `equip_type_name`, table de 109 types de Saint-Paul — elle couvre les 41 types du périmètre).
  **Sans** les contours des bassins de vie (§7).
- **Vue observatoire intégrée** (`observatory`, bouton « Observatoire ») : 7 KPI et 5 graphes calculés
  sur les résultats et les filtres en cours, sélection au clic et drill-down. Tous les champs lus
  sont déjà projetés par la liste et renseignés sur les 708 équipements.

Poids : environ 10 Ko de plus dans la page servie (config compacte), 25 Ko dans le fichier (indentation).

**Régressions à revalider** : aucune — une seule section de cette config ; la garde d'impact
(`effective-config`) ne projette ni la carte, ni l'observatoire, ni ce lien.

**Validation** (base `prod230926`, Chrome sans fenêtre) : vue carte en liste + carte, carte à 70 % de
la largeur, épingles à pictogramme par type ; observatoire : 708 équipements, 27 communes
(`address.addressLocality`, comme la page `/observatoire`), graphes rendus ; fiche « Salle EPS /
expression corporelle » : 7 associations, 7 boutons « Fiche » — clic → `/annuaire?preview=<id>`,
fiche de CENTRE ETUDE KARATE SALINE ouverte ; mobile 390 px (liste, carte, observatoire) sans
défilement horizontal ; aucune erreur navigateur. `config:validate` ✅ 9 pages, 14 sections ·
`audit:config` RAS · `config:render` ✅ 9/9 pages, aucune erreur serveur. Préflight à repasser avec
l'acquittement du lot 3.

### Lot 3 — annuaire des associations usagères (2026-10-16)

**Ce qui change** (commit `2a2ba6f9`, fichiers communs `35df7f94`) : nouvelle page `/annuaire` (recette
`page-recherche` : bandeau de recherche + liste) et entrée de menu « Annuaire » / « Directory »
entre « Equipements » et « Observatoire ». **Règle métier (Peterson, 16/10)** : la page liste les
organisations usagères d'**au moins un créneau sur un équipement scolaire** — 23 aujourd'hui (base
locale), toutes à Saint-Paul (lycées Evariste de Parny et Vue Belle). La liste est **générique** :
elle suit seule les nouveaux créneaux, saisis ou importés, les nouvelles organisations et les
équipements nouvellement étiquetés `ESS974`.

- **Moteur** : périmètre calculé `searchProStatic.reservationUsers` (réservations rattachées à une
  organisation → équipements du site parmi ceux réservés → organisations), préchargé au SSR sous la
  clé du client — cf. [doc/07-module-search.md](../doc/07-module-search.md), « Annuaire des
  organisations usagères ». Aucune modification de l'API client ni du backend.
- **Fiche organisation** : modale centrée (`structure`), section « Équipements réservés » restreinte
  aux équipements scolaires (`bookedResources.poiFilters`, option B de Peterson) — une association
  réserve aussi des salles municipales, qui n'y figurent plus.
- **`/equipements-sportifs`** reçoit `list.previewFetch: "poi"` : le bouton « Fiche » d'un équipement
  réservé ouvre sa fiche même hors de la tranche déjà chargée.

**Régressions à revalider** : aucune attendue ailleurs — les deux réglages sont opt-in et seule cette
config les déclare ; vérifié sur Saint-Paul (cf. son §9 du 16/10).

**Validation** (base `prod230926`) : au navigateur, page servie DÉJÀ restreinte (compteur 23, les 23
noms, aucune des 225 autres organisations taguées « usager ») ; même liste après hydratation, sans
flash ; fiche GRS LA SALINE : ses 2 équipements scolaires sur 4 ; bouton « Fiche » → fiche
équipement ouverte ; lien `?preview=<id>` ; mobile 390 px sans défilement horizontal ; aucune erreur
de page, d'hydratation ni du backend. `config:validate` ✅ 9 pages, 14 sections · `audit:config` RAS ·
`config:render` ✅ 9/9 pages · tests unitaires ✅ 319/319 (23 fichiers) · préflight 845/851 : 2 échecs
préexistants (`bundle-size` sur un `dist` de juillet, guillemets du `.env`) et 4 écarts VOULUS à acquitter
— fixtures `__effective__` des 3 sites équipements, exemple `data-observatory` de l'assistant.

**20/10, après la fusion de `main` par Peterson** : le commit de Thomas `8984670a` charge le module
prefetch dans le loader serveur, hors du bundle client. La fusion avait laissé à côté l'import statique
de ce lot (`prefetchReservationUsers`) : 4 imports morts au typecheck, et le module de nouveau dans le
bundle client. `prefetchReservationUsers` rejoint l'import dynamique de Thomas — typecheck ✅, test du
routage de Thomas (`buildRoutes.test.tsx`) ✅.

### Lot 2 — fiche équipement, filtres multi-valeurs et communes (2026-10-15)

**Ce qui change** : lot commun aux trois sites équipements (commit `7f240d4c`, fichiers communs `35df7f94`) —
fiche, moteur et justification détaillés dans le §9 de [saint-paul-sport.md](saint-paul-sport.md).
Ici, les filtres passent de 5 à 8 (tableau du §4.2) :

- **codes postaux regroupés par commune** : les 27 codes deviennent 23 options « Commune (codes) » —
  ex. « Saint-Denis (97400, 97490) », « Le Tampon (97418, 97430) » — portées par `values` (cf.
  [doc/07-module-search.md](../doc/07-module-search.md), « Option à plusieurs valeurs »). Rattachement
  code → commune tiré de la donnée (`address.localityId` → `cities`), noms officiels reconstitués
  depuis `cities.name` et l'article de `cities.alternateName`. Les communes partitionnent exactement
  le périmètre (somme = 708). ⚠ Les listes de codes de `cities.postalCodes` ne sont PAS fiables :
  97411 y figure aussi sous Saint-Leu ;
- **Type d'utilisateur rétabli** (cf. §4.2), en `match: "token"` : « Scolaires » 661 ;
- « Catégorie » et « Type de particularité » ajoutés ; « Locaux disponibles » en `match: "token"`.

**Régressions à revalider** : les anciens liens `?poi-postalCode=97400` retombent sur la commune
(résultat élargi à Saint-Denis entier, voulu) ; la facette code postal de la fiche aussi.

**Validation** (base `prod230926`, navigateur) : Saint-Denis 102 ; ancien lien 97400 → 102 ;
Saint-Denis ET Scolaires 94 ; « Complexe sportif » 172 ; « structurant » 129 ; menu à 23 communes,
aucun ancien libellé « 97xxx - Quartier » ; clic sur « 97410 SAINT-PIERRE » dans une fiche → toute la
commune (89). `config:validate` ✅ 8 pages, 12 sections · `audit:config` RAS ; gates de code : cf. §9
de [saint-paul-sport.md](saint-paul-sport.md).

### Lot 1 — création du site (2026-08-06)

**Ce qui change** : un fichier de config neuf, et l'entrée `sites.json` corrigée
(`coolifyApp` et `domain` dupliquaient ceux du parent, ce qui aurait fait échouer le
déploiement Coolify sur un conflit de domaine).

**Régressions à revalider** : aucune sur les autres sites — aucun fichier partagé n'a été
modifié (CSS, images, `src/`). Les préflights `sites-configs`, `config-integrity` et
`deploy-targets`, qui **échouaient** à cause du fichier vide et des doublons de domaine,
repassent au vert.

**Gates** : cf. §10.

---

## 10. Checklist d'avancement

| # | Fonctionnalité | État | Détail |
|---|---|---|---|
| 1 | Config valide (Zod) | ✅ | 11 pages, 17 sections (09/11, carte des communes venue de `main` comprise) |
| 2 | Audit qualité | ✅ | **RAS** — 0 constat (i18n, liens, assets, thème, prérequis) |
| 3 | Rendu SSR | ✅ | 9/9 pages en 200 (16/10) |
| 4 | Périmètres de données | ✅ | **3/3 à 708 résultats** (annuaire, observatoire, data) sur la base locale ; en production, 703 équipements depuis la mise à jour Data ES du 30/10 (§9) |
| 5 | Filtres alignés sur la donnée | ✅ | 0 valeur orpheline, 0 type réel sans option, 0 virgule |
| 6 | Préflight | 🟡 | 925/927 (17/11, build frais, après la relecture du lot) : restent `environment` (`.env` du poste) et `bundle-size` (bundle principal 3,61 Mo pour 2 Mo, préexistant, signalé à Thomas ; 2,07 Mo depuis `f78f8a72`, mesuré le 24/11, §12) ; `lazy-entry-facades` corrigé (§9, §12). Avant : 923/927 (12/11, après les ajustements Équipements / Observatoire / Annuaire) : ne restent que les 4 échecs d'environnement local (§12). Avant : 899/903 (09/11, après les corrections de la MR 120) : ne restent que les 4 échecs d'environnement local (§12) ; plafond de `prop-descriptions` relevé à 80 000 à la demande de Thomas. Avant : 898/903 (28/10, après les lots CDC) : les 4 échecs d'environnement et le plafond de `prop-descriptions`, laissé à Thomas (§12). Avant : 898/903 (28/10, après le lot D de la review de la MR 114) : ne restent que les 4 échecs d'environnement (§12) ; référence `effective-config` d'ESS974 et exemple `data-observatory` de l'assistant resynchronisés avec l'accord de Peterson (§9 lot B) ; inventaire des stamps complété (§9 lot 11) |
| 7 | Aperçu navigateur | 🟡 | 17/11 : liste triée sur un grand écran, KPI cliquables (nom accessible, filtre posé puis retiré), heures de l'annuaire, après la relecture (§9). 12/11 : bande et tri des équipements, KPI cliquables et fiche depuis l'Observatoire, heures de l'annuaire, Saint-Paul (§9). 09/11 : observatoire (graphes en sablier pendant le calcul, export après, heures disponibles et taux sur les équipements qui ont un planning), Équipements (commune, statut « Ouvert »), fiche, Saint-Paul en témoin (§9, note sur la MR 120). Avant : 28/10 : observatoire, Équipements, fiche, questionnaire, méthodologie et pages légales après l'import de Petite-Île, Saint-Paul en témoin (§9 CDC). Avant : Équipements vérifiée les 15/10 (filtres, communes, fiche) et 16/10 (carte, observatoire, lien association) ; Annuaire le 16/10 (§9) ; le reste du site à faire |
| 8 | Déploiement | ❌ | à faire. Données de production prêtes le 30/10 (§9) ; restent la fusion de la MR 120 (lots CDC, corrigée le 09/11 après la note de Thomas), le déploiement Coolify et le DNS |
| 9 | Saisie / back-office | ❌ | **bloqué backend** (§12) |
| 10 | Fiche équipement, filtres multi-valeurs, communes | ✅ | Lot 2, vérifié au navigateur le 15/10 (§9) |
| 11 | Annuaire des associations usagères | ✅ | Lot 3 : 23 organisations, liste générique, fiche en modale, équipements réservés restreints au scolaire — vérifié au navigateur le 16/10 (§9) |
| 12 | Page Équipements alignée sur Saint-Paul | ✅ | Lot 4 : carte liste + carte à icônes par type (sans contours), observatoire intégré, bouton « Fiche » de l'association — vérifié au navigateur le 16/10 (§9) |
| 13 | Filtre « Créneau disponible » | ✅ | Lot 5 : plage horaire, jours de la semaine (libre chacun d'eux) et période facultative, combiné aux autres filtres — vérifié au navigateur le 20/10 contre un calcul indépendant en base (§9) |
| 14 | Volume horaire des réservations | ✅ | Lot 6 : fiches association et équipement (par semaine et cumulé, par ligne et total), 2 KPI d'observatoire qui suivent les filtres — vérifié au navigateur le 20/10 contre un calcul indépendant en base (§9) |
| 15 | Ajout de créneaux par période | ✅ | Lot 7 : prise de réservation par les admins, filtre « du … au … », chevauchements refusés à l'enregistrement — vérifié au navigateur le 23/10, réservation de test enregistrée en local (§9). La saisie d'une période par créneau a été retirée au lot 8. En production : « une réponse par personne » décoché (constaté le 30/10, §9) |
| 16 | Fiches et créneaux | ✅ | Lot 8 : sport cliquable, indicateurs d'heures (semaine de référence), périodes sous chaque association, cartes fusionnées, modification d'horaire, fiche association en deux colonnes avec ajout de créneaux, formulaire sans « Étape 1 » — vérifié au navigateur le 23/10 (§9). Ajustements du 26/10 : créneau occupé signalé en direct à l'ajout et à la modification, bouton d'ajout par association, réservations à gauche de la fiche association, indicateurs agrandis — vérifiés au navigateur (§9). En production : règle d'affichage conditionnel du formulaire posée le 30/10 (§9) |
| 17 | Filtres et observatoire | ✅ | Lot 9 : minutes au quart d'heure, 23 communes dans l'observatoire (liste commune avec la page Équipements), sablier des KPI d'heures — vérifié au navigateur le 23/10 (§9). Le 26/10, les 5 communes à deux codes postaux se sélectionnent de nouveau (libellés sans virgule), ce qui est vérifié au navigateur (§9) |
| 18 | Formulaire d'édition complet d'un équipement | ❌ | Lot 10, après la demande backend (§13) |
| 19 | Ajout et modification des associations | ✅ | Lot 11 : ajout depuis l'annuaire réservé aux admins (clé ESS974 posée par le serveur, étiquette usager, doublons signalés, apparition immédiate) ; modification par l'admin qui a ajouté l'association — vérifié au navigateur le 26/10, puis de nouveau sur le code final après la relecture de conformité (§9). Les 37 associations existantes restent non modifiables depuis le site |
| 20 | Corrections de la review de la MR 114 | ✅ | Lot A (27/10) : garde de modification d'horaire sur la période, contrôles sur toutes les réservations, bouton masqué hors connexion. Lot B (27/10) : fiche équipement en option (`equipmentDetails`), sport-santé revenu à main, club du formulaire avec l'étiquette, annonces sur les sites en ligne. Lot C (27/10) : mémo serveur de l'annuaire (11,5 s → moins d'1 s par rendu), contrôles et mémos stables. Lot D (28/10) : nettoyage, dont les heures affichées en « h ». Vérifiés au navigateur (§9). MR 114 fusionnée dans `main` par Thomas le 29/10 (`e9013d80`) |
| 21 | CDC DRAJES, lot CDC-1 : structurants (KPI, filtre « Catégorie » de l'observatoire), type d'établissement et public / privé (listes d'UAI en config), mentions légales au nom de la DRAJES | ✅ | Vérifié au navigateur le 28/10 : 129 structurants, filtres type d'établissement et public / privé, export enrichi, pages légales au nom de la DRAJES (§9). En production, 128 structurants depuis la mise à jour Data ES (30/10) |
| 22 | CDC DRAJES, lot CDC-2 : usage des créneaux dans l'observatoire (statut d'ouverture, école / clubs, heures libres, tranches, comparaison des communes, exports) | ✅ | Vérifié au navigateur le 28/10 : statut, heures et taux par équipement, 3 filtres, 5 KPI, 5 graphes, « Chiffres clés » (§9). Statuts provisoires (§13). 09/11 : heures libres et taux sur les seuls équipements qui ont un planning, graphes d'usage en sablier pendant le calcul (§9, MR 120) |
| 23 | CDC DRAJES, lot CDC-3 : fiche équipement (résumé, cases « Libre », historique des horaires), commune sur les résultats, statut sur la carte, correctif citizenToolKit | ✅ | Vérifié au navigateur le 28/10 : résumé et cases « Libre », commune sur les cartes, statut sur la liste et la carte ; trace des modifications d'horaire écrite en base, son affichage attend le module `survey` à jour en local (§9). Correctif citizenToolKit poussé sur `master` (`17ee95d8`, 30/10), déployé en production (Peterson, 09/11) |
| 24 | CDC DRAJES, lot CDC-4 : questionnaire des communes (CoForm) | ✅ | Page et CoForm vérifiés en local le 28/10 : réponse d'essai enregistrée, dépôt de fichier à revérifier avec le module `survey` à jour (§9). CoForm copié en production le 30/10 avec le même identifiant (2 documents, 10 champs, contrôlés) : la config ne change pas ; dépôt de fichier à essayer en production |
| 25 | CDC DRAJES, lot CDC-5 : page Méthodologie et documentation | ✅ | Page vérifiée au navigateur le 28/10, docs moteur 05, 07 et 27 (§9) |
| 26 | Corrections de la note de Thomas sur la MR 120 | ✅ | Lot A (`b85266ae`) : plafond du dump relevé à sa demande, identifiants des usagers contrôlés, type des fiches lu dans le document, graphes et export pendant le calcul ou en échec. Lot B (`7c4b22af`) : règle des types tenue une fois (`useUsageMeasure`), commune de la carte lue une fois. Lot C (`3779db5a`) : heures disponibles et taux sur les seuls équipements qui ont un planning. Vérifié au navigateur le 09/11 (§9) |
| 27 | Ajustements du 11/11 : bande des équipements avec créneaux, tri par taux d'occupation, KPI cliquables, bouton « Fiche » de l'usager depuis l'Observatoire, heures sur les cartes de l'annuaire | ✅ | Implémentés et vérifiés au navigateur le 12/11, relus, corrigés et commités le 17/11 (§9) ; fusionnés dans `main` le 17/11 (MR !127) |
| 28 | Filtres de l'annuaire : commune, activité, équipement, jour de pratique, créneaux | 🟡 | Implémentés et vérifiés au navigateur les 23 et 24/11 (§9) ; activité sans casse ni accents depuis le 24/11 ; commités le 24/11 sur `ess974`, non poussés |

---

## 11. Dépendances SDK ↔ `cocolight-api-client`

Aucune évolution du SDK n'est demandée. Le registre bundlé `costum-extensions.json` ne contient
pas d'entrée `ESS974`, mais c'est **sans effet** sur le lot 1 : la consultation n'utilise pas les
schémas costum.

La dépendance du lot 2 porte sur la **donnée backend**, pas sur le SDK — cf.
[`demande-backend-ess974.md`](../../demande-backend-ess974.md).

---

## 12. Points d'attention / limitations

### Saisie et back-office bloqués (lot 2)

Deux causes **indépendantes**, toutes deux côté backend :

1. L'entité `ESS974` n'a **pas de `serverData.lists`** (le parent en a 8). Le formulaire costum
   lit ses options exclusivement dans `carrier.serverData.lists`, où `carrier` est l'entité du
   slug du site ([`../src/modules/profil/forms/EntityFormModal.tsx:91,108`](../src/modules/profil/forms/EntityFormModal.tsx)).
   Les 8 selects sortiraient vides — dont `equip_type_name`, **requis en étape 1** d'un wizard
   `validatePerStep: true` : impasse dès le premier écran.
2. Le costum n'a **pas de `typeObj`** ⇒ les ~30 champs `equip_*`/`inst_*` seraient
   vraisemblablement rejetés au `element/save`.

⚠️ `VITE_COSTUM_FORCE_LIVE` **ne corrige ni l'un ni l'autre** : il ne pilote que le
`CostumRuntimeContext` du SDK.

### Le bouton « Ajouter équipement sportif » reste affiché

Avec `action: "add-poi"` seul (sans `modal`), il ouvre le formulaire POI **standard**, sans les
champs `equip_*`. Même comportement que sur Saint-Paul Sport. À arbitrer : le retirer, ou
l'assumer jusqu'au lot 2.

### Débordements en mobile préexistants (constatés le 20/10, lot 6)

Sur téléphone (390 px), dans la fiche équipement, la rangée d'une association au nom long passe sous
le bouton « Fiche » (balisage committé le 23/09, inchangé par le lot 6) ; la fiche organisation est
plus large que son dialogue (480 px pour 358) et se décale — c'est le bloc de la fiche qui déborde, pas
les lignes d'heures (mesuré). Non traités : hors périmètre du lot, à arbitrer.

### Écueil d'outillage — dossier d'images fantôme

`config:render` **et** `npm run dev` créent `public/images/<VITE_SLUG>/` au montage du
middleware d'upload ([`../server/middleware/imageUpload.js:23`](../server/middleware/imageUpload.js)),
même sans upload. Un `public/images/ESS974/` vide a ainsi été créé puis supprimé pendant le
lot 1. Le préflight `site-assets` échoue sur tout dossier qu'aucun slug ne déclare — c'est
l'origine du `public/images/saintpaulSport1/` vide qui traîne depuis le 16/07.

### Échecs préflight préexistants (4, vérifiés hors périmètre)

Au 23/10 :
- `environment` : `VITE_BASE_URL_BACKEND` est entre guillemets dans `.env` ;
- `bundle-size` (2,44 Mo > 2 Mo) et `lazy-entry-facades` ×2 : ils lisent le build `dist/` du 24/07,
  antérieur au code actuel.

`site-assets` (dossier désormais déclaré dans `sites.json`) et `skill-integrity`, rouges au 16/10,
passent.

Au 17/11, avec un build frais (`npm run build`, environ 5 min ; la gate de `mr:review` ne builde pas et saute ces
tests) :
- `environment` : inchangé ;
- `lazy-entry-facades` : un vrai défaut, pas l'environnement — l'historique des créneaux (CDC-3) était chargé en
  `lazy()` alors qu'il est dans le chunk d'entrée. Corrigé (§9, relecture du 17/11) ;
- `bundle-size` : le bundle principal pèse 3,61 Mo pour un plafond de 2 Mo, autant sur la branche sans le lot
  (+1,1 Ko avec). Plafond non relevé, signalé à Thomas dans la description de la MR.

Au 24/11 (builds frais) : le bundle principal est tombé à **2,07 Mo** avec la série du 17/11 (2 172 272 octets sur
`b502a92c`, contre 3 789 023 sur `782c8c69`), 2,09 Mo après la fusion de `main` du 23/11. Seul `f78f8a72` retire du
code du chunk d'entrée : l'`import()` de l'historique y tirait le module coform, et son import statique l'en a sorti
— le « poids inchangé » de son message de commit est donc faux, dans le bon sens. Le plafond de 2 Mo reste dépassé de
0,07 à 0,09 Mo.

### Plafond du dump `prop-descriptions` dépassé (28/10, CDC)

Le garde-fou `tests/preflight/prop-descriptions.test.ts` d'aboire plafonne chaque dump à 70 000 caractères :
`section:searchProStatic` atteint 71 Ko avec le bloc `usage` (66 358 au 16/10). Le plafond n'est pas relevé : la
décision revient à Thomas, prévenu dans la description de la MR. **Relevé à 80 000 le 09/11**, à sa demande
(note sur la MR 120, `b85266ae`) : le préflight repasse, il ne reste que les 4 échecs d'environnement.

### Valeurs traduites dans l'observatoire (29/10, revue avant commit)

Les filtres de l'observatoire gardent dans l'URL la valeur AFFICHÉE, traduite pour les dimensions à `valueMapFrom`
(catégorie, type d'établissement, public / privé) et pour les champs `__usage.*` (statut, tranches) : un lien filtré
ouvert dans l'autre langue ne retient rien. Limite du moteur, déjà vraie avant les lots CDC, non traitée. Les
comparaisons écrites en config suivent la règle de la doc 27 : KPI « Équipements structurants » sur la dimension
brute `categorieCode`, couleurs du statut déclarées dans les deux langues.

### La page Équipements lit les réservations dès l'affichage (12/11)

La bande des cartes avec créneaux (`card.slotsBand`) a besoin des réservations : la page les lit désormais à chaque
visite, en une requête (celle du filtre « Créneau disponible », en cache 5 min). En base locale, sans index sur
`answers`, il faut 25 à 45 s ; la légende montre un sablier et les bandes gardent leur couleur d'origine jusque-là.
Le tri par taux lit en plus tout le périmètre (le chargement de la carte). La durée en production n'est pas mesurée.

### Données sondées sur l'instance de **dev**

Les 708 POI et toutes les agrégations viennent de `communecter74-dev`. En production, le 30/10, après la
mise à jour Data ES : **703** équipements `ESS974` et **128** structurants (contrôle lancé par Peterson, §9).

### La clé `ESS974` suit désormais Data ES (30/10)

En production, la clé est tenue par `/co2/migration/majess974dataes` : posée sur les équipements de Data ES,
retirée des fiches numérotées qu'il ne connaît pas, laissée sur les 9 fiches sans numéro. Ne plus lancer
`/co2/migration/addsourcekeyess974` : son critère (UAI ou 7 collèges) reposerait la clé sur les 26 fiches retirées.
Si cela arrive, relancer `majess974dataes` la retire de nouveau.

### Marqueurs légaux

Depuis le 28/10 (CDC-1), les 3 pages légales nomment la DRAJES de La Réunion comme éditeur ; adresse,
téléphone, directeur de la publication et contact RGPD restent `[à compléter]`, en attente de la DRAJES
(§13). Le partenaire du footer (académie de La Réunion — Jeunesse, Engagement et Sports) est en
revanche pertinent pour un site scolaire.

---

## 13. Évolutions à prévoir & questions en attente

| Question | Responsable |
|---|---|
| Doter l'entité `ESS974` de `serverData.lists` et `costum.typeObj.poi` — prérequis du formulaire d'édition complet d'un équipement (lot 10 : formulaire du parent repris en configuration, plus les champs absents : n° d'équipement et d'installation, UAI, SIRET, site web…) | backend — destinataire à trancher (Aboire ou admin Communecter) |
| Un équipement créé depuis ESS974 doit-il porter `source.key = "equipementsSportifs974"` (visible sur les deux sites) ou `"ESS974"` seul ? | Peterson + backend |
| Garder ou retirer le bouton « Ajouter équipement sportif » tant que le lot 2 est bloqué | Peterson |
| Créer un club depuis le formulaire de réservation : le bouton « Ajouter » du finder « club usager » est désactivé en base (`addNew: false`). La config d'ESS974 est prête depuis le 27/10 (`coform.finderAddNew` : le club créé porterait l'étiquette). Mais ce formulaire est partagé avec Équipements sportifs et Saint-Paul, qui n'ont pas de formulaire d'association : l'activer y créerait des clubs sans l'étiquette, à traiter d'abord | Peterson |
| Compléter les marqueurs légaux (directeur de publication, hébergeur, contact RGPD) — commun aux 3 sites équipements | Peterson |
| Poser le DNS `equipements-sportifs-scolaires.00.re` et déployer | Peterson |
| « Filtre par taux d'utilisation » (11/11) : implémenté comme un TRI (« Trier » au-dessus de la liste). Faut-il aussi un FILTRE par tranche de taux sur la page Équipements ? Il existe déjà dans l'Observatoire | Peterson |
| Annuaire : le titre du bandeau (« Les associations usagères… ») est sombre sur le fond bleu, peu lisible — la page Équipements pose `headlineClassName: "text-white"`. Préexistant, non touché le 12/11 | Peterson |
| Si besoin, rendre Peterson admin du projet `ESS974` en production : l'ajout de créneaux teste `entity.isAdmin()`, qui lit les `links` (le rôle de super-admin ne suffit pas) | Peterson |
| Questionnaire : essayer en production le dépôt d'un fichier, jamais testé (route absente du module `survey` local), puis supprimer la réponse d'essai | Peterson |
| Associations ajoutées depuis l'annuaire (lot 11) : garder l'édition ouverte, défaut du SDK, ou la fermer en déclarant `preferences.isOpenEdition: false` dans le formulaire (configuration seule) ? Ouverte, tout utilisateur connecté peut les modifier par l'API ; le site ne montre « Éditer » qu'aux admins | Peterson |
| Formulaire de communecter.org (PHP) : conserver la période d'un créneau modifié. Depuis le lot 8, le site ne saisit plus de période par créneau et l'import n'en écrit pas (une réservation par période) : seules d'éventuelles données anciennes sont concernées | Peterson (autre session) |

### Questions du CDC de la DRAJES (28/10)

| Question | Responsable |
|---|---|
| Critère d'« ouverture » : les 3 valeurs retenues (ouvert, non ouvert, sans planning) conviennent-elles ? (Tibor, C1 et C8) | DRAJES |
| Équipement « potentiellement utilisable » : définition (Tibor : « disponible ? ») | DRAJES |
| Conventions : définition, types (bipartite, tripartite, autre) et source (Tibor, C3 et C9) | DRAJES |
| Période d'ouverture (année scolaire, vacances) : collecte et affichage (Tibor, C10) | DRAJES, Tibor |
| Modalités d'accès : lesquelles, et qui les fournit (Tibor, C11) | DRAJES, communes |
| Demandes non satisfaites et listes d'attente des communes (Tibor, C6) | communes |
| Plannings des communes pilotes : rien pour Le Tampon, Saint-Pierre et Saint-Leu ; L'Étang-Salé n'a aucun équipement parmi les 127 | communes, par Romain |
| Correspondances des plannings : questions E1, E2, U1 à U5 (78 créneaux en attente à Saint-Joseph, La Plaine-des-Palmistes et Saint-André, plus 8 aux Aigrettes) | Tibor, Romain |
| Périmètre : 703 équipements ou les 127 structurants ; garder les 11 équipements du supérieur et du CREPS ? | DRAJES |
| « Sans créer un référentiel parallèle » (§4) : impossible sans API Data ES (Tibor, C0) ; reformulation proposée : « copie tenue à jour par import » | Tibor, DRAJES |
| Accès par référent communal, accès de la DRAJES et des partenaires (§11), liste des référents | DRAJES |
| Hébergement, durée, open source, type de données (§3) | Open Atlas (Tibor), DRAJES |
| Mentions légales au nom de la DRAJES : adresse, téléphone, directeur de la publication, contact RGPD | DRAJES |
| Réponses au questionnaire de juillet et documents 2025 (§13) | Romain |
| Échelle de saturation du questionnaire (§7.1, « à valider ») | DRAJES |
| Plage de référence de 8 h à 22 h, 7 jours sur 7, retenue le 28/10 : à confirmer | DRAJES |
| Foyer socio-éducatif d'un collège, « Association » dans le planning : compté comme club, il rend « ouverts » les 2 équipements du collège Joseph Suacot (Petite-Île), à 1 h/sem chacun. Le compter comme scolaire ? | DRAJES |

## Observatoire en split view (2026-09-10)

Refonte de l’AFFICHAGE de `/observatoire` sur la proposition de Tibor (message du 09/09) :
KPI en bandeau sous les filtres, puis liste des équipements à gauche et graphes à droite.
Aucune fonctionnalité retirée du
site — le moteur gagne trois options opt-in, dont le défaut reproduit l’existant à l’identique
(les 3 autres consommateurs de `data-observatory` — Institut Bleu, Relief, Tiers-Lieux — sont
inchangés).

**Ce que la page fait maintenant.** La colonne de gauche liste les équipements (nom, puis
installation et commune en sous-titre), par tranches de 50. Un clic sur le libellé filtre les
KPI, les graphes et la liste ; un bouton « Fiche » ouvre le détail habituel — même
`SwitchDetailsMode`, mêmes réservations, même tableau de bord d’installation. Le tableau
quitte cette page ; il reste ENTIER sur `/data` (tri par colonne, pagination, export CSV),
d’où le « zéro perte » à l’échelle du site. L’export CSV est aussi repris en tête de liste.

**Sélection ≠ recherche texte.** Arbitrage Peterson du 10/09 : le champ de recherche garde son
comportement historique (`?q=`, `contains` sur la saisie entière). Le clic est un filtre
DISTINCT (`?selection=`) qui découpe le libellé en mots et exige chaque mot dans la réunion du
nom de l’équipement ET du nom de son installation — « pour qu’on ne rate rien ». Les deux
filtres se cumulent et s’effacent séparément ; `resetAll` les efface tous.

**Config** (page `/observatoire` seulement) : `layout: "split"` + `list`
(`titleDimension: "equipName"`, `subtitleDimensions: ["name","commune"]`,
`selectDimensions: ["equipName","name"]`, `splitRatio: "40-60"`, `pageSize: 50`), et le bloc
`rowAction` REMONTE de `table` au niveau de la section — il alimente la liste et le deep-link
`?installation=`. Le bloc `table` est supprimé de cette page.

**Mesuré, pas supposé.** Sur `saintpaulSport1` (207 équipements, serveur de dev réel) : un clic
sur « base Nautique » ramène 2 équipements dans deux installations distinctes, là où la
recherche texte de la même chaîne n’en ramène qu’1 — le clic élargit, il ne restreint jamais.
`config:validate`, `audit:config` (RAS) et `config:render` au vert sur les 3 sites ; 704 tests
passent, les 3 échecs restants (`bundle-size`, `environment`, `site-assets`) étant
préexistants et sans lien.

**Non vérifié à ce stade** : le rendu MOBILE (repli de la liste sous le tableau de bord) —
aucun navigateur Playwright installé sur le poste, la vérification s’est faite sur le HTML
servi par le serveur de dev, qui rend la variante desktop.

**Ajustements du 2026-09-10 (retour sur capture).** `maxWidth: "full"` sur la page : le défaut
`8xl` (1440 px) bridait le contenu et laissait de larges marges sur un écran plus grand — en
`full`, la section occupe la largeur moins le seul padding (`lg:px-8`), soit ~96 %. Et le scroll
a été inversé : le tableau de bord se déroule entier, c'est la liste qui s'adapte à sa hauteur
et défile seule.

Détail du mécanisme : [doc/27-module-observatoire.md](../doc/27-module-observatoire.md),
section « Split view ».
