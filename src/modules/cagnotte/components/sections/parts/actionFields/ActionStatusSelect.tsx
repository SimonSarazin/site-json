/** Statut d'une action parmi les six statuts visibles de la fiche (`ACTION_VISIBLE_STATUSES`). */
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
import { ACTION_VISIBLE_STATUSES, type ActionVisibleStatus } from "@/modules/cagnotte/types";

const COLORS: Record<ActionVisibleStatus, string> = {
  todo: "bg-muted-foreground",
  next: "bg-chart-5",
  tracking: "bg-chart-1",
  totest: "bg-chart-4",
  discuter: "bg-chart-2",
  done: "bg-chart-3",
};

interface ActionStatusSelectProps {
  id: string;
  value: ActionVisibleStatus;
  onChange: (status: ActionVisibleStatus) => void;
  disabled?: boolean;
}

export function ActionStatusSelect({ id, value, onChange, disabled }: ActionStatusSelectProps) {
  const t = useT("modules/cagnotte");
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{String(t("ActionFields.status.label"))}</Label>
      <Select value={value} onValueChange={(next) => onChange(next as ActionVisibleStatus)} disabled={disabled}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {ACTION_VISIBLE_STATUSES.map((status) => (
            <SelectItem key={status} value={status}>
              <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", COLORS[status])} />
              {String(t(`ActionFields.status.${status}`))}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
