import { useState } from "react";
import { Building2, Loader2 } from "lucide-react";
import type { AacAdminHost } from "@communecter/cocolight-api-client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLoadNamespace } from "@/hooks/useLoadNamespace";
import { useT } from "@/hooks/useT";
import { getBaseUrl } from "@/lib/constant/common";
import type { ChooseProposalValue } from "@/modules/coform/utils/chooseProposal";
import { selectedHostIds, selectionChanges, type OtherDirectoryDecision } from "../../lib/otherDirectories";

export interface CommunOtherDirectoriesDialogProps {
  /** Porteurs administrés, l'appel courant exclu. */
  hosts: AacAdminHost[];
  /** `answers.aapStep2.choose` de la réponse. */
  choose: ChooseProposalValue | undefined;
  isPending: boolean;
  /** Seulement ce qui change, par porteur. */
  onSave: (selection: Record<string, OtherDirectoryDecision>) => void;
  onClose: () => void;
}

function imageUrl(src: string | null): string | undefined {
  if (!src) return undefined;
  return /^https?:\/\//.test(src) ? src : `${getBaseUrl()}${src.startsWith("/") ? "" : "/"}${src}`;
}

/**
 * « Publier dans d'autres annuaires » (port de la modale legacy « Choisir un appel à commun ») : une case par
 * porteur administré, cochée = publié dans son annuaire. À monter seulement ouvert : chaque ouverture repart de
 * la réponse affichée.
 */
export function CommunOtherDirectoriesDialog({ hosts, choose, isPending, onSave, onClose }: CommunOtherDirectoriesDialogProps) {
  useLoadNamespace("modules/aac");
  const t = useT("modules/aac");
  const [initial] = useState(() => new Set(selectedHostIds(choose, hosts.map((h) => h.id))));
  const [checked, setChecked] = useState<Set<string>>(() => new Set(initial));

  const changes = selectionChanges(initial, checked);
  const canSave = Object.keys(changes).length > 0 && !isPending;

  const toggle = (id: string, on: boolean) => {
    if (isPending) return;
    setChecked((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  return (
    <Dialog open onOpenChange={(ouvert) => { if (!ouvert && !isPending) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[85dvh] flex flex-col">
        <DialogHeader>
          <DialogTitle>{String(t("detail.otherDirectories.title"))}</DialogTitle>
          <DialogDescription>{String(t("detail.otherDirectories.description"))}</DialogDescription>
        </DialogHeader>

        <ul className="-mx-6 min-h-0 flex-1 space-y-2 overflow-y-auto px-6" data-commun-other-directories="">
          {hosts.map((host) => {
            const inputId = `autre-annuaire-${host.id}`;
            const appels = host.forms.map((f) => f.name).filter((n) => n.trim() !== "");
            return (
              <li key={host.id}>
                <label
                  htmlFor={inputId}
                  className="flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 transition-colors hover:bg-muted/50"
                >
                  <Checkbox
                    id={inputId}
                    checked={checked.has(host.id)}
                    disabled={isPending}
                    onCheckedChange={(value) => toggle(host.id, value === true)}
                  />
                  <Avatar className="size-9">
                    <AvatarImage src={imageUrl(host.profilThumbImageUrl)} alt="" className="object-cover" />
                    <AvatarFallback>
                      <Building2 className="size-4 text-muted-foreground" aria-hidden="true" />
                    </AvatarFallback>
                  </Avatar>
                  <span className="grid min-w-0 gap-0.5">
                    <span className="truncate text-sm font-medium">{host.name || host.id}</span>
                    {appels.length > 0 && (
                      <span className="truncate text-xs text-muted-foreground">{appels.join(" · ")}</span>
                    )}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
            {String(t("detail.otherDirectories.cancel"))}
          </Button>
          <Button type="button" disabled={!canSave} onClick={() => onSave(changes)} className="gap-2">
            {isPending && <Loader2 className="size-3.5 animate-spin" />}
            {String(t("detail.otherDirectories.save"))}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
