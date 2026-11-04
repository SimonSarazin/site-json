/**
 * Modale d'édition d'une action (RHF), commune à l'AAC, à la cagnotte et à compact ; `features`
 * choisit les champs. Sections : titre, Suivi, Quand et pour combien, Avancement, Candidatures.
 * Sous-tâches et candidatures s'enregistrent aussitôt ; le reste à « Enregistrer », par
 * différence avec l'action ouverte (`calculateActionDiff`), sans appel si rien ne change.
 */
import "@/modules/cagnotte/i18n";
import { useEffect, useId, useMemo, useState } from "react";
import { useForm, useWatch, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, ListChecks, Loader2, Lock, Trash2, Users } from "lucide-react";
import type { Project } from "@communecter/cocolight-api-client";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import type { SelectMemberValue } from "@/components/form/SelectMember";
import { useT } from "@/hooks/useT";
import { showSuccessToast } from "@/lib/toastUtils";
import { useEditAction, type ActionMutationContext } from "@/modules/cagnotte/actions/mutations";
import { actionEditFormSchema, type ActionEditFormData } from "@/modules/cagnotte/schemaForm";
import { timestampToIso } from "@/modules/cagnotte/utils/actionDateHelpers";
import { calculateActionDiff } from "@/modules/cagnotte/lib/actionDiffCalculator";
import { closingGuardIssues, type ClosingGuardIssue } from "@/modules/cagnotte/lib/actionClosingGuard";
import { candidatureState } from "@/modules/cagnotte/lib/actionCandidatures";
import { mergeStatusTags, withoutStatusTags } from "@/modules/cagnotte/lib/actionStatus";
import { readTasks } from "@/modules/cagnotte/lib/actionTasks";
import { getApiErrorMessage } from "@/modules/cagnotte/lib/milestoneMutationHandlers";
import { findMilestoneName } from "@/modules/cagnotte/lib/projectMilestoneOptions";
import type { CagnotteActionStatus } from "@/modules/cagnotte/permissions/types";
import {
  DEFAULT_ACTION_FEATURES,
  type ActionDialogFeatures,
  type ActionMilestoneOption,
  type EditingActionContext,
} from "@/modules/cagnotte/types";
import { toNullableNumber } from "@/modules/cagnotte/utils/coerce";
import { ActionCandidaturesBlock, CandidatureBadge, type CandidatePeople } from "./actionFields/ActionCandidaturesBlock";
import { ActionCapturesSection, type ActionCapturesLive } from "./actionFields/ActionCapturesSection";
import { ActionCommentsSection, type ActionCommentsLive } from "./actionFields/ActionCommentsSection";
import { ActionContextLine, type ActionDialogContext } from "./actionFields/ActionContextLine";
import { ActionDialogHeader } from "./actionFields/ActionDialogHeader";
import {
  ActionContributorsField,
  ActionFormAlerts,
  ActionMaxField,
  ActionScheduleSection,
  ActionTitleField,
  ActionTrackingSection,
} from "./actionFields/ActionFormSections";
import { ActionSection } from "./actionFields/ActionSection";
import { ActionSubtasksBlock } from "./actionFields/ActionSubtasksBlock";
import { SubtasksProgress } from "./actionFields/ActionSubtasksList";
import { ActionTimeSpentFields } from "./actionFields/ActionTimeSpentFields";
import { preventCloseOnInlineEscape } from "./actionFields/layout";

export type { EditingActionContext };

/** Sous-tâches de l'action relue après chaque écriture. */
export interface ActionSubtasksLive {
  tasksValue: unknown;
  /** Utilisateur connecté : auteur des sous-tâches ajoutées et des coches. */
  userId: string;
  canEdit: boolean;
  /** Action terminée : plus d'ajout de sous-tâche. */
  actionDone?: boolean;
}

/** Candidatures de l'action relue après chaque écriture. */
export interface ActionCandidaturesLive {
  status: CagnotteActionStatus;
  credits: number;
  max: number | null;
  contributors: ReadonlyArray<{ id: string; name?: string }>;
  people?: CandidatePeople;
  canCandidate: boolean;
  canLeave: boolean;
}

