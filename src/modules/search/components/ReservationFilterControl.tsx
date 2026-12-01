import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MultiCombobox } from "@/components/ui/multi-combobox";
import { Spinner } from "@/components/ui/spinner";
import type { useT } from "@/hooks/useT";
import type { ReservationFilterState } from "../hooks/useReservationFilters";
import { reservationOptionLabel } from "../lib/reservationFilters";

/**
 * Un filtre « par réservations » d'un annuaire (`searchHeader.reservationFilters`) : le même combobox multiple
 * que les listes déroulantes du bandeau (coche à droite, reste ouvert, recherche au-delà de quelques options).
 * Sablier tant qu'un choix attend les réservations — les états de `useReservationFilters`.
 */
export function ReservationFilterControl({
  filter,
  label,
  loading,
  onChange,
  triggerClassName,
  t,
}: {
  filter: ReservationFilterState;
  label: string;
  /** Options en cours de lecture : la liste vide le dit plutôt que « Aucun résultat ». */
  loading: boolean;
  onChange: (values: string[]) => void;
  triggerClassName: string;
  t: ReturnType<typeof useT>;
}) {
  const options = filter.options.map((o) => {
    const text = reservationOptionLabel(filter.by, o, t);
    return { id: o.value, label: text, searchText: text };
  });
  const seul = filter.selected.length === 1 ? options.find((o) => o.id === filter.selected[0]) : undefined;
  const trigger =
    filter.selected.length === 0 ? label : seul ? seul.searchText : `${label} (${filter.selected.length})`;

  return (
    <div className="flex w-full items-center gap-2 lg:w-auto">
      <MultiCombobox
        options={options}
        selected={filter.selected}
        onToggle={(id) =>
          onChange(filter.selected.includes(id) ? filter.selected.filter((v) => v !== id) : [...filter.selected, id])
        }
        allLabel={t("Tous")}
        onClear={() => onChange([])}
        searchPlaceholder={t("Rechercher…")}
        noResultLabel={loading ? t("ReservationFilters.pending") : t("Aucun résultat")}
        moreLabel={(n) => t("+{{count}} autres — précisez la recherche", undefined, { count: n })}
        contentClassName="w-72"
      >
        <Button variant="outline" className={triggerClassName}>
          <span className="truncate">{trigger}</span>
          <ChevronDown className="ml-2 h-4 w-4 shrink-0" />
        </Button>
      </MultiCombobox>
      {filter.pending && <Spinner className="h-4 w-4 shrink-0" label={t("ReservationFilters.pending")} />}
    </div>
  );
}
