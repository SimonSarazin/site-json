/** Priorité d'une action (`importance`) : aucune, basse, moyenne ou urgente. */
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import { ACTION_IMPORTANCES } from "@/modules/cagnotte/types";

/** Radix Select refuse une valeur vide : « Aucune » passe par une valeur réservée. */
const NONE = "__none__";

const COLORS: Record<string, string> = { low: "bg-chart-3", medium: "bg-chart-4", urgent: "bg-destructive" };

function Dot({ importance }: { importance: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("size-2 shrink-0 rounded-full", COLORS[importance] ?? "border border-muted-foreground/60")}
    />
  );
}

interface ActionImportanceSelectProps {
  id: string;
  /** `""` = aucune priorité. Une valeur hors liste est conservée telle quelle. */
  value: string;
  onChange: (importance: string) => void;
  disabled?: boolean;
}

export function ActionImportanceSelect({ id, value, onChange, disabled }: ActionImportanceSelectProps) {
  const t = useT("modules/cagnotte");
  const isCustom = !!value && !(ACTION_IMPORTANCES as readonly string[]).includes(value);

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{String(t("ActionFields.importance.label"))}</Label>
      <Select
        value={value || NONE}
        onValueChange={(next) => onChange(next === NONE ? "" : next)}
        disabled={disabled}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>
            <Dot importance="" />
            {String(t("ActionFields.importance.none"))}
          </SelectItem>
          {ACTION_IMPORTANCES.map((importance) => (
            <SelectItem key={importance} value={importance}>
              <Dot importance={importance} />
              {String(t(`ActionFields.importance.${importance}`))}
            </SelectItem>
          ))}
          {isCustom ? (
            <SelectItem value={value}>
              <Dot importance={value} />
              {value}
            </SelectItem>
          ) : null}
        </SelectContent>
      </Select>
    </div>
  );
}
