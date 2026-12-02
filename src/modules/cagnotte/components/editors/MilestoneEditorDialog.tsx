/**
 * Modale de jalon autonome, pilotée par identifiants : création (sans `milestoneId`) ou
 * édition d'un jalon d'un projet. Projet lié à une réponse AAP (`project.answer`) : double
 * écriture jalon ↔ dépense ; sinon mode projet seul, sans montant.
 */
import "@/modules/cagnotte/i18n";
import { useMemo, useState } from "react";
import type { QueryKey } from "@tanstack/react-query";
import type { Project } from "@communecter/cocolight-api-client";
import { useCocolight } from "@/hooks/useCocolight";
import { useT } from "@/hooks/useT";
import { useEditMilestone } from "@/modules/cagnotte/actions/mutations";
import CreateMilestoneDialog from "@/modules/cagnotte/components/sections/CreateMilestoneDialog";
import { MilestoneEditDialog } from "@/modules/cagnotte/components/sections/parts/MilestoneEditDialog";
import { CAGNOTTE_QUERY_KEYS } from "@/modules/cagnotte/constants/queryKeys";
import { useAnswerDepensesDocument } from "@/modules/cagnotte/hooks/useAnswerDepensesDocument";
import { useProjectActionPermissions } from "@/modules/cagnotte/hooks/useProjectActionPermissions";
import type { MilestoneEditFormData } from "@/modules/cagnotte/schemaForm";
import type { ActionMilestoneOption } from "@/modules/cagnotte/types";
import { asRecord, getServerData, toSafeInt } from "@/modules/cagnotte/utils/dataTransform";
import { EditorStatusDialog } from "./EditorStatusDialog";

export interface MilestoneEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  /** Absent : création. */
  milestoneId?: string | null;
  /** Caches de l'hôte à rafraîchir après chaque écriture. */
  extraInvalidate?: QueryKey[];
  onSaved?: (milestoneId: string) => void;
}

export function MilestoneEditorDialog(props: MilestoneEditorDialogProps) {
  if (!props.open) return null;
  return <MilestoneEditorSession key={props.milestoneId ?? "new"} {...props} />;
}

/** La dépense d'un jalon dans `depense[]` (document brut), `undefined` si aucune. */
function findDepense(depenses: unknown, milestoneId: string): Record<string, unknown> | undefined {
  if (!Array.isArray(depenses)) return undefined;
  return depenses.map(asRecord).find((depense) => String(depense.milestone ?? "").trim() === milestoneId);
}

function MilestoneEditorSession({
  onOpenChange,
  projectId,
  milestoneId,
  extraInvalidate,
  onSaved,
}: MilestoneEditorDialogProps) {
  const t = useT("modules/cagnotte");
  const { me } = useCocolight();
  const { project, perms, milestones, isLoading: projectLoading } = useProjectActionPermissions(projectId);
  const answerId = String(getServerData(project).answer ?? "").trim();
  const projectOnly = !answerId;
  const depensesQuery = useAnswerDepensesDocument(projectOnly ? null : answerId);
  const close = () => onOpenChange(false);

  const invalidate = useMemo<QueryKey[]>(
    () => [
      ...(extraInvalidate ?? []),
      ...(answerId ? [CAGNOTTE_QUERY_KEYS.COMMUN_RAW_DEPENSES_PREFIX(answerId)] : []),
    ],
    [extraInvalidate, answerId],
  );

  const title = String(t("ActionEditor.milestoneTitle"));
  if (projectLoading || depensesQuery.isLoading) return <EditorStatusDialog title={title} onClose={close} />;
  if (!project) {
    return <EditorStatusDialog title={title} message={String(t("ActionEditor.projectMissing"))} onClose={close} />;
  }

  if (!milestoneId) {
    if (!perms.canCreateMilestone) {
      return <EditorStatusDialog title={title} message={String(t("ActionEditor.milestoneForbidden"))} onClose={close} />;
    }
    return (
      <CreateMilestoneDialog
        open
        onOpenChange={onOpenChange}
        selectedProjectId={projectId}
        answerId={answerId}
        currentUserId={me?.id ?? ""}
        existingMilestoneIds={milestones.map((milestone) => milestone.milestoneId)}
        isConnected={!!me}
        inputIdPrefix="milestone-editor"
        projectOnly={projectOnly}
        extraInvalidate={invalidate}
        onCreated={(created) => onSaved?.(created.milestoneId)}
      />
    );
  }

  const milestone = milestones.find((candidate) => candidate.milestoneId === milestoneId);
  if (!milestone) {
    return <EditorStatusDialog title={title} message={String(t("ActionEditor.milestoneMissing"))} onClose={close} />;
  }
  if (!perms.canEditMilestone(milestone)) {
    return <EditorStatusDialog title={title} message={String(t("ActionEditor.milestoneForbidden"))} onClose={close} />;
  }

  return (
    <MilestoneEditSession
      key={milestoneId}
      project={project}
      projectId={projectId}
      answerId={answerId}
      projectOnly={projectOnly}
      milestone={milestone}
      depenses={depensesQuery.data}
      invalidate={invalidate}
      onOpenChange={onOpenChange}
      onSaved={onSaved}
    />
  );
}

interface MilestoneEditSessionProps {
  project: Project;
  projectId: string;
  answerId: string;
  projectOnly: boolean;
  milestone: ActionMilestoneOption;
  /** `depense[]` brut de la réponse liée (repli d'index des mutations). */
  depenses: unknown;
  invalidate: QueryKey[];
  onOpenChange: (open: boolean) => void;
  onSaved?: (milestoneId: string) => void;
}

function MilestoneEditSession({
  project,
  projectId,
  answerId,
  projectOnly,
  milestone,
  depenses,
  invalidate,
  onOpenChange,
  onSaved,
}: MilestoneEditSessionProps) {
  const { api } = useCocolight();
  // Avec réponse liée, la description et le montant vivent sur la dépense (cf. doc/18).
  const [initialValues] = useState<MilestoneEditFormData>(() => {
    const depense = projectOnly ? undefined : findDepense(depenses, milestone.milestoneId);
    const depenseDescription = typeof depense?.description === "string" ? depense.description : "";
    return {
      name: milestone.name,
      description: depenseDescription || milestone.description || "",
      status: milestone.status ?? "open",
      targetAmount: depense ? toSafeInt(depense.priceInt || depense.price) : 0,
    };
  });
  const mutation = useEditMilestone({
    api,
    rawEnvelope: null,
    docs: { projectMilestones: asRecord(getServerData(project).oceco).milestones, depenses },
    projectId,
    answerId,
    projectOnly,
    extraInvalidate: invalidate,
  });

  return (
    <MilestoneEditDialog
      open
      onOpenChange={onOpenChange}
      initialValues={initialValues}
      milestoneId={milestone.milestoneId}
      mutation={mutation}
      apiErrorFallbackKey="ActionsSection.errors.milestoneUpdateFailed"
      showTargetAmount={!projectOnly}
      onSuccess={() => onSaved?.(milestone.milestoneId)}
    />
  );
}
