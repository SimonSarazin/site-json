/** Dialogue d'attente ou d'impasse d'un éditeur : chargement, projet ou élément introuvable, droit manquant. */
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";

interface EditorStatusDialogProps {
  title: string;
  /** Message affiché à la place du chargement. */
  message?: string;
  onClose: () => void;
  className?: string;
}

export function EditorStatusDialog({ title, message, onClose, className }: EditorStatusDialogProps) {
  const t = useT("modules/cagnotte");
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className={cn("sm:max-w-md", className)}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {message ? (
          <DialogDescription>{message}</DialogDescription>
        ) : (
          <DialogDescription className="flex items-center gap-2" aria-live="polite">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            {String(t("ActionEditor.loading"))}
          </DialogDescription>
        )}
        {message ? (
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {String(t("ActionEditor.close"))}
            </Button>
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
