/**
 * Paramètres GET additionnels de `AGENDA_GET_PDF` dérivés des filtres ACTIFS de la page — chaque champ
 * de `fields` (territoires, publics, thèmes…) devient un paramètre GET homonyme en CSV (le backend,
 * `GetPdfAction.php`, filtre tout paramètre GET non réservé en `$in` insensible à la casse sur le champ
 * Mongo top-level du même nom) et `startDate` (borne BASSE `$gte`, seule bornes supportée par le
 * endpoint à ce jour). Un champ vide n'émet pas de clé, pour ne pas filtrer sur une valeur sans objet.
 *
 * `nestedFields` : champs Mongo NESTED dont le nom contient un point (ex. "address.addressLocality",
 * le champ du filtre "Villes") — PHP remplace les points par des underscores dans les clés `$_GET`
 * TOP-LEVEL, donc ces champs ne peuvent pas passer par `fields` (ils y seraient mangled et ne
 * matcheraient jamais le vrai champ). Ils passent par le paramètre `filter` dédié de `AGENDA_GET_PDF`
 * (objet, sérialisé par axios en notation tableau `filter[address.addressLocality][]=…`, PAS soumise
 * au même mangling : seules les clés de variable top-level sont sanitizées, pas les clés de tableau
 * internes) — cf. `Document de spécification — Filtre « Villes » absent de l'export PDF agenda
 * (backend communecter).md`, backend déployé.
 *
 * `labels` : libellé AFFICHABLE (« Territoires », « Villes »…) de chaque champ actif ci-dessus, posé
 * par `pageFilters.fieldLabels` (cf. `SearchHeaderSection.tsx`) — émis en `filterLabels`, même notation
 * tableau que `filter` (clé = nom du champ, pointé ou non), pour que le PDF affiche le même mot que la
 * barre de filtres plutôt que le nom brut du champ Mongo. Un champ sans libellé connu n'émet aucune
 * clé : le backend retombe sur son propre nom de champ capitalisé (cf. `Document de spécification —
 * Filtres actifs affichés dans le titre du PDF imprimable de l'agenda (backend communecter).md`).
 */
export function buildAgendaPdfExportParams(filters?: {
  fields?: Record<string, string[]>;
  nestedFields?: Record<string, string[]>;
  startDate?: string;
  labels?: Record<string, string>;
}): Record<string, unknown> {
  const params: Record<string, unknown> = {};
  for (const [field, values] of Object.entries(filters?.fields ?? {})) {
    if (values.length) params[field] = values.join(",");
  }
  const filter: Record<string, string[]> = {};
  for (const [field, values] of Object.entries(filters?.nestedFields ?? {})) {
    if (values.length) filter[field] = values;
  }
  if (Object.keys(filter).length) params.filter = filter;
  if (filters?.startDate) params.startDate = filters.startDate;
  if (filters?.labels && Object.keys(filters.labels).length) params.filterLabels = filters.labels;
  return params;
}
