/**
 * Modale d'édition d'une action (RHF), commune à l'AAC, à la cagnotte et à compact ; `features`
 * choisit les champs. Sections : titre, Suivi, Quand et pour combien, Avancement, Candidatures.
 * Sous-tâches et candidatures s'enregistrent aussitôt ; le reste à « Enregistrer », par
 * différence avec l'action ouverte (`calculateActionDiff`), sans appel si rien ne change.
 */
import "@/modules/cagnotte/i18n";
import { useEffect, useMemo } from "react";
import { useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CalendarDays, Check, Flag, ListChecks, Loader2, Lock, Trash2, Users } from "lucide-react";
import type { Project } from "@communecter/cocolight-api-client";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { TagsInput } from "@/components/form/TagsInput";
import { SelectMember, type SelectMemberValue } from "@/components/form/SelectMember";
import { useT } from "@/hooks/useT";
import { showSuccessToast } from "@/lib/toastUtils";
import { cn } from "@/lib/utils";
import { useEditAction, type ActionMutationContext } from "@/modules/cagnotte/actions/mutations";
import { actionEditFormSchema, type ActionEditFormData } from "@/modules/cagnotte/schemaForm";
import { timestampToIso } from "@/modules/cagnotte/utils/actionDateHelpers";
import { calculateActionDiff } from "@/modules/cagnotte/lib/actionDiffCalculator";
import { candidatureState } from "@/modules/cagnotte/lib/actionCandidatures";
import { mergeStatusTags, withoutStatusTags } from "@/modules/cagnotte/lib/actionStatus";
import { readTasks } from "@/modules/cagnotte/lib/actionTasks";
import { getApiErrorMessage } from "@/modules/cagnotte/lib/milestoneMutationHandlers";
import { findMilestoneName } from "@/modules/cagnotte/lib/projectMilestoneOptions";
import type { CagnotteActionStatus } from "@/modules/cagnotte/permissions/types";
import {
  DEFAULT_ACTION_FIELDS,
  featuresFromFields,
  type ActionDialogFeatures,
  type ActionMilestoneOption,
  type EditingActionContext,
} from "@/modules/cagnotte/types";
import { ActionCandidaturesBlock, CandidatureBadge, type CandidatePeople } from "./actionFields/ActionCandidaturesBlock";
import { ActionContextLine, type ActionDialogContext } from "./actionFields/ActionContextLine";
import { ActionDateTimeFields } from "./actionFields/ActionDateTimeFields";
import { ActionDialogHeader } from "./actionFields/ActionDialogHeader";
import { ActionImportanceSelect } from "./actionFields/ActionImportanceSelect";
import { ActionMilestoneSelect } from "./actionFields/ActionMilestoneSelect";
import { ActionSection } from "./actionFields/ActionSection";
import { ActionStatusSelect } from "./actionFields/ActionStatusSelect";
import { ActionSubtasksBlock } from "./actionFields/ActionSubtasksBlock";
import { SubtasksProgress } from "./actionFields/ActionSubtasksList";
import { ActionTimeSpentFields } from "./actionFields/ActionTimeSpentFields";
import { preventCloseOnInlineEscape, sectionGridClass } from "./actionFields/layout";

export type { EditingActionContext };

/** Champ nombre facultatif : vide → `null`. */
const toNullableNumber = (value: unknown) =>
  value === "" || value === null || value === undefined ? null : Number(value);

/** Sous-tâches de l'action relue après chaque écriture. */
export interface ActionSubtasksLive {
  tasksValue: unknown;
  /** Utilisateur connecté : auteur des sous-tâches ajoutées et des coches. */
  userId: string;
  canEdit: boolean;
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
  /** Classes ajoutées à la fenêtre (position, hauteur, choisies par l'hôte). */
  contentClassName?: string;
  /**
   * Posée à côté d'une autre fenêtre : en-tête et pied sobres, et la fenêtre prend la hauteur
   * que lui donne `contentClassName` (le corps défile, le pied reste en bas).
   */
  docked?: boolean;
}

const DEFAULT_FEATURES = featuresFromFields(DEFAULT_ACTION_FIELDS);