export interface ActionEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actionCtx: ActionMutationContext;
  editingAction: EditingActionContext;
  milestoneTitle: string;
  /** Entité Project parente, pour le sélecteur de contributeurs ; `null` le désactive. */
  projectEntity: Project | null;
  onSuccess?: () => void;
  /** Champs affichés ; défaut `DEFAULT_ACTION_FIELDS`. */
  features?: ActionDialogFeatures;
  /** Jalons proposés quand `features.milestone` est actif. */
  milestones?: readonly ActionMilestoneOption[];
  /** Consultation seule : champs figés, pas d'enregistrement. */
  readOnly?: boolean;
  /** Récompense affichée mais non modifiable. */
  creditsReadOnly?: boolean;
  /** Maximum de contributeurs affiché mais non modifiable. */
  maxReadOnly?: boolean;
  /** Le temps passé est la somme des sous-tâches cochées : lecture seule. */
  timeSpentFromSubtasks?: boolean;
  /** Cette somme, à jour (affichée à la place du temps saisi). */
  subtasksMinutes?: number;
  /** Ligne de contexte sous le titre (projet, auteur, date de création). */
  context?: ActionDialogContext;
  /** Affiche « Supprimer » ; la confirmation appartient à l'hôte. */
  onDelete?: () => void;
  /** Sous-tâches de la section « Avancement » (avec `features.subtasks`). */
  subtasks?: ActionSubtasksLive;
  /** Candidatures de la section « Candidatures » (avec `features.candidatures`). */
  candidatures?: ActionCandidaturesLive;
  /** Images de la section « Captures » (avec `features.captures`), hors du formulaire. */
  captures?: ActionCapturesLive;
  /** Fil de la section « Commentaires » (avec `features.comments`), hors du formulaire. */
  comments?: ActionCommentsLive;
  /** Passer à « À tester » ou « Terminé » exige échéance et temps déclaré (`closingGuardIssues`). */
  closingGuard?: boolean;
  /** Clôture propre à l'hôte, à la place de `set_status` « done » (cf. `useEditAction`). */
  completeAction?: (actionId: string) => Promise<void>;
  /** Section visée à l'ouverture : « Avancement », pour déclarer le temps. */
  initialSection?: "progress";
}

