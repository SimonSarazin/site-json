import type { SiteConfig } from "@/types/site-schema";
import type { SearchHeaderSectionProps } from "@/modules/search/schema";
import type { SearchByFieldValue } from "@/modules/search/contexts/pageFilters";
import { filterValueMap } from "@/modules/observatoire/dimensions";
import { TOKEN_MATCH_TYPE } from "./tokenMatch";

/**
 * Logique **pure** et **agnostique de l'entité** des dropdownFilters de la
 * recherche (type de section `searchHeader`). Source unique réutilisée par le
 * header ET par les valeurs de facette cliquables des previews.
 *
 * Le lien « champ affiché → filtre » existe DÉJÀ en config : chaque filtre
 * déclare son `field` (le champ `serverData` qu'il indexe). On dérive donc le
 * filtre depuis le `field` plutôt que de coder en dur des `filterId` par site.
 */

export type DropdownFilterConfig = NonNullable<SearchHeaderSectionProps["dropdownFilters"]>[number];
export type DropdownOptionConfig = DropdownFilterConfig["options"][number];

/** Contrat unique de clé `searchByFields` (écriture ET lecture). */
export function keyFor(filterId: string, optionId: string): string {
  return `${filterId}:${optionId}`;
}
export function splitKey(key: string): { filterId: string; optionId: string } | null {
  const i = key.indexOf(":");
  if (i < 0) return null;
  return { filterId: key.slice(0, i), optionId: key.slice(i + 1) };
}

/**
 * Normalisation déterministe (aucun matching substring ordonné) :
 * diacritiques + minuscules + suppression des caractères de parenthèses seuls
 * (garde le contenu : « Individuel(s) » → « individuels ») + variantes
 * d'apostrophe + espaces autour du `/`. Validé sur la taxonomie backend réelle.
 */