export function ActionEditDialog({
  open,
  onOpenChange,
  actionCtx,
  editingAction,
  milestoneTitle,
  projectEntity,
  onSuccess,
  features = DEFAULT_FEATURES,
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
  contentClassName,
  docked = false,
}: ActionEditDialogProps) {
  const t = useT("modules/cagnotte");
  const mutation = useEditAction(actionCtx);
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
      formatTimestampToFrenchDate: timestampToIso,
      // `set_status` peut effacer les dates : renvoyées même quand le champ est masqué.
      keepDatesOnStatusChange: true,
    });

    if (Object.keys(updates).length === 0) {
      // Rien de modifié : pas d'appel, on informe et on ferme.
      showSuccessToast("ActionsSection.toasts.noModification.title", t);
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

  const status = form.watch("status");
  const tags = form.watch("tags");
  const contributors = form.watch("contributors");
  const startDate = form.watch("startDate");
  const endDate = form.watch("endDate");
  const selectedMilestoneId = form.watch("milestoneId") ?? "";
  const importance = form.watch("importance") ?? "";
  const timeSharing = form.watch("timeSharing") ?? "split";

  const errorText = (message?: string) => (message ? String(t(message)) : undefined);
  const { errors } = form.formState;
  const milestoneName = withMilestoneSelect
    ? findMilestoneName(milestones, selectedMilestoneId) ??
      (selectedMilestoneId ? String(t("ActionFields.milestone.missing")) : undefined)
    : milestoneTitle || undefined;

  const trackingCount = [withStatus, withMilestoneSelect, withImportance].filter(Boolean).length;
  const taskList = subtasks ? readTasks(subtasks.tasksValue) : null;
  const candidateCount = candidatures?.contributors.length ?? 0;

  const maxField = withMax ? (
    <label htmlFor="edit-action-max" className="flex items-center gap-1.5">
      {String(t("ActionFields.max.inline"))}
      <Input
        id="edit-action-max"
        type="number"
        min={1}
        step="1"
        placeholder="—"
        aria-label={String(t("ActionFields.max.label"))}
        {...form.register("max", { setValueAs: toNullableNumber })}
        disabled={locked}
        readOnly={maxReadOnly}
        aria-invalid={!!errors.max}
        className="h-8 w-16"
      />
    </label>
  ) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "gap-0 overflow-hidden border bg-card p-0 sm:max-w-2xl",
          docked && "flex flex-col bg-background",
          contentClassName,
        )}
        onEscapeKeyDown={preventCloseOnInlineEscape}
      >
        <ActionDialogHeader title={String(t("ActionsSection.editActionDialog.title"))} plain={docked}>
          {context ? <ActionContextLine context={context} milestoneName={milestoneName} /> : null}
        </ActionDialogHeader>

        <form onSubmit={form.handleSubmit(onValid, onInvalid)} className="contents">
          <div className={cn("space-y-4 overflow-y-auto px-6", docked ? "min-h-0 flex-1 pb-5 pt-1" : "max-h-[70vh] py-5")}>
            {readOnly ? (
              <Alert aria-live="polite">
                <Lock className="h-4 w-4" />
                <AlertDescription>{String(t("ActionFields.readOnly"))}</AlertDescription>
              </Alert>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="edit-action-name">{String(t("ActionFields.name.label"))}</Label>
              <Input
                id="edit-action-name"
                {...form.register("name")}
                placeholder={String(t("ActionFields.name.placeholder"))}
                disabled={locked}
                aria-invalid={!!errors.name}
                className="h-12 text-base font-semibold"
              />
              {errors.name ? <p className="text-xs text-destructive">{errorText(errors.name.message)}</p> : null}
            </div>

            {trackingCount > 0 || withTags ? (
              <ActionSection id="edit-action-tracking" icon={Flag} title={String(t("ActionFields.sections.tracking"))}>
                {trackingCount > 0 ? (
                  <div className={sectionGridClass(trackingCount)}>
                    {withStatus ? (
                      <ActionStatusSelect
                        id="edit-action-status"
                        value={status}
                        onChange={(value) => form.setValue("status", value)}
                        disabled={locked}
                      />
                    ) : null}
                    {withMilestoneSelect ? (
                      <ActionMilestoneSelect
                        id="edit-action-milestone"
                        value={selectedMilestoneId}
                        onChange={(value) => form.setValue("milestoneId", value)}
                        milestones={milestones}
                        disabled={locked}
                      />
                    ) : null}
                    {withImportance ? (
                      <ActionImportanceSelect
                        id="edit-action-importance"
                        value={importance}
                        onChange={(value) => form.setValue("importance", value)}
                        disabled={locked}
                      />
                    ) : null}
                  </div>
                ) : null}
                {withTags ? (
                  <div className="space-y-2">
                    <Label>{String(t("ActionFields.tags.label"))}</Label>
                    <TagsInput
                      tags={tags}
                      onTagsChange={(value) => form.setValue("tags", statusOwnsTags ? withoutStatusTags(value) : value)}
                      maxTags={10}
                      texts={{
                        placeholder: String(t("ActionFields.tags.placeholder")),
                        maxReached: String(t("ActionFields.tags.maxReached")),
                      }}
                    />
                  </div>
                ) : null}
              </ActionSection>
            ) : null}

            <ActionSection
              id="edit-action-schedule"
              icon={CalendarDays}
              title={String(t(withDates ? "ActionFields.sections.schedule" : "ActionFields.sections.reward"))}
            >
              <div
                className={cn(
                  "grid grid-cols-1 gap-3",
                  // Selon la place de la fenêtre, pas de l'écran : posée à côté d'une autre, elle est
                  // étroite — les deux dates d'abord côte à côte, la récompense dessous.
                  withDates && "@md:grid-cols-2 @xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_8.5rem]",
                )}
              >
                {withDates ? (
                  <ActionDateTimeFields
                    idPrefix="edit-action"
                    startDate={startDate}
                    endDate={endDate}
                    onStartDateChange={(value) => form.setValue("startDate", value)}
                    onEndDateChange={(value) => form.setValue("endDate", value)}
                    startError={errorText(errors.startDate?.message)}
                    endError={errorText(errors.endDate?.message)}
                    disabled={locked}
                  />
                ) : null}
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="edit-action-credits">{String(t("ActionFields.credits.label"))}</Label>
                  <div className="relative">
                    <Input
                      id="edit-action-credits"
                      type="number"
                      min={0}
                      step="1"
                      {...form.register("credits", { valueAsNumber: true })}
                      disabled={locked}
                      readOnly={creditsReadOnly}
                      aria-invalid={!!errors.credits}
                      className={cn("pr-16", withDates ? "" : "sm:w-44")}
                    />
                    <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">
                      {String(t("ActionFields.credits.unit"))}
                    </span>
                  </div>
                  {errors.credits ? <p className="text-xs text-destructive">{errorText(errors.credits.message)}</p> : null}
                </div>
              </div>
            </ActionSection>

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
                    sharing={timeSharing}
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
                  <div className="space-y-2" role="group" aria-labelledby="edit-action-assign-label">
                    <Label id="edit-action-assign-label">{String(t("ActionFields.contributors.label"))}</Label>
                    <SelectMember
                      entity={projectEntity}
                      value={contributors}
                      onChange={(next) => form.setValue("contributors", Array.isArray(next) ? next : next ? [next] : [])}
                      multiple
                      searchType="citoyens"
                      disabled={locked}
                      placeholder={String(t("ActionFields.contributors.placeholder"))}
                      searchPlaceholder={String(t("ActionFields.contributors.placeholder"))}
                    />
                  </div>
                ) : null}
              </ActionSection>
            ) : null}

            {errors.root?.message ? (
              <Alert variant="destructive" aria-live="polite">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{errors.root.message}</AlertDescription>
              </Alert>
            ) : null}

            {isPending ? (
              <Alert aria-live="polite" className="border-primary/20 bg-primary/5 text-primary">
                <Loader2 className="h-4 w-4 animate-spin" />
                <AlertDescription className="text-primary">
                  {String(t("ActionsSection.editActionDialog.updatingState"))}
                </AlertDescription>
              </Alert>
            ) : null}
          </div>

          <DialogFooter
            className={cn(
              "border-t px-6",
              docked ? "py-3" : "border-primary/25 bg-accent/40 py-4",
              onDelete && "sm:justify-between",
            )}
          >
            {onDelete ? (
              <Button
                type="button"
                variant="ghost"
                onClick={onDelete}
                disabled={isPending}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
                {String(t("ActionsSection.actionsButtons.delete"))}
              </Button>
            ) : null}
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
                {String(t("ActionsSection.editActionDialog.cancel"))}
              </Button>
              {readOnly ? null : (
                <Button type="submit" disabled={isPending}>
                  {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  {isPending
                    ? String(t("ActionsSection.editActionDialog.submitting"))
                    : String(t("ActionsSection.editActionDialog.submit"))}
                </Button>
              )}
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
