/**
 * Modales d'action et de jalon du tableau de bord : champs de la config, caches compact rafraîchis
 * après chaque écriture ; la création propose le jalon et la personne filtrés.
 */
import { useMemo } from "react";
import type { QueryKey } from "@tanstack/react-query";
import {
  ActionEditorDialog,
  MilestoneEditorDialog,
  featuresFromFields,
  type ActionEditorField,
  type EditorPeople,
} from "@/modules/cagnotte/components/editors";
import { contributorsFromPerson } from "../lib/actionEditor";
import { DOCKED_CALENDAR_EDITOR, DOCKED_DAY_EDITOR, DOCKED_EDITOR, DOCKED_FINANCE_EDITOR } from "../lib/dockedDialogs";
import { MilestoneBatchDialog } from "./MilestoneBatchDialog";
import type { CompactModal, CompactPerson } from "../types";

/** Position de l'éditeur ouvert à côté d'une fenêtre. */
const DOCKED_EDITORS = {
  list: DOCKED_EDITOR,
  day: DOCKED_DAY_EDITOR,
  calendar: DOCKED_CALENDAR_EDITOR,
  finance: DOCKED_FINANCE_EDITOR,
} as const;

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
  const creation = modal?.kind === "createAction" ? modal : null;
  const filteredPerson = people.find((person) => person.id === creation?.personId) ?? null;

  // Plage tracée sur un calendrier : ses dates, et le temps passé d'une plage écoulée.
  const iso = (seconds?: number) => (seconds ? new Date(seconds * 1000).toISOString() : undefined);
  const dock = modal?.kind === "editAction" || modal?.kind === "createAction" ? modal.dock : undefined;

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
        defaultStartDate={iso(creation?.startAt)}
        defaultEndDate={iso(creation?.endAt)}
        defaultTimeSpent={creation?.timeSpent}
        defaultStatus={creation?.status}
        features={features}
        extraInvalidate={COMPACT_INVALIDATE}
        people={peopleById}
        contentClassName={dock ? DOCKED_EDITORS[dock] : undefined}
        docked={!!dock}
      />
      <MilestoneEditorDialog
        open={isMilestone}
        onOpenChange={onOpenChange}
        projectId={modal?.projectId ?? ""}
        milestoneId={modal?.kind === "editMilestone" ? modal.milestoneId : null}
        extraInvalidate={COMPACT_INVALIDATE}
      />
      <MilestoneBatchDialog
        target={modal?.kind === "batchActions" ? { projectId: modal.projectId, milestoneId: modal.milestoneId, name: modal.milestoneName } : null}
        onClose={onClose}
      />
    </>
  );
}
