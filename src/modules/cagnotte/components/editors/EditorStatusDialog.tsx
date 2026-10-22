/** Dialogue d'attente ou d'impasse d'un éditeur : chargement, projet ou élément introuvable, droit manquant. */
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useT } from "@/hooks/useT";

interface EditorStatusDialogProps {
  title: string;
  /** Message affiché à la place du chargement. */
  message?: string;
  onClose: () => void;
}

export function EditorStatusDialog({ title, message, onClose }: EditorStatusDialogProps) {
  const t = useT("modules/cagnotte");
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {message ? (
          <p className="text-sm text-muted-foreground">{message}</p>
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
            <Loader2 className="h-4 w-4 animate-spin" />
            {String(t("ActionEditor.loading"))}
          </p>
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
