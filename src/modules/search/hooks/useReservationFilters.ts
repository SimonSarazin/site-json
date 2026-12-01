import { useCallback, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router";
import { usePageFiltersOptional } from "../contexts/pageFilters";
import { orgaReservationsIndex } from "../lib/reservationHours";
import {
  countedReservations,
  effectiveValues,
  PLANNED_VALUES,
  requestedValues,
  reservationFilterClause,
  reservationFilterOptions,
  valuesFromParam,
  type ReservationFilterBy,
  type ReservationFilterOption,
} from "../lib/reservationFilters";
import { activeSlotParam, localIsoDay, withSlotEntry } from "../lib/slotFilter";
import type { ReservationFiltersConf } from "../schema";
import { useResourceLabelsQuery } from "./useResourceLabelsQuery";
import { useResourcesInPerimeterQuery } from "./useResourcesInPerimeterQuery";
import { useSlotReservationsQuery } from "./useSlotReservationsQuery";

/** Aucun identifiant tant que rien n'est lu — une référence stable pour les clés de cache. */
const AUCUN: string[] = [];

/** Options du filtre « Créneaux » : fixes, libellées par le contrôle. */
const PLANNED_OPTIONS: ReservationFilterOption[] = PLANNED_VALUES.map((value) => ({ value, label: value }));

export interface ReservationFilterState {
  id: string;
  label: ReservationFiltersConf["filters"][number]["label"];
  by: ReservationFilterBy;
  /** Options lues dans les réservations (vides tant qu'elles ne sont pas lues, sauf « Créneaux »). Libellés des
   *  jours et des créneaux à traduire par le contrôle. */
  options: ReservationFilterOption[];
  /** Valeurs DEMANDÉES (URL), même en attente des réservations. */
  selected: string[];
  /** Valeurs EFFECTIVEMENT appliquées (pastilles, compteur), lues dans l'état partagé. */
  applied: string[];
  /** Demandé mais pas encore publié. */
  pending: boolean;
}

/**
 * Filtres « par réservations » d'un annuaire (`searchHeader.reservationFilters`) : entrées `PageFilters` + params
 * d'URL, sur le modèle de `useUsageFilter`. Les valeurs DEMANDÉES se lisent dans l'URL ; les organisations
 * retenues ne sont PUBLIÉES qu'une fois les réservations et le périmètre d'équipements lus — jamais de pastille
 * pour un filtre qui ne filtre pas encore. Les réservations sont celles des heures des cartes (même requête, en
 * cache), le périmètre le même contrôle que la fiche : aucune requête de plus, sauf les libellés des équipements.
 *
 * À monter UNE SEULE FOIS par bandeau.
 */
export function useReservationFilters(conf: ReservationFiltersConf | undefined) {
  const pageFilters = usePageFiltersOptional();
  const setSearchByFields = pageFilters?.setSearchByFields;
  const searchByFields = pageFilters?.searchByFields;
  const [searchParams, setSearchParams] = useSearchParams();
  const enabled = Boolean(conf && setSearchByFields);

  const reservations = useSlotReservationsQuery(conf?.reservations, enabled);
  const data = reservations.data;
  const reservedIds = data ? orgaReservationsIndex(data).reservedIds : AUCUN;
  const perimetre = useResourcesInPerimeterQuery(
    reservedIds,
    conf?.poiFilters ? { poiFilters: conf.poiFilters } : undefined,
  );
  const today = useMemo(() => localIsoDay(new Date()), []);
  // Comptées seulement une fois le périmètre connu : pendant son chargement, `allowed` est VIDE.
  const waitingPerimeter = perimetre.isLoading || perimetre.isError;
  const counted = useMemo(
    () => (data && !waitingPerimeter ? countedReservations(data, today, perimetre.allowed) : null),
    [data, waitingPerimeter, perimetre.allowed, today],
  );

  const wantsResources = Boolean(conf?.filters.some((f) => f.by === "resource"));
  const countedResourceIds = useMemo(
    () => (counted ? [...new Set(counted.flatMap((r) => r.resourceIds))] : AUCUN),
    [counted],
  );
  const labels = useResourceLabelsQuery(countedResourceIds, enabled && wantsResources);

  // Valeurs demandées, lues dans l'URL (une activité ramenée à sa clé). Un autre param qui change refait ce
  // calcul négligeable ; la publication, elle, ne bouge pas : `withSlotEntry` rend l'état précédent quand rien
  // ne change.
  const requested = useMemo(
    () => new Map((conf?.filters ?? []).map((f) => [f.id, requestedValues(f.by, searchParams.get(f.id))])),
    [conf, searchParams],
  );

  useEffect(() => {
    if (!conf || !setSearchByFields) return;
    setSearchByFields((prev) => {
      let next = prev;
      for (const f of conf.filters) {
        // Les valeurs qui filtrent : « avec » et « sans » ensemble, ou une valeur inconnue, ne filtrent rien.
        const values = effectiveValues(f.by, requested.get(f.id) ?? []);
        if (values.length === 0) {
          next = withSlotEntry(next, f.id, null, []);
          continue;
        }
        // En attente des réservations ou du périmètre : l'entrée déjà publiée reste, rien de neuf n'est publié.
        if (!counted) continue;
        const clause = reservationFilterClause(counted, f.by, values);
        next = clause
          ? withSlotEntry(next, f.id, values.join(","), clause.ids, clause.type)
          : withSlotEntry(next, f.id, null, []);
      }
      return next;
    });
  }, [conf, setSearchByFields, requested, counted]);

  const error = enabled && ((reservations.isError && !data) || perimetre.isError);
  const { isError: reservationsError, refetch: refetchReservations } = reservations;
  const { isError: perimeterError, refetch: refetchPerimeter } = perimetre;
  // Nouvel essai de ce qui a échoué : les réservations, le périmètre, ou les deux.
  const retry = useCallback(() => {
    if (reservationsError) void refetchReservations();
    if (perimeterError) void refetchPerimeter();
  }, [reservationsError, refetchReservations, perimeterError, refetchPerimeter]);

  const apply = useCallback(
    (id: string, values: readonly string[]) => {
      const normalized = valuesFromParam(values.join(","));
      setSearchParams(
        (prev) => {
          const params = new URLSearchParams(prev);
          if (normalized.length > 0) params.set(id, normalized.join(","));
          else params.delete(id);
          return params;
        },
        { replace: true, preventScrollReset: true },
      );
    },
    [setSearchParams],
  );

  const filters = useMemo<ReservationFilterState[]>(
    () =>
      (conf?.filters ?? []).map((f) => {
        const selected = requested.get(f.id) ?? [];
        const applied = valuesFromParam(activeSlotParam(searchByFields ?? {}, f.id));
        const options =
          f.by === "planned"
            ? PLANNED_OPTIONS
            : counted
              ? reservationFilterOptions(counted, f.by, (value) => (f.by === "resource" ? labels.get(value) : undefined))
              : [];
        return {
          id: f.id,
          label: f.label,
          by: f.by,
          options,
          selected,
          applied,
          pending: !error && effectiveValues(f.by, selected).join(",") !== applied.join(","),
        };
      }),
    [conf, requested, searchByFields, counted, labels, error],
  );

  return {
    enabled,
    filters,
    /** Options en cours de lecture (réservations ou périmètre). */
    loading: enabled && !counted && !error,
    error,
    retry,
    apply,
    /** Nombre de VALEURS appliquées — même compte que les pastilles des listes déroulantes. */
    appliedCount: filters.reduce((n, f) => n + f.applied.length, 0),
  };
}