export function normalizeFilterValue(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // diacritiques (marques combinantes)
    .toLowerCase()
    .replace(/[()]/g, "") // caractères de parenthèses seuls (garde le contenu)
    .replace(/[’ʼ‘`´]/g, "'") // variantes d'apostrophe → '
    .replace(/\s*\/\s*/g, "/") // espaces autour du slash
    .replace(/\s+/g, " ")
    .trim();
}

function labelText(label: DropdownOptionConfig["label"] | undefined): string {
  if (!label) return "";
  if (typeof label === "string") return label;
  const rec = label as Record<string, string | undefined>;
  return rec.fr ?? rec.en ?? "";
}

/**
 * Résout une option dans une LISTE d'options, pour une `value` affichée. Chaîne déterministe :
 * id exact → value normalisée → label normalisé (fr/en). Pas de fallback substring (élimine les
 * faux positifs ordre-dépendants).
 *
 * Forme « liste » exposée à part de `resolveDropdownOption` pour les appelants qui tiennent les
 * options RÉSOLUES (socle de config fusionné aux valeurs de `costum.lists`, cf.
 * `useDynamicFilterOptions`) et non le filtre brut de la config : l'hydratation d'URL
 * (`resolveFilterHydration`) doit rapprocher la valeur de l'URL des options RÉELLEMENT affichées.
 * Une seule implémentation, donc une seule notion d'égalité dans tout le repo.
 */
export function resolveOptionInList(
  options: readonly DropdownOptionConfig[],
  value: string,
): DropdownOptionConfig | null {
  const byId = options.find((o) => o.id === value);
  if (byId) return byId;

  const n = normalizeFilterValue(value);
  const byValue = options.find((o) => o.value != null && normalizeFilterValue(o.value) === n);
  if (byValue) return byValue;

  const byLabel = options.find((o) => normalizeFilterValue(labelText(o.label)) === n);
  if (byLabel) return byLabel;

  // Option qui interroge plusieurs valeurs (`values`, ex. une commune et ses codes postaux) : un jeton
  // égal à l'une d'elles la désigne — facette « 97460 », ancien lien `?poi-postalCode=97460`. En
  // DERNIER : tout ce qui se résolvait avant se résout à l'identique.
  const byValues = options.find((o) => o.values?.some((v) => normalizeFilterValue(v) === n));
  return byValues ?? null;
}

/**
 * Entrée `searchByFields` d'une option cochée — SOURCE UNIQUE des deux écrivains : l'en-tête
 * (`SearchHeaderSection`) et la navigation par facette (`dropdownFilterToState`).
 *  - `values` (déclarées en config) priment : l'option interroge plusieurs valeurs à la fois ;
 *  - `variants` (graphies d'une source DYNAMIQUE) ne sont passées que par la navigation par facette,
 *    comme avant : l'en-tête ne les a jamais interrogées, et les lui faire interroger changerait les
 *    résultats des sites à options dynamiques (parent62, institut-bleu, bassin de vie de Saint-Paul) ;
 *  - `match: "token"` sur le filtre → comparaison par élément d'une liste « a, b » (cf. tokenMatch.ts).
 * Sans `values` ni `match`, l'entrée est exactement celle qu'écrivaient les deux appelants.
 */
export function dropdownOptionEntry(
  filter: Pick<DropdownFilterConfig, "match">,
  fieldName: string,
  option: DropdownOptionConfig,
  variants?: readonly string[],
): SearchByFieldValue {
  const value = option.values?.length
    ? [...option.values]
    : variants?.length
      ? [...variants]
      : [option.value ?? option.id];
  return {
    field: option.field ?? fieldName,
    ...(filter.match === "token" ? { type: TOKEN_MATCH_TYPE } : {}),
    value,
  };
}

/** Idem, à partir du filtre de config (sa liste d'options déclarées). */
export function resolveDropdownOption(
  filter: DropdownFilterConfig,
  value: string,
): DropdownOptionConfig | null {
  return resolveOptionInList(filter.options ?? [], value);
}

/** Tous les dropdownFilters de toutes les pages (via les sections `searchHeader`). */
export function getAllDropdownFilters(
  config: SiteConfig,
): Array<{ pathname: string; filter: DropdownFilterConfig }> {
  const out: Array<{ pathname: string; filter: DropdownFilterConfig }> = [];
  for (const page of config.pages ?? []) {
    for (const section of page.sections ?? []) {
      if (section.type === "searchHeader") {
        for (const filter of section.props.dropdownFilters ?? []) {
          out.push({ pathname: page.path, filter });
        }
      }
    }
  }
  return out;
}

/**
 * Page propriétaire + définition d'un filtre par son id. `preferPathname`
 * privilégie la page courante ; sinon premier déclaré (déterministe).
 */
export function getDropdownFilterOwner(
  config: SiteConfig,
  filterId: string,
  preferPathname?: string,
): { pathname: string; filter: DropdownFilterConfig } | null {
  const matches = getAllDropdownFilters(config).filter((e) => e.filter.id === filterId);
  if (matches.length === 0) return null;
  if (preferPathname) {
    const onPage = matches.find((e) => e.pathname === preferPathname);
    if (onPage) return onPage;
  }
  return matches[0];
}

/**
 * Libellé de l'option du filtre `filterId` qui interroge `value` (`values`, sinon `value`), traduit par
 * `label` — ex. la commune de rattachement d'un code postal (`card.communeFrom`). Résolu par
 * `filterValueMap`, celle de la `valueMapFrom` de l'observatoire : la carte et l'export disent la même
 * commune. Filtre ou valeur inconnus → `undefined`.
 */
export function optionLabelOf(
  config: SiteConfig,
  filterId: string,
  value: string | undefined,
  label: Parameters<typeof filterValueMap>[1],
): string | undefined {
  if (!value) return undefined;
  return filterValueMap(getDropdownFilterOwner(config, filterId)?.filter.options ?? [], label)[value];
}

/** Idem mais par `field` `serverData` (dérivation champ → filtre). */
export function findFilterByField(
  config: SiteConfig,
  field: string,
  preferPathname?: string,
): { pathname: string; filter: DropdownFilterConfig } | null {
  const matches = getAllDropdownFilters(config).filter((e) => e.filter.field === field);
  if (matches.length === 0) return null;
  if (preferPathname) {
    const onPage = matches.find((e) => e.pathname === preferPathname);
    if (onPage) return onPage;
  }
  return matches[0];
}

/** Miroir URL `?filterId=ids`. `optionIds` vide → suppression du param. */
export function dropdownFilterToParam(
  params: URLSearchParams,
  filter: DropdownFilterConfig,
  optionIds: string[],
): void {
  // Chaque identifiant est ENCODÉ avant d'être joint : une option issue d'une source dynamique porte la
  // VALEUR brute (pas un slug), et une valeur contenant une virgule — « Salon professionnel, » existe en
  // base — couperait la liste en deux à la relecture. Sur les slugs écrits à la main, l'encodage est
  // l'IDENTITÉ : les URL existantes et les liens déjà partagés restent inchangés au caractère près.
  if (optionIds.length) params.set(filter.id, optionIds.map(encodeURIComponent).join(","));
  else params.delete(filter.id);
}

type SelectedUpdater = (prev: Record<string, string[]>) => Record<string, string[]>;
type SearchByFieldsUpdater = (
  prev: Record<string, SearchByFieldValue>,
) => Record<string, SearchByFieldValue>;

/**
 * Écrit l'état `PageFilters` correspondant, sémantique **REPLACE** (comme
 * `SearchHeaderSection.setDropdownSelection`) : la branche `field` nettoie
 * d'abord toutes les clés `${filterId}:*` (pas d'accumulation avec un multiple
 * déjà coché), résout le field par option (`option.field ?? filter.field`) ;
 * `optionIds` vide → suppression. Branche non-`field` → `selectedFilters`.
 */
export function dropdownFilterToState(
  setSelectedFilters: (updater: SelectedUpdater) => void,
  setSearchByFields: (updater: SearchByFieldsUpdater) => void,
  filter: DropdownFilterConfig,
  optionIds: string[],
): void {
  if (filter.field) {
    const fieldName = filter.field;
    setSearchByFields((prev) => {
      const prefix = `${filter.id}:`;
      const cleaned = Object.fromEntries(
        Object.entries(prev).filter(([key]) => !key.startsWith(prefix)),
      );
      if (!optionIds.length) return cleaned;
      const next = { ...cleaned };
      for (const id of optionIds) {
        const option = (filter.options ?? []).find((o) => o.id === id);
        if (!option) continue;
        // `variants` : toutes les graphies regroupées derrière la valeur affichée (source dynamique).
        // Filtrer sur la seule graphie retenue laisserait de côté les fiches portant « LE PORT » ou
        // « Le port » quand l'option affiche « Le Port » — trois écritures qui coexistent en base. On
        // interroge donc le GROUPE entier ; sans variantes, le comportement est inchangé.
        const variantes = (option as { variants?: string[] }).variants;
        next[keyFor(filter.id, id)] = dropdownOptionEntry(filter, fieldName, option, variantes);
      }
      return next;
    });
  } else {
    setSelectedFilters((prev) => {
      const next = { ...prev };
      if (!optionIds.length) {
        delete next[filter.id];
        return next;
      }
      next[filter.id] = optionIds;
      return next;
    });
  }
}

/** Lit une valeur `serverData` par chemin (dot-path, ex. `address.postalCode`). */
export function resolveServerDataPath(
  serverData: Record<string, unknown> | undefined,
  path: string,
): unknown {
  if (!serverData) return undefined;
  return path
    .split(".")
    .reduce<unknown>((acc, key) => (acc as Record<string, unknown> | undefined)?.[key], serverData);
}

/**
 * Tokens affichables/filtrables d'une valeur de champ : tableau → strings,
 * chaîne « a, b » → ["a","b"] (multi-valeurs), number/boolean → [String].
 * Agnostique : gère aussi bien les champs `coerce:stringArray` que les chaînes.
 */
export function toFacetTokens(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((v) => String(v).trim()).filter((v) => v.length > 0);
  }
  if (typeof value === "string") {
    return value
      .split(",")
      .map((v) => v.trim())
      .filter((v) => v.length > 0);
  }
  if (typeof value === "number" || typeof value === "boolean") return [String(value)];
  return [];
}

/**
 * Sépare les filtres VISIBLES selon leur rendu (`display`, opt-in) : la rangée de boutons
 * (`"buttons"`) sort de la barre ET de la Sheet mobile. Sans `display`, un filtre reste dans la
 * barre — c'est le rendu historique de tous les bandeaux du parc, qu'aucune config n'a à redéclarer.
 */
export function partitionDropdownFilters<F extends { id: string; display?: "dropdown" | "buttons" }>(
  filters: readonly F[],
): { bar: F[]; buttons: F[] } {
  const bar: F[] = [];
  const buttons: F[] = [];
  for (const f of filters) (f.display === "buttons" ? buttons : bar).push(f);
  return { bar, buttons };
}

/** Un choix de la rangée de boutons ; `id` vide = « Tous » (aucune option sélectionnée). */
export interface ButtonFilterChoice {
  id: string;
  label: string;
}

/**
 * Choix d'un filtre rendu en boutons : « Tous » d'abord (libellé `allLabel`, sinon `allFallback`),
 * puis une entrée par option, dans l'ordre déclaré. Choix UNIQUE : la rangée remplace la sélection
 * au lieu de l'ajouter — une combinaison « acteurs ET projets » n'aurait pas de bouton pour l'afficher.
 */
export function buttonFilterChoices(
  filter: Pick<DropdownFilterConfig, "allLabel" | "options">,
  translate: (value: NonNullable<DropdownFilterConfig["allLabel"]>) => string,
  allFallback: string,
): ButtonFilterChoice[] {
  return [
    { id: "", label: filter.allLabel ? translate(filter.allLabel) : allFallback },
    ...filter.options.map((o) => ({ id: o.id, label: translate(o.label) })),
  ];
}
