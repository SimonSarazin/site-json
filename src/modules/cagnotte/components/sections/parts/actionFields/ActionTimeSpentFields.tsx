/**
 * Temps passé (minutes) et son partage : divisé entre les contributeurs, ou vécu par chacun
 * (réunion, atelier). Quand l'action a des sous-tâches, le temps est leur somme : lecture seule.
 */
import type { ComponentProps } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useT } from "@/hooks/useT";
import type { ActionTimeSharing } from "@/modules/cagnotte/types";

interface ActionTimeSpentFieldsProps {
  id: string;
  /** Props de l'input minutes (typiquement `form.register("timeSpent", …)`). */
  minutesProps: ComponentProps<typeof Input>;
  /** Temps calculé à partir des sous-tâches cochées. */
  fromSubtasks?: boolean;
  sharing: ActionTimeSharing;
  onSharingChange: (sharing: ActionTimeSharing) => void;
  /** Case du partage affichée (défaut) ; masquée, la valeur enregistrée reste. */
  showSharing?: boolean;
  /** Message déjà traduit. */
  error?: string;
  disabled?: boolean;
}

export function ActionTimeSpentFields({
  id,
  minutesProps,
  fromSubtasks = false,
  sharing,
  onSharingChange,
  showSharing = true,
  error,
  disabled,
}: ActionTimeSpentFieldsProps) {
  const t = useT("modules/cagnotte");
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:items-start">
      <div className="space-y-2">
        <Label htmlFor={id}>{String(t("ActionFields.timeSpent.label"))}</Label>
        <Input
          id={id}
          type="number"
          min={0}
          step="1"
          {...minutesProps}
          readOnly={fromSubtasks}
          disabled={disabled}
          aria-invalid={!!error}
          className={fromSubtasks ? "bg-muted" : undefined}
        />
        {fromSubtasks ? (
          <p className="text-xs text-muted-foreground">{String(t("ActionFields.timeSpent.fromSubtasks"))}</p>
        ) : null}
        {error ? <p className="text-xs text-destructive">{error}</p> : null}
      </div>
      {showSharing ? (
        <label className="flex items-start gap-2.5 text-sm sm:pt-7" htmlFor={`${id}-sharing`}>
          <Checkbox
            id={`${id}-sharing`}
            checked={sharing === "each"}
            onCheckedChange={(checked) => onSharingChange(checked === true ? "each" : "split")}
            disabled={disabled}
            className="mt-0.5"
          />
          <span>
            {String(t("ActionFields.timeSpent.sharing"))}
            <span className="block text-xs text-muted-foreground">
              {String(t("ActionFields.timeSpent.sharingHint"))}
            </span>
          </span>
        </label>
      ) : null}
    </div>
  );
}
