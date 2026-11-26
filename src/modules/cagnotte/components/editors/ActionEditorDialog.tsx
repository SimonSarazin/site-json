/**
 * Modale d'action pilotée par identifiants (AAC, cagnotte, compact) : création sans `actionId`,
 * édition avec. Elle résout projet, action, jalons et droits ; l'hôte choisit les champs
 * (`features`) et les caches à rafraîchir. Le formulaire fige l'action chargée : un
 * rechargement pendant la saisie ne l'efface pas.
 */
import "@/modules/cagnotte/i18n";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import type { Action, Project } from "@communecter/cocolight-api-client";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { useCocolight } from "@/hooks/useCocolight";
import { useT } from "@/hooks/useT";
import {
  useDeleteAction,
  type ActionMutationContext,
  type HostCompleteAction,
} from "@/modules/cagnotte/actions/mutations";
import {
  ActionCreateDialog,
  type SelectMemberValue,
} from "@/modules/cagnotte/components/sections/parts/ActionCreateDialog";
import { ActionEditDialog } from "@/modules/cagnotte/components/sections/parts/ActionEditDialog";
import type { CandidatePeople } from "@/modules/cagnotte/components/sections/parts/actionFields/ActionCandidaturesBlock";
import { CAGNOTTE_QUERY_KEYS } from "@/modules/cagnotte/constants/queryKeys";
import { useActionEntity } from "@/modules/cagnotte/hooks/useActionEntity";
import { useProjectActionPermissions } from "@/modules/cagnotte/hooks/useProjectActionPermissions";
import { actionEntityToEditingContext } from "@/modules/cagnotte/lib/actionEntityAdapter";
import { readTasks, sumCheckedMinutes } from "@/modules/cagnotte/lib/actionTasks";
import { findMilestoneName } from "@/modules/cagnotte/lib/projectMilestoneOptions";
import type { CagnottePermissions } from "@/modules/cagnotte/permissions";
import {
  DEFAULT_ACTION_FEATURES,
  type ActionDialogFeatures,
  type ActionMilestoneOption,
  type ActionVisibleStatus,
} from "@/modules/cagnotte/types";
import { getServerData, normalizeActionStatus } from "@/modules/cagnotte/utils/dataTransform";
import { EditorStatusDialog } from "./EditorStatusDialog";

/** Noms (et avatars) connus de l'hôte, par id d'utilisateur (auteur, contributeurs). */
export type EditorPeople = CandidatePeople;

export interface ActionEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  /** Absent : création. */
  actionId?: string | null;
  /** Jalon proposé à la création (`""` = sans jalon). */
  defaultMilestoneId?: string;
  /** Contributeurs proposés à la création (avec le champ `contributors`), lus à l'ouverture. */
  defaultContributors?: readonly SelectMemberValue[];
  /** Dates (ISO 8601) et temps passé (minutes) proposés à la création. */
  defaultStartDate?: string;
  defaultEndDate?: string;
  defaultTimeSpent?: number;
  /** Statut proposé à la création (défaut « À faire »). */
  defaultStatus?: ActionVisibleStatus;
  /** Champs de la modale ; défaut `DEFAULT_ACTION_FIELDS`. */
  features?: ActionDialogFeatures;
  /** Caches de l'hôte à rafraîchir après chaque écriture. */
  extraInvalidate?: QueryKey[];
  /**
   * Caches de l'hôte relus une seule fois, à la fermeture (enregistrer, supprimer et créer
   * ferment aussi), et seulement si la modale a écrit : coches, candidatures et lignes ne relisent
   * alors que l'action. Pour un hôte coûteux à relire (compact : une dizaine de requêtes).
   */
  closeInvalidate?: QueryKey[];
  people?: EditorPeople;
  /** Après création (statut validé compris) ; la modale se ferme ensuite. */
  onCreated?: (result: { actionId: string; status: "todo" | "done" }) => void;
  onDeleted?: () => void;
  /** Classes ajoutées à la fenêtre d'édition (position, hauteur, choisies par l'hôte). */
  contentClassName?: string;
  /** Édition posée à côté d'une autre fenêtre (cf. `ActionEditDialog.docked`). */
  docked?: boolean;
  /** Garde de clôture : « À tester » et « Terminé » exigent échéance et temps déclaré. */
  closingGuard?: boolean;
  /** Clôture propre à l'hôte (compact : `/costum/compact/done`) pour « Terminé », création comprise. */
  completeAction?: HostCompleteAction;
  /** « compact » : `set_status` garde les dates de l'action, et une clôture se date sur l'échéance passée. */
  statusSource?: "compact";
  /** Vue « Avancement de la tâche » à l'ouverture d'une action (cf. `ActionEditDialog`). */
  initialView?: "progress";
}

