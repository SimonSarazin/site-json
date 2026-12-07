import { useMemo, useState, type ReactNode } from "react";
import type { Api } from "@communecter/cocolight-api-client";
import { CommunOtherDirectoriesDialog } from "../components/pageDetail/CommunOtherDirectoriesDialog";
import { readOtherDirectoriesChoose } from "../lib/otherDirectories";
import { useAacAdminHosts } from "./useAacAdminHosts";
import { useSaveOtherDirectories } from "./useSaveOtherDirectories";

export interface CommunOtherDirectoriesActionOptions {
  api: Api | null;
  answerId: string | null;
  /** La réponse affichée : on y lit `answers.aapStep2.choose`. */
  answer: unknown;
  formId: string | null;
  /** Porteur de l'annuaire courant, exclu de la liste. */
  contextId: string | null;
}

export interface CommunOtherDirectoriesAction {
  canManage: boolean;
  isPending: boolean;
  request: () => void;
  /** À rendre HORS du menu : le contenu d'un menu est démonté à sa fermeture. */
  dialog: ReactNode;
}

/**
 * Publier un commun dans l'annuaire d'autres appels : entrée de « ⋯ » et son dialogue. Proposée si
 * l'utilisateur administre un AUTRE porteur que celui de l'annuaire courant ; le serveur vérifie chaque porteur.
 */
export function useCommunOtherDirectoriesAction({
  api,
  answerId,
  answer,
  formId,
  contextId,
}: CommunOtherDirectoriesActionOptions): CommunOtherDirectoriesAction {
  const [open, setOpen] = useState(false);
  const { hosts } = useAacAdminHosts(contextId);
  const cibles = useMemo(() => hosts.filter((h) => h.id !== contextId), [hosts, contextId]);
  const save = useSaveOtherDirectories({ api, answerId, formId });

  const canManage = Boolean(answerId) && cibles.length > 0;

  const dialog =
    canManage && open ? (
      <CommunOtherDirectoriesDialog
        hosts={cibles}
        choose={readOtherDirectoriesChoose(answer)}
        isPending={save.isPending}
        onSave={(selection) => save.mutate({ selection }, { onSuccess: () => setOpen(false) })}
        onClose={() => setOpen(false)}
      />
    ) : null;

  return {
    canManage,
    isPending: save.isPending,
    request: () => setOpen(true),
    dialog,
  };
}
