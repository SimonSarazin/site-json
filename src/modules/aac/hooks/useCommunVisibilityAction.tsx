import { useState, type ReactNode } from "react";
import type { Api } from "@communecter/cocolight-api-client";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { useT } from "@/hooks/useT";
import { useSaveCommunVisibility } from "./useSaveCommunVisibility";

export interface CommunVisibilityActionOptions {
  api: Api | null;
  answerId: string | null;
  /** Le commun est privé (`preferences.private`). */
  isPrivate: boolean;
  /** Déposant ou admin (`perms.canManageVisibility`) : gate d'affichage, le serveur tranche. */
  canManage: boolean;
}

export interface CommunVisibilityAction {
  canWrite: boolean;
  isPrivate: boolean;
  isPending: boolean;
  /** Ouvre la confirmation du passage en privé, ou en public. */
  request: () => void;
  /** La confirmation, à rendre HORS du menu. */
  dialog: ReactNode;
}

/** Rendre un commun privé ou public : écriture, confirmation (hors du menu « ⋯ ») et état. */
export function useCommunVisibilityAction({
  api,
  answerId,
  isPrivate,
  canManage,
}: CommunVisibilityActionOptions): CommunVisibilityAction {
  const t = useT("modules/aac");
  const [open, setOpen] = useState(false);
  const save = useSaveCommunVisibility({ api, answerId });

  const canWrite = canManage && Boolean(answerId);
  const prefixe = isPrivate ? "confirmPublic" : "confirmPrivate";

  const confirmer = () => {
    if (!canWrite) return;
    save.mutate({ visibility: isPrivate ? "public" : "private" }, { onSuccess: () => setOpen(false) });
  };

  const dialog = canWrite ? (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      onConfirm={confirmer}
      title={String(t(`detail.visibility.${prefixe}.title`))}
      description={String(t(`detail.visibility.${prefixe}.description`))}
      confirmLabel={String(t(`detail.visibility.${prefixe}.confirm`))}
      cancelLabel={String(t("detail.visibility.cancel"))}
      isPending={save.isPending}
    />
  ) : null;

  return {
    canWrite,
    isPrivate,
    isPending: save.isPending,
    request: () => setOpen(true),
    dialog,
  };
}