export function ActionEditDialog({
  open,
  onOpenChange,
  actionCtx,
  editingAction,
  milestoneTitle,
  projectEntity,
  onSuccess,
  features = DEFAULT_ACTION_FEATURES,
  milestones = [],
  readOnly = false,
  creditsReadOnly = false,
  maxReadOnly = false,
  timeSpentFromSubtasks = false,
  subtasksMinutes = 0,
  context,
  onDelete,
  subtasks,
  candidatures,
  captures,
  comments,
  closingGuard = false,
  completeAction,
  initialSection,
}: ActionEditDialogProps) {
  const t = useT("modules/cagnotte");
  const formId = useId();
  const mutation = useEditAction(actionCtx);
  // Sous-tâches et captures s'enregistrent hors du formulaire : « Enregistrer » doit le savoir.
  const [savedOutsideForm, setSavedOutsideForm] = useState(false);
  const withMilestoneSelect = !!features.milestone;
  const withDates = !!features.dates;
  const withStatus = !!features.status;
  const withImportance = !!features.importance;
  const withTags = !!features.tags;
  const withContributors = !!features.contributors;
  const withMax = !!features.max;
  const withTimeSpent = !!features.timeSpent;
  // Les tags d'état (totest, next, discuter) appartiennent au sélecteur de statut.
  const statusOwnsTags = withStatus && withTags;

  // Contributeurs liés : des Users (`citoyens`).
  const initialContributors = useMemo<SelectMemberValue[]>(
    () =>
      editingAction.action.contributors.map((c) => ({
        id: c.id,
        type: "citoyens",
        name: c.name ?? c.id,
      })),
    [editingAction],
  );

  const defaultValues = useMemo<ActionEditFormData>(
    () => ({
      id: editingAction.actionEntityId,
      name: editingAction.action.name,
      credits: editingAction.action.credits,
      status: editingAction.action.status,
      tags: statusOwnsTags ? withoutStatusTags(editingAction.action.tags) : editingAction.action.tags,
      contributors: initialContributors,
      startDate: timestampToIso(editingAction.action.date_start),
      endDate: timestampToIso(editingAction.action.date_end),
      milestoneId: editingAction.milestoneId,
      importance: editingAction.action.importance ?? "",
      max: editingAction.action.max ?? null,
      timeSpent: editingAction.action.timeSpent ?? 0,
      timeSharing: editingAction.action.timeSharing ?? "split",
    }),
    [editingAction, initialContributors, statusOwnsTags],
  );

  const form = useForm<ActionEditFormData>({
    resolver: zodResolver(actionEditFormSchema),
    defaultValues,
  });

  useEffect(() => {
    if (!open) return;
    form.reset(defaultValues);
    form.clearErrors();
  }, [open, defaultValues, form]);

  const isPending = mutation.isPending;
  const locked = isPending || readOnly;

  const onValid = (data: ActionEditFormData) => {
    if (readOnly) return;
    const closingIssues = closingGuard
      ? closingGuardIssues({
          previousStatus: editingAction.action.status,
          status: data.status,
          endDate: data.endDate,
          minutes: timeSpentFromSubtasks ? subtasksMinutes : (data.timeSpent ?? 0),
          features,
        })
      : [];
    if (closingIssues.length > 0) {
      showClosingIssues(closingIssues);
      return;
    }
    const updates = calculateActionDiff({
      previous: { ...editingAction.action, milestoneId: editingAction.milestoneId },
      next: {
        name: data.name,
        credits: data.credits,
        status: data.status,
        tags: statusOwnsTags
          ? mergeStatusTags(editingAction.action.tags, editingAction.action.status, data.tags, data.status)
          : data.tags,
        contributors: data.contributors,
        startDate: data.startDate,
        endDate: data.endDate,
        ...(withMilestoneSelect ? { milestoneId: data.milestoneId ?? "" } : {}),
        ...(withImportance ? { importance: data.importance ?? "" } : {}),
        ...(withMax ? { max: data.max ?? null } : {}),
        ...(withTimeSpent && !timeSpentFromSubtasks ? { timeSpent: data.timeSpent ?? 0 } : {}),
        ...(withTimeSpent ? { timeSharing: data.timeSharing ?? "split" } : {}),
      },
      formatTimestamp: timestampToIso,
      // `set_status` peut effacer les dates : renvoyées même quand le champ est masqué.
      keepDatesOnStatusChange: true,
    });

    if (Object.keys(updates).length === 0) {
      // Formulaire inchangé : pas d'appel, on informe et on ferme. Une sous-tâche ou une capture
      // enregistrée a déjà modifié l'action.
      showSuccessToast(
        savedOutsideForm ? "ActionsSection.toasts.actionUpdated.title" : "ActionsSection.toasts.noModification.title",
        t,
      );
      onOpenChange(false);
      return;
    }

    form.clearErrors("root");
    mutation.mutate(
      {
        actionId: editingAction.actionEntityId,
        updates,
        name: data.name,
        contributorIdsBefore: editingAction.action.contributors.map((contributor) => contributor.id),
        complete: completeAction,
      },
      {
        onSuccess: () => {
          onOpenChange(false);
          onSuccess?.();
        },
        onError: (error) => {
          const message = getApiErrorMessage(error, String(t("ActionsSection.errors.actionEditFailed")));
          form.setError("root", { type: "server", message });
        },
      },
    );
  };

  /** Messages de la garde sur leurs champs ; sans champ de temps affiché, en erreur générale. */
  const showClosingIssues = (issues: readonly ClosingGuardIssue[]) => {
    for (const issue of issues) {
      const message = `ActionFields.closingGuard.${issue}`;
      if (issue === "endDate") form.setError("endDate", { type: "closing", message });
      else if (withTimeSpent) form.setError("timeSpent", { type: "closing", message });
      else form.setError("root", { type: "closing", message: String(t(message)) });
    }
  };

  const onInvalid = (errors: FieldErrors<ActionEditFormData>) => {
    const hasVisibleError = (
      ["name", "credits", "startDate", "endDate", "milestoneId", "max", "timeSpent"] as const
    ).some((field) => errors[field]);
    if (!hasVisibleError) {
      form.setError("root", {
        type: "validation",
        message: String(t("ActionsSection.errors.actionFormInvalid")),
      });
    }
  };

  const [status, tags, contributors, startDate, endDate, watchedMilestoneId, importance, timeSharing] = useWatch({
    control: form.control,
    name: ["status", "tags", "contributors", "startDate", "endDate", "milestoneId", "importance", "timeSharing"],
  });
  const selectedMilestoneId = watchedMilestoneId ?? "";

  const errorText = (message?: string) => (message ? String(t(message)) : undefined);
  const { errors } = form.formState;
  const milestoneName = withMilestoneSelect
    ? findMilestoneName(milestones, selectedMilestoneId) ??
      (selectedMilestoneId ? String(t("ActionFields.milestone.missing")) : undefined)
    : milestoneTitle || undefined;

  const taskList = subtasks ? readTasks(subtasks.tasksValue) : null;
  const candidateCount = candidatures?.contributors.length ?? 0;

  const maxField = withMax ? (
    <ActionMaxField
      idPrefix="edit-action"
      registration={form.register("max", { setValueAs: toNullableNumber })}
      invalid={!!errors.max}
      readOnly={maxReadOnly}
      disabled={locked}
    />
  ) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden border bg-card p-0 sm:max-h-[min(calc(100dvh-2rem),max(calc(100dvh-5rem),30rem))] sm:max-w-2xl"
        onEscapeKeyDown={preventCloseOnInlineEscape}
        onOpenAutoFocus={(event) => {
          if (initialSection !== "progress") return;
          // Ouverte pour déclarer le temps : la section « Avancement », et le champ du temps s'il se saisit.
          const time = document.getElementById("edit-action-time-spent");
          const target = time ?? document.getElementById("edit-action-progress");
          if (!target) return;
          event.preventDefault();
          target.scrollIntoView?.({ block: "center" });
          if (time instanceof HTMLInputElement && !time.readOnly && !time.disabled) time.focus();
        }}
      >
        <ActionDialogHeader title={String(t("ActionsSection.editActionDialog.title"))}>
          {context ? <ActionContextLine context={context} milestoneName={milestoneName} /> : null}
        </ActionDialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {/* Le formulaire n'enveloppe que les champs : captures et fil de commentaires, hors du
              <form>, ne peuvent pas enregistrer l'action ; « Enregistrer » le vise par `form`. */}
          <form id={formId} onSubmit={form.handleSubmit(onValid, onInvalid)} className="space-y-4">
            {readOnly ? (
              <Alert aria-live="polite">
                <Lock className="h-4 w-4" />
                <AlertDescription>{String(t("ActionFields.readOnly"))}</AlertDescription>
              </Alert>
            ) : null}

            <ActionTitleField
              idPrefix="edit-action"
              registration={form.register("name")}
              error={errorText(errors.name?.message)}
              disabled={locked}
            />

            <ActionTrackingSection
              idPrefix="edit-action"
              features={features}
              status={status}
              onStatusChange={(value) => form.setValue("status", value)}
              milestoneId={selectedMilestoneId}
              onMilestoneChange={(value) => form.setValue("milestoneId", value)}
              milestones={milestones}
              importance={importance ?? ""}
              onImportanceChange={(value) => form.setValue("importance", value)}
              tags={tags}
              onTagsChange={(value) => form.setValue("tags", value)}
              disabled={locked}
            />

            <ActionScheduleSection
              idPrefix="edit-action"
              withDates={withDates}
              startDate={startDate}
              endDate={endDate}
              onStartDateChange={(value) => form.setValue("startDate", value)}
              onEndDateChange={(value) => form.setValue("endDate", value)}
              startError={errorText(errors.startDate?.message)}
              endError={errorText(errors.endDate?.message)}
              creditsRegistration={form.register("credits", { valueAsNumber: true })}
              creditsError={errorText(errors.credits?.message)}
              creditsReadOnly={creditsReadOnly}
              disabled={locked}
            />

            {subtasks || withTimeSpent ? (
              <ActionSection
                id="edit-action-progress"
                icon={ListChecks}
                title={String(t("ActionFields.sections.progress"))}
                aside={taskList && taskList.length > 0 ? <SubtasksProgress tasks={taskList} /> : undefined}
              >
                {subtasks ? (
                  <ActionSubtasksBlock
                    actionCtx={actionCtx}
                    actionId={editingAction.actionEntityId}
                    tasksValue={subtasks.tasksValue}
                    userId={subtasks.userId}
                    canEdit={subtasks.canEdit}
                    actionDone={subtasks.actionDone}
                    onChanged={() => setSavedOutsideForm(true)}
                  />
                ) : null}
                {subtasks && withTimeSpent ? <Separator /> : null}
                {withTimeSpent ? (
                  <ActionTimeSpentFields
                    // Remonté quand la source change : champ du formulaire ↔ somme en lecture seule.
                    key={timeSpentFromSubtasks ? "subtasks" : "manual"}
                    id="edit-action-time-spent"
                    minutesProps={
                      timeSpentFromSubtasks
                        ? { value: subtasksMinutes }
                        : form.register("timeSpent", { setValueAs: (value) => toNullableNumber(value) ?? 0 })
                    }
                    fromSubtasks={timeSpentFromSubtasks}
                    sharing={timeSharing ?? "split"}
                    onSharingChange={(value) => form.setValue("timeSharing", value)}
                    error={errorText(errors.timeSpent?.message)}
                    disabled={locked}
                  />
                ) : null}
              </ActionSection>
            ) : null}

            {candidatures || withMax || withContributors ? (
              <ActionSection
                id="edit-action-people"
                icon={Users}
                title={
                  candidatures
                    ? candidatures.max
                      ? String(t("ActionFields.candidatures.countMax", undefined, {
                          count: String(candidateCount),
                          max: String(candidatures.max),
                        }))
                      : String(t("ActionFields.candidatures.count", undefined, { count: String(candidateCount) }))
                    : String(t("ActionFields.sections.contributors"))
                }
                aside={
                  maxField || candidatures ? (
                    <>
                      {maxField}
                      {candidatures ? (
                        <CandidatureBadge state={candidatureState(candidatures.status, candidateCount, candidatures.max)} />
                      ) : null}
                    </>
                  ) : undefined
                }
              >
                {errors.max ? <p className="text-xs text-destructive">{errorText(errors.max.message)}</p> : null}
                {candidatures ? (
                  <ActionCandidaturesBlock
                    actionCtx={actionCtx}
                    actionId={editingAction.actionEntityId}
                    credits={candidatures.credits}
                    contributors={candidatures.contributors}
                    people={candidatures.people}
                    canCandidate={candidatures.canCandidate}
                    canLeave={candidatures.canLeave}
                  />
                ) : null}
                {withContributors ? (
                  <ActionContributorsField
                    idPrefix="edit-action"
                    project={projectEntity}
                    value={contributors}
                    onChange={(next) => form.setValue("contributors", next)}
                    disabled={locked}
                  />
                ) : null}
              </ActionSection>
            ) : null}
          </form>

          {captures ? (
            <ActionCapturesSection
              idPrefix="edit-action"
              captures={captures}
              onChanged={() => setSavedOutsideForm(true)}
            />
          ) : null}

          {comments ? <ActionCommentsSection idPrefix="edit-action" comments={comments} /> : null}

          <ActionFormAlerts
            error={errors.root?.message}
            pending={isPending ? String(t("ActionsSection.editActionDialog.updatingState")) : undefined}
          />
        </div>

        <DialogFooter className="flex-row items-center justify-end gap-2 border-t border-primary/25 bg-accent/40 px-4 py-3 sm:px-6 sm:py-4">
          {onDelete ? (
            <Button
              type="button"
              variant="ghost"
              onClick={onDelete}
              disabled={isPending}
              className="mr-auto px-2.5 text-destructive hover:text-destructive sm:px-3"
            >
              <Trash2 className="h-4 w-4" />
              <span className="max-sm:sr-only">{String(t("ActionsSection.actionsButtons.delete"))}</span>
            </Button>
          ) : null}
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
            {String(t("ActionsSection.editActionDialog.cancel"))}
          </Button>
          {readOnly ? null : (
            <Button type="submit" form={formId} disabled={isPending}>
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {isPending
                ? String(t("ActionsSection.editActionDialog.submitting"))
                : String(t("ActionsSection.editActionDialog.submit"))}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
