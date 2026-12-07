import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useT } from "@/hooks/useT";

import { DUPLICATE_DISPLAY_LIMIT, type SubmitCheck } from "../lib/entityDuplicates";
import { DuplicateMatchRow } from "./DuplicateMatchRow";

interface DuplicateSubmitDialogProps {
  open: boolean;
  check: SubmitCheck<unknown>;
  /** Retour au formulaire, sans créer. */
  onDismiss: () => void;
  onCreate: () => void;
}

/** Fiches de même nom trouvées à la soumission ; « Créer quand même » n'existe que si la création est possible. */
export function DuplicateSubmitDialog({ open, check, onDismiss, onCreate }: DuplicateSubmitDialogProps) {
  const t = useT("modules/profil");
  const blocked = check.kind === "blocked";
  const texts = `EntityDuplicates.${blocked ? "blocked" : "confirm"}`;
  const shown = check.matches.slice(0, DUPLICATE_DISPLAY_LIMIT);
  const hidden = check.matches.length - shown.length;

  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!next) onDismiss(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t(`${texts}.title`)}</AlertDialogTitle>
          <AlertDialogDescription>{t(`${texts}.description`, undefined, { count: check.matches.length })}</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="max-h-[45vh] min-w-0 overflow-y-auto">
          <ul className="space-y-2">
            {shown.map((match) => <DuplicateMatchRow key={match.candidate.id} match={match} />)}
          </ul>
          {hidden > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">{t("EntityDuplicates.confirm.more", undefined, { count: hidden })}</p>
          )}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("EntityDuplicates.confirm.cancel")}</AlertDialogCancel>
          {!blocked && <AlertDialogAction onClick={onCreate}>{t("EntityDuplicates.confirm.create")}</AlertDialogAction>}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
