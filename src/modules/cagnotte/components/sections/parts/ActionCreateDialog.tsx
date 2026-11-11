/**
 * Modale de création d'une action (RHF) : mêmes sections que l'édition, selon `features`.
 * Les sous-tâches et les commentaires saisis partent après la création ; les candidatures se
 * gèrent en édition. Toasts par `useCreateAction`.
 */
import "@/modules/cagnotte/i18n";
import { useEffect, useId, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch, type FieldErrors, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info, ListChecks, Loader2, Plus, Users } from "lucide-react";
import { toast } from "sonner";
import type { Project } from "@communecter/cocolight-api-client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import type { SelectMemberValue } from "@/components/form/SelectMember";
import { useT } from "@/hooks/useT";
import { useCreateAction, type ActionMutationContext, type HostCompleteAction } from "@/modules/cagnotte/actions/mutations";
import {
  actionCreateFormSchema,
  actionCreateOptionalMilestoneFormSchema,
  type ActionCreateFormData,
} from "@/modules/cagnotte/schemaForm";
import {
  DEFAULT_ACTION_FEATURES,
  type ActionDialogFeatures,
  type ActionMilestoneOption,
  type ActionVisibleStatus,
} from "@/modules/cagnotte/types";
import { withoutStatusTags } from "@/modules/cagnotte/lib/actionStatus";
import { closingDeclarationAt, closingGuardIssues } from "@/modules/cagnotte/lib/actionClosingGuard";
import { mergeDrafts, type ActionCommentDraft } from "@/modules/cagnotte/lib/actionCommentDrafts";
import { applyTaskOperationLocally, sumCheckedMinutes, type ActionTask } from "@/modules/cagnotte/lib/actionTasks";
import { findMilestoneName } from "@/modules/cagnotte/lib/projectMilestoneOptions";
import { getApiErrorMessage } from "@/modules/cagnotte/lib/milestoneMutationHandlers";
import { timeFromDates, type DateRange } from "@/modules/cagnotte/utils/actionDateHelpers";
import { toNullableNumber } from "@/modules/cagnotte/utils/coerce";
import { normalizeActionStatus } from "@/modules/cagnotte/utils/dataTransform";
import { ActionCommentDraftsSection } from "./actionFields/ActionCommentsSection";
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
import { ActionSubtasksList, SubtasksProgress } from "./actionFields/ActionSubtasksList";
import { ActionTimeSpentFields } from "./actionFields/ActionTimeSpentFields";
import { preventCloseOnInlineEscape } from "./actionFields/layout";

export interface ActionCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Contexte de mutation (apiClient + projectId) — passé à `useCreateAction`. */
  actionCtx: ActionMutationContext;
  /** Jalon proposé (`""` = aucun) ; imposé quand `features.milestone` est absent. */
  milestoneId: string;
  /** Nom du jalon imposé, pour la ligne de contexte. */
  milestoneTitle: string;
  /** Entité Project parente, pour le sélecteur de contributeurs ; `null` le désactive. */
  projectEntity: Project | null;
  /**
   * Après création, une fois la modale fermée : l'`actionId` (vide si la résolution a échoué) et
   * le statut validé, pour que l'hôte place sa cible de défilement dans la bonne section
   * (« active » / « done »).
   */
  onSuccess?: (result: { actionId: string; status: "todo" | "done" }) => void;
  /** Champs affichés ; défaut `DEFAULT_ACTION_FIELDS`. */
  features?: ActionDialogFeatures;
  /** Jalons proposés quand `features.milestone` est actif. */
  milestones?: readonly ActionMilestoneOption[];
  /** Récompense affichée mais non modifiable. */
  creditsReadOnly?: boolean;
  /** Récompense proposée à l'ouverture (défaut 0). */
  defaultCredits?: number;
  /** Maximum de contributeurs affiché mais non modifiable. */
  maxReadOnly?: boolean;
  /** Ligne de contexte sous le titre (projet). */
  context?: ActionDialogContext;
  /** Utilisateur connecté : auteur des sous-tâches et des commentaires saisis. */
  userId?: string;
  /**
   * Contributeurs proposés à l'ouverture (avec le champ `contributors`) ; une nouvelle liste
   * réinitialise le formulaire.
   */
  defaultContributors?: readonly SelectMemberValue[];
  /** Créer en « À tester » ou « Terminé » exige échéance et temps déclaré (`closingGuardIssues`). */
  closingGuard?: boolean;
  /** Clôture propre à l'hôte pour une création en « Terminé » (compact : `/costum/compact/done`). */
  completeAction?: HostCompleteAction;
  /** Dates proposées à l'ouverture (ISO 8601), par exemple une plage tracée sur un calendrier. */
  defaultStartDate?: string;
  defaultEndDate?: string;
  /**
   * Temps passé proposé (minutes) : prérempli avec le champ `timeSpent`, envoyé tel quel
   * sans lui (le travail d'une plage écoulée est déjà fait).
   */
  defaultTimeSpent?: number;
  /** Statut proposé à l'ouverture, envoyé tel quel sans le champ `status` (défaut « À faire »). */
  defaultStatus?: ActionVisibleStatus;
  /** Classes ajoutées à la fenêtre (position, hauteur, choisies par l'hôte). */
  contentClassName?: string;
  /** Posée à côté d'une autre fenêtre (cf. `ActionEditDialog.docked`). */
  docked?: boolean;
}