export function ActionEditorDialog(props: ActionEditorDialogProps) {
  if (!props.open) return null;
  return <ActionEditorSession key={props.actionId ?? "new"} {...props} />;
}

function ActionEditorSession({
  onOpenChange,
  projectId,
  actionId,
  defaultMilestoneId = "",
  defaultContributors,
  defaultStartDate,
  defaultEndDate,
  defaultTimeSpent,
  defaultStatus,
  features = DEFAULT_ACTION_FEATURES,
  extraInvalidate,
  closeInvalidate,
  people,
  onCreated,
  onDeleted,
  contentClassName,
  docked,
  closingGuard,
  completeAction,
  initialView,
  statusSource,
}: ActionEditorDialogProps) {
  const t = useT("modules/cagnotte");
  const { api } = useCocolight();
  const currentId = actionId ?? "";
  // Figés à l'ouverture : une nouvelle liste de l'hôte n'efface pas la saisie.
  const [contributorsAtOpen] = useState(defaultContributors);
  const { project, perms, milestones, isLoading: projectLoading } = useProjectActionPermissions(projectId);
  const actionQuery = useActionEntity(project, currentId);
  const close = () => onOpenChange(false);

  // `closeInvalidate` : relu au démontage de la session (fermeture, ou autre action ouverte à la
  // place), si une mutation de la modale a écrit entre-temps.
  const queryClient = useQueryClient();
  const written = useRef(false);
  const markWritten = useCallback(() => {
    written.current = true;
  }, []);
  const flushHost = useEffectEvent(() => {
    if (!written.current) return;
    written.current = false;
    for (const queryKey of closeInvalidate ?? []) void queryClient.invalidateQueries({ queryKey });
  });
  useEffect(() => () => flushHost(), []);

  const hostInvalidate = useMemo(() => extraInvalidate ?? [], [extraInvalidate]);
  const actionCtx = useMemo<ActionMutationContext>(
    () => ({
      api,
      projectId,
      project,
      extraInvalidate: [...hostInvalidate, CAGNOTTE_QUERY_KEYS.ACTION_ENTITY_PREFIX(currentId || null)],
      onWritten: markWritten,
      ...(statusSource ? { statusSource } : {}),
    }),
    [api, projectId, project, hostInvalidate, currentId, markWritten, statusSource],
  );

  const title = String(
    t(currentId ? "ActionsSection.editActionDialog.title" : "ActionsSection.createActionDialog.title"),
  );
  if (projectLoading || (currentId && actionQuery.isLoading)) {
    return <EditorStatusDialog title={title} onClose={close} className={contentClassName} />;
  }
  if (!project) {
    return <EditorStatusDialog title={title} message={String(t("ActionEditor.projectMissing"))} onClose={close} className={contentClassName} />;
  }
  const projectName = String(getServerData(project).name ?? "");

  if (!currentId) {
    return (
      <ActionCreateDialog
        open
        onOpenChange={onOpenChange}
        actionCtx={actionCtx}
        milestoneId={defaultMilestoneId}
        milestoneTitle={findMilestoneName(milestones, defaultMilestoneId) ?? ""}
        projectEntity={project}
        features={features}
        milestones={milestones}
        creditsReadOnly={!perms.canEditActionCredits}
        maxReadOnly={!perms.canEditActionMax}
        defaultCredits={1}
        context={{ projectName }}
        userId={perms.currentUserId}
        defaultContributors={contributorsAtOpen}
        defaultStartDate={defaultStartDate}
        defaultEndDate={defaultEndDate}
        defaultTimeSpent={defaultTimeSpent}
        defaultStatus={defaultStatus}
        closingGuard={closingGuard}
        completeAction={completeAction}
        onSuccess={onCreated}
        contentClassName={contentClassName}
        docked={docked}
      />
    );
  }

  if (!actionQuery.data) {
    return <EditorStatusDialog title={title} message={String(t("ActionEditor.actionMissing"))} onClose={close} className={contentClassName} />;
  }

  return (
    <ActionEditSession
      key={currentId}
      action={actionQuery.data}
      project={project}
      projectName={projectName}
      perms={perms}
      milestones={milestones}
      features={features}
      actionCtx={actionCtx}
      deleteCtx={{ ...actionCtx, extraInvalidate: hostInvalidate }}
      people={people}
      onOpenChange={onOpenChange}
      onDeleted={onDeleted}
      contentClassName={contentClassName}
      docked={docked}
      closingGuard={closingGuard}
      completeAction={completeAction}
      initialView={initialView}
    />
  );
}

