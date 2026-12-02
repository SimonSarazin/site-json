/**
 * Dates de début et d'échéance avec heure (`DateTimePicker`) : deux cellules, à placer dans la
 * grille de la section. Les valeurs sont des chaînes ISO 8601, `""` quand le champ est vidé.
 * Mois abrégé (« 11 nov. 2026 09:45 ») : trois champs tiennent sur une ligne.
 */
import { DateTimePicker } from "@/components/ui/datetime-picker";
import { Label } from "@/components/ui/label";
import { useT } from "@/hooks/useT";

interface ActionDateTimeFieldsProps {
  idPrefix: string;
  startDate: string;
  endDate: string;
  onStartDateChange: (iso: string) => void;
  onEndDateChange: (iso: string) => void;
  /** Messages déjà traduits. */
  startError?: string;
  endError?: string;
  disabled?: boolean;
}

const DISPLAY_FORMAT = { hour24: "PP HH:mm" };

function toDate(iso: string): Date | undefined {
  if (!iso) return undefined;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export function ActionDateTimeFields({
  idPrefix,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  startError,
  endError,
  disabled,
}: ActionDateTimeFieldsProps) {
  const t = useT("modules/cagnotte");
  const start = toDate(startDate);
  return (
    <>
      <div className="min-w-0 space-y-2">
        <Label htmlFor={`${idPrefix}-start-date`}>{String(t("ActionFields.dates.start"))}</Label>
        <DateTimePicker
          id={`${idPrefix}-start-date`}
          value={start}
          onChange={(date) => onStartDateChange(date ? date.toISOString() : "")}
          granularity="minute"
          displayFormat={DISPLAY_FORMAT}
          clearable
          disabled={disabled}
          placeholder={String(t("ActionFields.dates.placeholder"))}
        />
        {startError ? <p className="text-xs text-destructive">{startError}</p> : null}
      </div>
      <div className="min-w-0 space-y-2">
        <Label htmlFor={`${idPrefix}-end-date`}>{String(t("ActionFields.dates.end"))}</Label>
        <DateTimePicker
          id={`${idPrefix}-end-date`}
          value={toDate(endDate)}
          onChange={(date) => onEndDateChange(date ? date.toISOString() : "")}
          min={start}
          granularity="minute"
          displayFormat={DISPLAY_FORMAT}
          clearable
          disabled={disabled}
          placeholder={String(t("ActionFields.dates.placeholder"))}
        />
        {endError ? <p className="text-xs text-destructive">{endError}</p> : null}
      </div>
    </>
  );
}
