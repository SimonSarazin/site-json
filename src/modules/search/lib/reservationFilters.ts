import { activeSlots } from "@/modules/observatoire/usage";
import type { ReservationFiltersConf } from "../schema";
import { normalizeFilterValue } from "./dropdownFilters";
import type { Reservation } from "./reservations";
import { DAY_KEYS, type DayKey } from "./schedules";
import { EXCLUDE_TYPE, INCLUDE_TYPE } from "./searchByFieldsToQuery";

/**
 * Filtres d'un annuaire d'usagers tirés des RÉSERVATIONS (`searchHeader.reservationFilters`) : activité,
 * équipement, jour de pratique, avec ou sans créneau. Une organisation ne porte en base ni activité ni jour :
 * ils vivent dans ses réservations. Le bandeau publie donc des IDENTIFIANTS d'organisations (`_id`), comme le
 * filtre de statut (`usageFilter.ts`) — la logique pure ici, la publication dans `useReservationFilters`.
 *
 * Mêmes règles que la bande des cartes, le tri, les KPI et les heures :
 * - créneaux en cours ou à venir, de durée positive (`activeSlots`, le contraire du « sans planning ») ;
 * - l'organisation d'une réservation est son `userId`, comme le périmètre de l'annuaire (`reservationUserIds`) ;
 * - seuls comptent les équipements du périmètre (`allowed`, `null` = tous).
 *
 * Une activité se compare par sa CLÉ (`normalizeFilterValue` : casse, accents, apostrophes, espaces), la règle
 * d'égalité des listes dynamiques : « Football » et « football » font une seule option, qui retient les deux.
 */
export type ReservationFilterBy = ReservationFiltersConf["filters"][number]["by"];

/** Valeurs du filtre « Créneaux » : avec un créneau en cours ou à venir, ou sans. */
export const PLANNED_VALUES = ["avec", "sans"] as const;

/** Séparateurs d'activités : « | » des valeurs accumulées par l'import des plannings (comme pour le type
 *  d'usager), et la virgule — qui sépare aussi les valeurs d'un filtre dans l'URL : aucune option n'en contient. */
const SEPARATEURS = /[|,]/;

/**
 * Réservations qui comptent : rattachées à une organisation, réduites à leurs créneaux en cours ou à venir et
 * aux équipements du périmètre. Une réservation sans créneau ou sans équipement restant disparaît.
 */
export function countedReservations(
  reservations: readonly Reservation[],
  today: string,
  allowed: readonly string[] | null,
): Reservation[] {
  const perimetre = allowed ? new Set(allowed) : null;
  const out: Reservation[] = [];
  for (const r of reservations) {
    if (!r.userId) continue;
    const slots = activeSlots(r, today);
    if (slots.length === 0) continue;
    const resources = perimetre ? r.resources.filter((res) => perimetre.has(res.id)) : r.resources;
    if (resources.length === 0) continue;
    out.push({ ...r, slots, resources, resourceIds: resources.map((res) => res.id) });
  }
  return out;
}

function activitiesOf(r: Reservation): string[] {
  return (r.activity ?? "").split(SEPARATEURS).map((a) => a.trim()).filter(Boolean);
}

/** Valeurs d'une réservation pour un filtre : les clés de ses activités, ses équipements ou les jours de ses
 *  créneaux. */
function valuesOf(r: Reservation, by: Exclude<ReservationFilterBy, "planned">): string[] {
  if (by === "activity") return activitiesOf(r).map(normalizeFilterValue).filter(Boolean);
  if (by === "resource") return r.resourceIds;
  return r.slots.map((s) => s.day);
}

/**
 * Graphie affichée de chaque activité, par clé : la plus fréquente dans les réservations comptées ; à égalité,
 * la première dans l'ordre des caractères (« DANSE » avant « Danse »). Même règle que le regroupement des
 * graphies par le serveur des listes dynamiques (`costum/co/listvalues`).
 */
function activitySpellings(counted: readonly Reservation[]): Map<string, string> {
  const vues = new Map<string, Map<string, number>>();
  for (const r of counted) {
    for (const activity of activitiesOf(r)) {
      const key = normalizeFilterValue(activity);
      if (!key) continue;
      const graphies = vues.get(key) ?? new Map<string, number>();
      graphies.set(activity, (graphies.get(activity) ?? 0) + 1);
      vues.set(key, graphies);
    }
  }
  const retenues = new Map<string, string>();
  for (const [key, graphies] of vues) {
    let retenue = "";
    let n = 0;
    for (const [graphie, count] of graphies) {
      if (count > n || (count === n && graphie < retenue)) {
        retenue = graphie;
        n = count;
      }
    }
    retenues.set(key, retenue);
  }
  return retenues;
}

export interface ReservationFilterOption {
  value: string;
  label: string;
}

/**
 * Options d'un filtre, lues dans les réservations comptées — aucune liste figée qui dériverait. `labelOf` donne
 * le libellé d'une valeur : nom de l'équipement, nom du jour ; à défaut (`undefined`), la graphie la plus
 * fréquente de l'activité (sa valeur est sa clé), ou le nom de l'équipement dans le finder. Jours dans l'ordre de
 * la semaine, le reste par libellé.
 */
