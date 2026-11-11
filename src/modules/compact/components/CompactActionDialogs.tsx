/**
 * Modales d'action et de jalon du tableau de bord : champs de la config, caches compact rafraîchis
 * après chaque écriture ; la création propose le jalon et la personne filtrés.
 */
import { useMemo } from "react";
import type { QueryKey } from "@tanstack/react-query";
import { toast } from "sonner";
import { useT } from "@/hooks/useT";
import { getBaseUrl } from "@/lib/constant/common";
import {
  ActionEditorDialog,
  MilestoneEditorDialog,
  featuresFromFields,
  type ActionEditorField,
  type EditorPeople,
} from "@/modules/cagnotte/components/editors";
import { useCompleteAction } from "../hooks/useCompactDashboard";
import { contributorsFromPerson } from "../lib/actionEditor";
import { completeErrorCode, mediaUrl } from "../lib/compactActions";
import type { CompactModal, CompactPerson } from "../types";

/** Tableau de bord, listes d'actions et pastilles d'en-tête (`useCompactDashboard`, `useCompactHeader`). */
const COMPACT_INVALIDATE: QueryKey[] = [["compact"]];

interface CompactActionDialogsProps {
  modal: CompactModal | null;
  onClose: () => void;
  fields: readonly ActionEditorField[];
  /** Membres connus du tableau de bord (noms de l'auteur et des contributeurs). */
  people: readonly CompactPerson[];
  /** Garde de clôture de la modale (`actionEditor.closingGuard`). */
  closingGuard?: boolean;
}

export function CompactActionDialogs({ modal, onClose, fields, people, closingGuard = false }: CompactActionDialogsProps) {
  const t = useT("modules/compact");
  const complete = useCompleteAction();
  const features = useMemo(() => featuresFromFields(fields), [fields]);
  const peopleById = useMemo<EditorPeople>(() => {
    const baseUrl = getBaseUrl();
    return Object.fromEntries(
      people.map((person) => [person.id, { name: person.name, image: mediaUrl(person.image, baseUrl) }]),
    );
  }, [people]);
  const onOpenChange = (open: boolean) => {
    if (!open) onClose();
  };
  const creation = modal?.kind === "createAction" ? modal : null;
  const filteredPerson = people.find((person) => person.id === creation?.personId) ?? null;

  // « Terminé » choisi dans la modale : la clôture de compact (crédits, jalon), comme « Terminer ».
  const completeAction = async (actionId: string, options?: { at?: number }) => {
    try {
      const { myShare } = await complete.mutateAsync({ actionId, at: options?.at });
      if (myShare > 0) toast.success(t("actions.creditsReceived", undefined, { credits: myShare }));
    } catch (error) {
      const code = completeErrorCode(error);
      throw new Error(code ? t(`actions.error_${code}`) : (error as Error).message);
    }
  };

  const isAction = modal?.kind === "editAction" || modal?.kind === "createAction";
  const isMilestone = modal?.kind === "editMilestone" || modal?.kind === "createMilestone";

  return (
    <>
      <ActionEditorDialog
        open={isAction}
        onOpenChange={onOpenChange}
        projectId={modal?.projectId ?? ""}
        actionId={modal?.kind === "editAction" ? modal.actionId : null}
        defaultMilestoneId={creation?.milestoneId ?? ""}
        defaultContributors={contributorsFromPerson(filteredPerson)}
        features={features}
        extraInvalidate={COMPACT_INVALIDATE}
        people={peopleById}
        closingGuard={closingGuard}
        completeAction={completeAction}
        statusSource="compact"
        initialView={modal?.kind === "editAction" ? modal.view : undefined}
      />
      <MilestoneEditorDialog
        open={isMilestone}
        onOpenChange={onOpenChange}
        projectId={modal?.projectId ?? ""}
        milestoneId={modal?.kind === "editMilestone" ? modal.milestoneId : null}
        extraInvalidate={COMPACT_INVALIDATE}
      />
    </>
  );
}
