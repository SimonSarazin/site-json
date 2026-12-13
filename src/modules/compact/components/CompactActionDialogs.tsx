/**
 * Modales d'action et de jalon du tableau de bord : champs de la config, caches compact rafraîchis
 * après l'écriture (à la fermeture pour l'éditeur d'action) ; la création propose le jalon et la
 * personne filtrés.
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
import { COMPACT_QUERY_KEYS } from "../constants/queryKeys";
import { useCompleteAction } from "../hooks/useCompactDashboard";
import { errorMessage } from "../lib/apiResponse";
import { contributorsFromPerson } from "../lib/actionEditor";
import { DOCKED_CALENDAR_EDITOR, DOCKED_DAY_EDITOR, DOCKED_EDITOR, DOCKED_FINANCE_EDITOR } from "../lib/dockedDialogs";
import { MilestoneBatchDialog } from "./MilestoneBatchDialog";
import { PersonalActionDialog } from "./PersonalActionDialog";
import { completeErrorCode, mediaUrl } from "../lib/compactActions";
import type { CompactModal, CompactPerson } from "../types";

/** Position de l'éditeur ouvert à côté d'une fenêtre. */
const DOCKED_EDITORS = {
  list: DOCKED_EDITOR,
  day: DOCKED_DAY_EDITOR,
  calendar: DOCKED_CALENDAR_EDITOR,
  finance: DOCKED_FINANCE_EDITOR,
} as const;

/**
 * Tableau de bord, listes d'actions et pastilles d'en-tête (`useCompactDashboard`, `useCompactHeader`) :
 * une dizaine de requêtes. L'éditeur d'action les relit une fois, à sa fermeture (`closeInvalidate`),
 * pas à chaque coche, candidature ou ligne : celles-là ne relisent que l'action qu'il affiche.
 */
const COMPACT_INVALIDATE: QueryKey[] = [COMPACT_QUERY_KEYS.ALL_PREFIX()];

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

  // Plage tracée sur un calendrier : ses dates, et le temps passé d'une plage écoulée.
  const iso = (seconds?: number) => (seconds ? new Date(seconds * 1000).toISOString() : undefined);
  const dock = modal?.kind === "editAction" || modal?.kind === "createAction" || modal?.kind === "personalAction" ? modal.dock : undefined;
  // « Terminé » choisi dans la modale : la clôture de compact (crédits, jalon), comme « Terminer ».
  // `parentType` : une action personnelle se termine dans le contexte personnel.
  const completeAs = (parentType?: string) => async (actionId: string, options?: { at?: number }) => {
    try {
      const { myShare } = await complete.mutateAsync({ actionId, at: options?.at, parentType });
      if (myShare > 0) toast.success(t("actions.creditsReceived", undefined, { credits: myShare }));
    } catch (error) {
      const code = completeErrorCode(error);
      throw new Error(code ? t(`actions.error_${code}`) : errorMessage(error));
    }
  };

  const isAction = modal?.kind === "editAction" || modal?.kind === "createAction";
  const isMilestone = modal?.kind === "editMilestone" || modal?.kind === "createMilestone";

  return (
    <>
      <ActionEditorDialog
        open={isAction}
        onOpenChange={onOpenChange}
        projectId={modal && modal.kind !== "personalAction" ? modal.projectId : ""}
        actionId={modal?.kind === "editAction" ? modal.actionId : null}
        defaultMilestoneId={creation?.milestoneId ?? ""}
        defaultContributors={contributorsFromPerson(filteredPerson)}
        defaultStartDate={iso(creation?.startAt)}
        defaultEndDate={iso(creation?.endAt)}
        defaultTimeSpent={creation?.timeSpent}
        defaultStatus={creation?.status}
        features={features}
        closeInvalidate={COMPACT_INVALIDATE}
        people={peopleById}
        contentClassName={dock ? DOCKED_EDITORS[dock] : undefined}
        docked={!!dock}
        closingGuard={closingGuard}
        completeAction={completeAs()}
        statusSource="compact"
        initialView={modal?.kind === "editAction" ? modal.view : undefined}
      />
      {modal?.kind === "personalAction" && (
        <PersonalActionDialog
          actionId={modal.actionId}
          onClose={onClose}
          completeAction={completeAs("citoyens")}
          docked={!!dock}
          className={dock ? DOCKED_EDITORS[dock] : undefined}
        />
      )}
      <MilestoneEditorDialog
        open={isMilestone}
        onOpenChange={onOpenChange}
        projectId={modal && modal.kind !== "personalAction" ? modal.projectId : ""}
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
