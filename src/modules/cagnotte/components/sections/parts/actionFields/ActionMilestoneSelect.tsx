/**
 * Sélecteur du jalon d'une action : « Aucun », les jalons non clos du projet, et le jalon
 * actuel même s'il est clos ou introuvable — qui reste ainsi intact tant qu'on n'y touche pas.
 */
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useT } from "@/hooks/useT";
import type { ActionMilestoneOption } from "@/modules/cagnotte/types";

/** Radix Select refuse une valeur vide : « Aucun » passe par une valeur réservée. */
const NONE = "__none__";

interface ActionMilestoneSelectProps {
  id: string;
  /** `""` = sans jalon. */
  value: string;
  onChange: (milestoneId: string) => void;
  milestones: readonly ActionMilestoneOption[];
  disabled?: boolean;
}

export function ActionMilestoneSelect({ id, value, onChange, milestones, disabled }: ActionMilestoneSelectProps) {
  const t = useT("modules/cagnotte");
  const options = milestones.filter((milestone) => milestone.status !== "close" || milestone.milestoneId === value);
  const isMissing = !!value && !milestones.some((milestone) => milestone.milestoneId === value);

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{String(t("ActionFields.milestone.label"))}</Label>
      <Select
        value={value || NONE}
        onValueChange={(next) => onChange(next === NONE ? "" : next)}
        disabled={disabled}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>{String(t("ActionFields.milestone.none"))}</SelectItem>
          {options.map((milestone) => (
            <SelectItem key={milestone.milestoneId} value={milestone.milestoneId}>
              {milestone.name}
            </SelectItem>
          ))}
          {isMissing ? (
            <SelectItem value={value}>{String(t("ActionFields.milestone.missing"))}</SelectItem>
          ) : null}
        </SelectContent>
      </Select>
    </div>
  );
}