interface ActionEditSessionProps {
  action: Action;
  project: Project;
  projectName: string;
  perms: CagnottePermissions;
  milestones: readonly ActionMilestoneOption[];
  features: ActionDialogFeatures;
  actionCtx: ActionMutationContext;
  /** Sans l'invalidation de l'action : on ne relit pas une action supprimée. */
  deleteCtx: ActionMutationContext;
  people?: EditorPeople;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
  contentClassName?: string;
  docked?: boolean;
  closingGuard?: boolean;
  completeAction?: HostCompleteAction;
  initialView?: "progress";
}

function ActionEditSession({
  action,
  project,
  projectName,
  perms,
  milestones,
  features,
  actionCtx,
  deleteCtx,
  people,
  onOpenChange,
  onDeleted,
  contentClassName,
  docked,
  closingGuard,
  completeAction,
  initialView,
}: ActionEditSessionProps) {
  const t = useT("modules/cagnotte");
  const [editingAction] = useState(() => actionEntityToEditingContext(action));
  const live = useMemo(() => actionEntityToEditingContext(action), [action]);
  const deleteMutation = useDeleteAction(deleteCtx);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Droits sur l'état courant de l'action (une candidature a pu changer les contributeurs).
  const rightsInput = {
    status: normalizeActionStatus(live.action.status),
    contributorIds: live.action.contributors.map((contributor) => contributor.id),
    authorId: live.action.authorId,
    max: live.action.max,
  };
  const tasks = getServerData(action).tasks;
  const authorId = live.action.authorId ?? "";
  const canEdit = perms.canEditAction(rightsInput);
  const canManageContributors = perms.canManageActionContributors(rightsInput);

  return (
    <>
      <ActionEditDialog
        open
        onOpenChange={onOpenChange}
        contentClassName={contentClassName}
        docked={docked}
        actionCtx={actionCtx}
        editingAction={editingAction}
        liveAction={live.action}
        milestoneTitle={findMilestoneName(milestones, editingAction.milestoneId) ?? ""}
        projectEntity={project}
        // Remplacer la liste des contributeurs (`set_contributors`) : l'auteur ou un admin du projet,
        // pas un simple contributeur (l'ancien dialogue le laissait à tous ceux qui modifient l'action).
        features={{ ...features, contributors: !!features.contributors && canManageContributors }}
        milestones={milestones}
        readOnly={!canEdit}
        creditsReadOnly={!perms.canEditActionCredits}
        maxReadOnly={!perms.canEditActionMax}
        timeSpentFromSubtasks={Array.isArray(tasks) && tasks.length > 0}
        subtasksMinutes={sumCheckedMinutes(readTasks(tasks) ?? [])}
        context={{
          projectName,
          createdByName: authorId ? people?.[authorId]?.name : undefined,
          createdAt: live.action.createdAt,
        }}
        onDelete={perms.canDeleteAction(rightsInput) ? () => setConfirmDelete(true) : undefined}
        subtasks={
          features.subtasks
            ? {
                tasksValue: tasks,
                userId: perms.currentUserId,
                canEdit,
                // Rejoindre l'action suit le champ des candidatures de l'hôte.
                canJoin: !!features.candidatures && !canEdit && perms.canCandidateAction(rightsInput),
                actionDone: rightsInput.status === "done",
              }
            : undefined
        }
        candidatures={
          features.candidatures
            ? {
                status: rightsInput.status,
                credits: live.action.credits,
                max: live.action.max ?? null,
                contributors: live.action.contributors,
                people,
                canCandidate: perms.canCandidateAction(rightsInput),
                canLeave: perms.canLeaveAction(rightsInput),
                // Retirer un autre contributeur : l'auteur ou un admin, enregistré aussitôt.
                canRemoveOthers: canManageContributors,
                currentUserId: perms.currentUserId,
              }
            : undefined
        }
        // Captures : droit d'édition de l'action ; le serveur revérifie (`actionForMediaWrite`).
        captures={features.captures ? { action, canEdit } : undefined}
        // Écrire dans le fil : membre du projet, comme `canParticipate` du legacy ; lecture seule comprise.
        comments={features.comments ? { action, project, canComment: perms.canCreateActionInProject } : undefined}
        closingGuard={closingGuard}
        completeAction={completeAction}
        initialView={initialView}
      />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={String(t("ActionsSection.deleteActionConfirm.title"))}
        description={String(t("ActionsSection.deleteActionConfirm.description", undefined, { name: live.action.name }))}
        confirmLabel={String(t("ActionsSection.deleteActionConfirm.confirm"))}
        cancelLabel={String(t("ActionsSection.deleteActionConfirm.cancel"))}
        isDestructive
        isPending={deleteMutation.isPending}
        onConfirm={() =>
          deleteMutation.mutate(
            { actionId: editingAction.actionEntityId, name: live.action.name },
            {
              onSuccess: () => {
                setConfirmDelete(false);
                onDeleted?.();
                onOpenChange(false);
              },
            },
          )
        }
      />
    </>
  );
}
