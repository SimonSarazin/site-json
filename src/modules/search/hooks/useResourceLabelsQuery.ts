import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useCocolight } from "@/hooks/useCocolight";
import { SEARCH_QUERY_KEYS } from "../constants/queryKeys";
import { resourceLabel } from "../lib/reservationFilters";
import { searchCostumEach, type PoiSearchHost } from "./useResourcesInPerimeterQuery";

/** Champ textuel du document brut (`serverData`), jamais de l'objet du SDK. */
function textOf(result: unknown, field: string): string | undefined {
  const value = (result as { serverData?: Record<string, unknown> }).serverData?.[field];
  return typeof value === "string" ? value : undefined;
}

/**
 * Libellé de chaque équipement `ids` (`resourceLabel` : nom, puis établissement) — le finder d'une réservation
 * ne garde que le nom, ambigu (« Gymnase » de deux lycées). Recherche HORS costum (`notSourceKey`), comme les
 * types des fiches usagères : un équipement réservé peut vivre sous un autre costum que le site. `ids` vide →
 * AUCUN appel : le backend ignore un `$in` vide et renverrait tous les équipements.
 */
export async function fetchResourceLabels(entity: PoiSearchHost, ids: readonly string[]): Promise<Map<string, string>> {
  const sorted = [...new Set(ids)].sort();
  const labels = new Map<string, string>();
  if (sorted.length === 0) return labels;

  await searchCostumEach(
    entity,
    {
      notSourceKey: true,
      searchType: ["poi"],
      filters: { _id: { $in: sorted } },
      // "collection" OBLIGATOIRE, comme pour `searchCostumIds` : sans lui, le SDK élimine les résultats.
      fields: ["collection", "name", "inst_nom"],
    },
    (r) => {
      const id = (r as { id?: unknown }).id;
      const label = resourceLabel(textOf(r, "name"), textOf(r, "inst_nom"));
      if (typeof id === "string" && label) labels.set(id, label);
    },
  );
  return labels;
}

const NO_LABELS: ReadonlyMap<string, string> = new Map();

/**
 * Libellés des équipements `ids`, pour les options du filtre « Équipement » d'un annuaire. Toujours une table :
 * vide sans identifiant, pendant le chargement ou sur un échec — le filtre garde alors le nom du finder, il
 * reste utilisable.
 */
export function useResourceLabelsQuery(ids: readonly string[], enabled = true) {
  const { entity } = useCocolight();
  const sortedIds = useMemo(() => [...new Set(ids)].sort(), [ids]);
  const query = useQuery<Map<string, string>>({
    queryKey: SEARCH_QUERY_KEYS.RESOURCE_LABELS(sortedIds),
    enabled: Boolean(entity && enabled && sortedIds.length > 0),
    staleTime: 5 * 60 * 1000,
    queryFn: () => (entity ? fetchResourceLabels(entity, sortedIds) : new Map()),
  });
  return (query.data as ReadonlyMap<string, string> | undefined) ?? NO_LABELS;
}
