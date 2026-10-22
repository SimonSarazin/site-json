/** Modales d'action et de jalon du tableau de bord : champs de la config, caches compact rafraîchis après chaque écriture. */
import { useMemo } from "react";
import type { QueryKey } from "@tanstack/react-query";
import {
  ActionEditorDialog,
  MilestoneEditorDialog,
  featuresFromFields,
  type ActionEditorField,
  type EditorPeople,
} from "@/modules/cagnotte/components/editors";
import type { CompactModal, CompactPerson } from "../types";

/** Tableau de bord, listes d'actions et pastilles d'en-tête (`useCompactDashboard`, `useCompactHeader`). */
const COMPACT_INVALIDATE: QueryKey[] = [["compact"]];

interface CompactActionDialogsProps {
  modal: CompactModal | null;
  onClose: () => void;
  fields: readonly ActionEditorField[];
  /** Membres connus du tableau de bord (noms de l'auteur et des contributeurs). */
  people: readonly CompactPerson[];
}

export function CompactActionDialogs({ modal, onClose, fields, people }: CompactActionDialogsProps) {
  const features = useMemo(() => featuresFromFields(fields), [fields]);
  const peopleById = useMemo<EditorPeople>(
    () => Object.fromEntries(people.map((person) => [person.id, { name: person.name, image: person.image }])),
    [people],
  );
  const onOpenChange = (open: boolean) => {
    if (!open) onClose();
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
        features={features}
        extraInvalidate={COMPACT_INVALIDATE}
        people={peopleById}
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