export function reservationFilterOptions(
  counted: readonly Reservation[],
  by: Exclude<ReservationFilterBy, "planned">,
  labelOf: (value: string) => string | undefined,
): ReservationFilterOption[] {
  const fallback = by === "activity" ? activitySpellings(counted) : new Map<string, string>();
  if (by !== "activity") {
    for (const r of counted) {
      if (by === "resource") {
        for (const res of r.resources) if (!fallback.get(res.id)) fallback.set(res.id, res.name ?? "");
      } else {
        for (const v of valuesOf(r, by)) if (!fallback.has(v)) fallback.set(v, v);
      }
    }
  }
  const options = [...fallback].map(([value, raw]) => ({ value, label: labelOf(value) ?? (raw || value) }));
  if (by === "day") {
    const rank = (v: string) => DAY_KEYS.indexOf(v as DayKey);
    return options.sort((a, b) => rank(a.value) - rank(b.value));
  }
  return options.sort((a, b) => a.label.localeCompare(b.label, "fr", { sensitivity: "base" }));
}

/** Organisations qui ont au moins une réservation comptée, triées. */
function userIdsOf(counted: readonly Reservation[]): string[] {
  return [...new Set(counted.map((r) => r.userId).filter((id): id is string => Boolean(id)))].sort();
}

/**
 * Valeurs qui FILTRENT parmi celles demandées : pour « Créneaux », les seules connues, et aucune quand « avec » et
 * « sans » sont cochés ensemble (tout le monde). Ce qu'on publie et ce à quoi on compare l'entrée publiée — sans
 * quoi une demande qui ne filtre rien attendrait sans fin.
 */
export function effectiveValues(by: ReservationFilterBy, values: readonly string[]): string[] {
  if (by !== "planned") return [...values];
  const known = values.filter((v) => (PLANNED_VALUES as readonly string[]).includes(v));
  return known.length === PLANNED_VALUES.length ? [] : known;
}

/**
 * Clause d'un filtre, sur `_id` : les organisations dont une réservation comptée porte l'une des `values` (OU
 * dans un filtre ; plusieurs filtres se croisent dans `searchByFieldsToQuery`). « Créneaux » : `avec` → celles
 * qui en ont ; `sans` → toutes les autres (exclusion). `null` = pas de filtre : aucune valeur, ou « avec » et
 * « sans » ensemble.
 */
export function reservationFilterClause(
  counted: readonly Reservation[],
  by: ReservationFilterBy,
  values: readonly string[],
): { type: typeof INCLUDE_TYPE | typeof EXCLUDE_TYPE; ids: string[] } | null {
  if (values.length === 0) return null;
  if (by === "planned") {
    const avec = values.includes("avec");
    if (avec === values.includes("sans")) return null;
    return { type: avec ? INCLUDE_TYPE : EXCLUDE_TYPE, ids: userIdsOf(counted) };
  }
  const wanted = new Set(by === "activity" ? values.map(normalizeFilterValue) : values);
  const ids = new Set<string>();
  for (const r of counted) {
    if (r.userId && valuesOf(r, by).some((v) => wanted.has(v))) ids.add(r.userId);
  }
  return { type: INCLUDE_TYPE, ids: [...ids].sort() };
}

type Translate = (key: string) => string;

/** Libellé affiché d'une option — contrôle et pastilles : nom du jour, « avec / sans créneau », sinon celui des
 *  données (activité saisie, équipement). */
export function reservationOptionLabel(by: ReservationFilterBy, option: ReservationFilterOption, t: Translate): string {
  if (by === "day") return t(`days.${option.value}`);
  if (by === "planned") return t(`ReservationFilters.${option.value}`);
  return option.label;
}

/**
 * Libellé d'un équipement dans le filtre : son nom, suivi de son établissement (`inst_nom`) quand il en a un
 * autre — plusieurs équipements s'appellent « Gymnase ».
 */
export function resourceLabel(name: string | undefined, establishment: string | undefined): string | undefined {
  const nom = name?.trim();
  const etablissement = establishment?.trim();
  if (!nom) return etablissement || undefined;
  if (!etablissement || etablissement.localeCompare(nom, "fr", { sensitivity: "base" }) === 0) return nom;
  return `${nom} · ${etablissement}`;
}

/** Valeurs d'un filtre lues dans l'URL (`?jour=friday,monday`) : sans doublon, triées — la même écriture
 *  pour le choix et pour l'entrée publiée, qu'on compare. Une valeur ne contient pas de virgule. */
export function valuesFromParam(raw: string | null | undefined): string[] {
  return [...new Set((raw ?? "").split(",").map((v) => v.trim()).filter(Boolean))].sort();
}

/** Valeurs DEMANDÉES d'un filtre, lues dans l'URL : une activité est ramenée à sa clé, celle de son option —
 *  `?activite=FOOTBALL` coche « Football » et filtre comme elle. */
export function requestedValues(by: ReservationFilterBy, raw: string | null | undefined): string[] {
  const values = valuesFromParam(raw);
  return by === "activity" ? valuesFromParam(values.map(normalizeFilterValue).join(",")) : values;
}