const NO_CONTRIBUTORS: readonly SelectMemberValue[] = [];

const DEFAULT_VALUES: ActionCreateFormData = {
  name: "",
  credits: 0,
  status: "todo",
  milestoneId: "",
  tags: [],
  contributors: [],
  startDate: "",
  endDate: "",
  importance: "",
  max: null,
  timeSpent: 0,
  timeSharing: "split",
};

export function ActionCreateDialog({
  open,
  onOpenChange,
  actionCtx,
  milestoneId,
  milestoneTitle,
  projectEntity,
  onSuccess,
  features = DEFAULT_ACTION_FEATURES,
  milestones = [],
  creditsReadOnly = false,
  defaultCredits = 0,
  maxReadOnly = false,
  context,
  userId = "",
  defaultContributors = NO_CONTRIBUTORS,
  closingGuard = false,
  completeAction,
  defaultStartDate = "",
  defaultEndDate = "",
  defaultTimeSpent = 0,
  defaultStatus = "todo",
  contentClassName,
  docked = false,
}: ActionCreateDialogProps) {
  const t = useT("modules/cagnotte");
  const formId = useId();
  const queryClient = useQueryClient();
  const mutation = useCreateAction(actionCtx);
  const withMilestoneSelect = !!features.milestone;
  const withDates = !!features.dates;
  const withStatus = !!features.status;
  const withImportance = !!features.importance;
  const withTags = !!features.tags;
  const withContributors = !!features.contributors;
  const withMax = !!features.max;
  const withTimeSpent = !!features.timeSpent;
  const withSubtasks = !!features.subtasks;
  const withComments = !!features.comments;
  // Les tags d'état (totest, next, discuter) appartiennent au sélecteur de statut.
  const statusOwnsTags = withStatus && withTags;
  // Sans sélecteur ni jalon imposé par l'hôte, l'action se crée sans jalon.
  const milestoneOptional = withMilestoneSelect || !milestoneId;

  const resolver = useMemo(
    () =>
      zodResolver(
        milestoneOptional ? actionCreateOptionalMilestoneFormSchema : actionCreateFormSchema,
      ) as Resolver<ActionCreateFormData>,
    [milestoneOptional],
  );
  const initialValues = useMemo<ActionCreateFormData>(
    () => ({
      ...DEFAULT_VALUES,
      credits: defaultCredits,
      milestoneId,
      contributors: withContributors ? [...defaultContributors] : [],
      startDate: defaultStartDate,
      endDate: defaultEndDate,
      timeSpent: defaultTimeSpent,
      status: defaultStatus,
    }),
    [defaultCredits, milestoneId, withContributors, defaultContributors, defaultStartDate, defaultEndDate, defaultTimeSpent, defaultStatus],
  );

  const form = useForm<ActionCreateFormData>({ resolver, defaultValues: initialValues });
  // Sous-tâches et commentaires saisis, ajoutés à l'action une fois créée.
  const [subtasks, setSubtasks] = useState<ActionTask[]>([]);
  const [commentDrafts, setCommentDrafts] = useState<ActionCommentDraft[]>([]);
  // Un commentaire tapé mais pas encore ajouté à la liste.
  const [commentPending, setCommentPending] = useState(false);
  // Vidés à chaque ouverture, comme le formulaire : ajustement pendant le rendu, pas dans l'effet.
  const session = open ? initialValues : null;
  const [sessionFor, setSessionFor] = useState(session);
  if (sessionFor !== session) {
    setSessionFor(session);
    setSubtasks([]);
    setCommentDrafts([]);
    setCommentPending(false);
  }

  useEffect(() => {
    if (!open) return;
    form.reset(initialValues);
    form.clearErrors();
  }, [open, initialValues, form]);

  const isPending = mutation.isPending;
  // Avec des sous-tâches, le temps passé est la somme des cochées.
  const hasSubtasks = withSubtasks && subtasks.length > 0;

  // Temps tiré des dates (`timeFromDates`), sans sous-tâche.
  const fillTimeFromDates = (previous: DateRange, next: DateRange): number | null => {
    if (!withTimeSpent || hasSubtasks) return null;
    const minutes = timeFromDates(form.getValues("timeSpent") ?? 0, previous, next);
    if (minutes !== null) form.setValue("timeSpent", minutes);
    return minutes;
  };
  const changeDate = (field: "startDate" | "endDate", value: string) => {
    const previous = { start: form.getValues("startDate"), end: form.getValues("endDate") };
    form.setValue(field, value);
    fillTimeFromDates(previous, field === "startDate" ? { ...previous, start: value } : { ...previous, end: value });
  };

  const onValid = (data: ActionCreateFormData) => {
    // Le backend résout `mentions: usernames[]` en `links.contributors.{userId}` ; les
    // Organizations n'ont pas d'username.
    const contributorUsernames = data.contributors
      .filter((c) => c.type === "citoyens" && typeof c.username === "string")
      .map((c) => c.username as string)
      .filter((u) => u.length > 0);
    // Créée close sans temps saisi : la durée des dates en tient lieu.
    const closing = data.status === "totest" || data.status === "done";
    const derived = closing ? fillTimeFromDates({ start: "", end: "" }, { start: data.startDate, end: data.endDate }) : null;
    const manualTimeSpent = withTimeSpent ? (derived ?? data.timeSpent ?? 0) : 0;
    const manualTimeSpent = withTimeSpent ? (data.timeSpent ?? 0) : defaultTimeSpent;
    const timeSpent = hasSubtasks ? sumCheckedMinutes(subtasks) : manualTimeSpent;
    const closingIssues = closingGuard
      ? closingGuardIssues({ previousStatus: null, status: data.status, endDate: data.endDate, minutes: timeSpent, features })
      : [];
    if (closingIssues.length > 0) {
      for (const issue of closingIssues) {
        const message = `ActionFields.closingGuard.${issue}`;
        if (issue === "endDate") form.setError("endDate", { type: "closing", message });
        else if (withTimeSpent) form.setError("timeSpent", { type: "closing", message });
        else form.setError("root", { type: "closing", message: String(t(message)) });
      }
      return;
    }
    if (withComments && commentPending) {
      form.setError("root", { type: "comment", message: String(t("ActionFields.comments.drafts.pending")) });
      return;
    }

    form.clearErrors("root");
    mutation.mutate(
      {
        name: data.name,
        credits: data.credits,
        status: data.status,
        milestoneId: data.milestoneId,
        tags: statusOwnsTags ? withoutStatusTags(data.tags) : data.tags,
        contributorUsernames,
        startDate: data.startDate,
        endDate: data.endDate,
        ...(withImportance && data.importance ? { importance: data.importance } : {}),
        ...(withMax && typeof data.max === "number" ? { max: data.max } : {}),
        ...(timeSpent ? { timeSpent } : {}),
        ...(withTimeSpent && data.timeSharing === "each" ? { timeSharing: "each" as const } : {}),
        ...(hasSubtasks ? { subtasks, userId } : {}),
        ...(withComments && commentDrafts.length > 0 ? { comments: commentDrafts } : {}),
        ...(completeAction ? { complete: completeAction, statusAt: closing ? closingDeclarationAt(data.endDate) : undefined } : {}),
      },
      {
        onSuccess: (result) => {
          if (result.notCompleted) {
            toast.warning(String(t("ActionFields.status.notCompleted")), { description: result.notCompleted });
          }
          if (result.subtasksNotSaved) {
            toast.warning(String(t("ActionFields.subtasks.toasts.notSaved", undefined, { count: result.subtasksNotSaved })));
          }
          const notPosted = result.commentsNotPosted ?? [];
          if (notPosted.length > 0) {
            toast.warning(String(t("ActionFields.comments.toasts.notPosted", undefined, { count: notPosted.length })));
            // Gardés en brouillon : le fil de l'action les remet dans son composer à l'ouverture.
            // Clés importées en différé, par leur fichier, comme `buildCommentPayload` (`useCreateAction`).
            if (result.actionId && userId) {
              const target = { type: "actions", id: result.actionId, path: null } as const;
              void import("@/modules/comment/constants/queryKeys").then(({ COMMENT_QUERY_KEYS }) =>
                queryClient.setQueryData(COMMENT_QUERY_KEYS.REFUSED_DRAFT(target, userId), mergeDrafts(notPosted)),
              );
            }
          }
          onOpenChange(false);
          onSuccess?.({ actionId: result.actionId, status: result.notCompleted ? "todo" : normalizeActionStatus(data.status) });
        },
        onError: (error) => {
          const message = getApiErrorMessage(error, String(t("ActionsSection.errors.actionCreateFailed")));
          form.setError("root", { type: "server", message });
        },
      },
    );
  };

  const onInvalid = (errors: FieldErrors<ActionCreateFormData>) => {
    const hasVisibleError = (
      ["name", "credits", "startDate", "endDate", "milestoneId", "max", "timeSpent"] as const
    ).some((field) => errors[field] && (field !== "milestoneId" || withMilestoneSelect));
    if (!hasVisibleError) {
      form.setError("root", {
        type: "validation",
        message: String(t("ActionsSection.errors.actionFormInvalid")),
      });
    }
  };

  const [status, selectedMilestoneId, importance, timeSharing, tags, contributors, startDate, endDate] = useWatch({
    control: form.control,
    name: ["status", "milestoneId", "importance", "timeSharing", "tags", "contributors", "startDate", "endDate"],
  });

  const errorText = (message?: string) => (message ? String(t(message)) : undefined);
  const { errors } = form.formState;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden border bg-card p-0 sm:max-h-[min(calc(100dvh-2rem),max(calc(100dvh-5rem),30rem))] sm:max-w-2xl"
        className={cn(
          "gap-0 overflow-hidden border bg-card p-0 sm:max-w-2xl",
          docked && "flex flex-col bg-background",
          contentClassName,
        )}
        onEscapeKeyDown={preventCloseOnInlineEscape}
      >
        <ActionDialogHeader title={String(t("ActionsSection.createActionDialog.title"))} plain={docked}>
          {context ? (
            <ActionContextLine
              context={context}
              milestoneName={withMilestoneSelect ? findMilestoneName(milestones, selectedMilestoneId) : milestoneTitle || undefined}
            />
          ) : null}
        </ActionDialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {/* Le formulaire n'enveloppe que les champs : les commentaires, hors du <form>, ne
              peuvent pas créer l'action ; « Créer » le vise par `form`. */}
          <form id={formId} onSubmit={form.handleSubmit(onValid, onInvalid)} className="space-y-4">
            <ActionTitleField
              idPrefix="new-action"
              registration={form.register("name")}
              error={errorText(errors.name?.message)}
              disabled={isPending}
            />
        <form onSubmit={form.handleSubmit(onValid, onInvalid)} className="contents">
          <div className={cn("space-y-4 overflow-y-auto px-6", docked ? "min-h-0 flex-1 pb-5 pt-1" : "max-h-[70vh] py-5")}>
            <div className="space-y-2">
              <Label htmlFor="new-action-name">{String(t("ActionFields.name.label"))}</Label>
              <Input
                id="new-action-name"
                {...form.register("name")}
                placeholder={String(t("ActionFields.name.placeholder"))}
                disabled={isPending}
                aria-invalid={!!errors.name}
                className="h-12 text-base font-semibold"
              />
              {errors.name ? <p className="text-xs text-destructive">{errorText(errors.name.message)}</p> : null}
            </div>

            <ActionTrackingSection
              idPrefix="new-action"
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
              disabled={isPending}
            />

            <ActionScheduleSection
              idPrefix="new-action"
              withDates={withDates}
              startDate={startDate}
              endDate={endDate}
              onStartDateChange={(value) => changeDate("startDate", value)}
              onEndDateChange={(value) => changeDate("endDate", value)}
              startError={errorText(errors.startDate?.message)}
              endError={errorText(errors.endDate?.message)}
              creditsRegistration={form.register("credits", { valueAsNumber: true })}
              creditsError={errorText(errors.credits?.message)}
              creditsReadOnly={creditsReadOnly}
              disabled={isPending}
            />
            <ActionSection
              id="new-action-schedule"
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
                    idPrefix="new-action"
                    startDate={startDate}
                    endDate={endDate}
                    onStartDateChange={(value) => form.setValue("startDate", value)}
                    onEndDateChange={(value) => form.setValue("endDate", value)}
                    startError={errorText(errors.startDate?.message)}
                    endError={errorText(errors.endDate?.message)}
                    disabled={isPending}
                  />
                ) : null}
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="new-action-credits">{String(t("ActionFields.credits.label"))}</Label>
                  <div className="relative">
                    <Input
                      id="new-action-credits"
                      type="number"
                      min={0}
                      step="1"
                      {...form.register("credits", { valueAsNumber: true })}
                      disabled={isPending}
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

            {withTimeSpent || withSubtasks ? (
              <ActionSection
                id="new-action-progress"
                icon={ListChecks}
                title={String(t("ActionFields.sections.progress"))}
                aside={hasSubtasks ? <SubtasksProgress tasks={subtasks} /> : undefined}
              >
                {withSubtasks ? (
                  <ActionSubtasksList
                    tasks={subtasks}
                    canEdit
                    pending={isPending}
                    onOperation={(operation, onDone) => {
                      // La première sous-tâche efface le temps saisi à la main.
                      if (subtasks.length === 0) form.resetField("timeSpent");
                      setSubtasks((current) => applyTaskOperationLocally(current, operation));
                      onDone?.();
                    }}
                  />
                ) : null}
                {withSubtasks && withTimeSpent ? <Separator /> : null}
                {withTimeSpent ? (
                  <ActionTimeSpentFields
                    // Remonté quand la source change : champ du formulaire ↔ somme en lecture seule.
                    key={hasSubtasks ? "subtasks" : "manual"}
                    id="new-action-time-spent"
                    minutesProps={
                      hasSubtasks
                        ? { value: sumCheckedMinutes(subtasks) }
                        : form.register("timeSpent", { setValueAs: (value) => toNullableNumber(value) ?? 0 })
                    }
                    fromSubtasks={hasSubtasks}
                    sharing={timeSharing ?? "split"}
                    onSharingChange={(value) => form.setValue("timeSharing", value)}
                    showSharing={!hasSubtasks && (contributors ?? []).length > 1}
                    error={errorText(errors.timeSpent?.message)}
                    disabled={isPending}
                  />
                ) : null}
              </ActionSection>
            ) : null}

            {withMax || withContributors ? (
              <ActionSection
                id="new-action-people"
                icon={Users}
                title={String(t("ActionFields.sections.contributors"))}
                aside={
                  withMax ? (
                    <ActionMaxField
                      idPrefix="new-action"
                      registration={form.register("max", { setValueAs: toNullableNumber })}
                      invalid={!!errors.max}
                      readOnly={maxReadOnly}
                      disabled={isPending}
                    />
                  ) : undefined
                }
              >
                {errors.max ? <p className="text-xs text-destructive">{errorText(errors.max.message)}</p> : null}
                {withContributors ? (
                  <ActionContributorsField
                    idPrefix="new-action"
                    project={projectEntity}
                    value={contributors}
                    onChange={(next) => form.setValue("contributors", next)}
                    disabled={isPending}
                  />
                ) : null}
                {withMax ? <p className="text-xs text-muted-foreground">{String(t("ActionFields.max.hint"))}</p> : null}
              </ActionSection>
            ) : null}

          </form>

          {features.captures ? (
            <p className="flex items-center gap-2 rounded-lg bg-primary/10 px-3 py-2 text-xs text-muted-foreground">
              <Info className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              {String(t("ActionFields.afterCreate.captures"))}
            </p>
          ) : null}

          {withComments && projectEntity ? (
            <ActionCommentDraftsSection
              idPrefix="new-action"
              drafts={{
                project: projectEntity,
                drafts: commentDrafts,
                onDraftsChange: setCommentDrafts,
                onPendingChange: setCommentPending,
                disabled: isPending,
              }}
            />
          ) : null}

          <ActionFormAlerts
            error={errors.root?.message}
            pending={isPending ? String(t("ActionsSection.createActionDialog.savingState")) : undefined}
          />
        </div>

        <DialogFooter className="flex-row justify-end gap-2 border-t border-primary/25 bg-accent/40 px-4 py-3 sm:px-6 sm:py-4">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
            {String(t("ActionsSection.createActionDialog.cancel"))}
          </Button>
          <Button type="submit" form={formId} disabled={isPending}>
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            {isPending
              ? String(t("ActionsSection.createActionDialog.submitting"))
              : String(t("ActionsSection.createActionDialog.submit"))}
          </Button>
        </DialogFooter>
          <DialogFooter className={cn("border-t px-6", docked ? "py-3" : "border-primary/25 bg-accent/40 py-4")}>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
              {String(t("ActionsSection.createActionDialog.cancel"))}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {isPending
                ? String(t("ActionsSection.createActionDialog.submitting"))
                : String(t("ActionsSection.createActionDialog.submit"))}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Re-export pour permettre aux callers d'inférer le type sans dépendre directement
// de SelectMember (ex. tests, parents qui dérivent des helpers).
export type { SelectMemberValue };
