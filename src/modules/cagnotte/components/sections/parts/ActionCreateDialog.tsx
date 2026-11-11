/**
 * Modale de création d'une action (RHF) : mêmes sections que l'édition, selon `features`.
 * Les sous-tâches saisies partent après la création ; les candidatures se gèrent en édition.
 * Toasts par `useCreateAction`.
 */
import "@/modules/cagnotte/i18n";
import { useEffect, useMemo, useState } from "react";
import { useForm, type FieldErrors, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CalendarDays, Flag, ListChecks, Loader2, Plus, Users } from "lucide-react";
import { toast } from "sonner";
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
import { cn } from "@/lib/utils";
import { useCreateAction, type ActionMutationContext } from "@/modules/cagnotte/actions/mutations";
import {
  actionCreateFormSchema,
  actionCreateOptionalMilestoneFormSchema,
  type ActionCreateFormData,
} from "@/modules/cagnotte/schemaForm";
import {
  DEFAULT_ACTION_FIELDS,
  featuresFromFields,
  type ActionDialogFeatures,
  type ActionMilestoneOption,
  type ActionVisibleStatus,
} from "@/modules/cagnotte/types";
import { withoutStatusTags } from "@/modules/cagnotte/lib/actionStatus";
import { applyTaskOperationLocally, sumCheckedMinutes, type ActionTask } from "@/modules/cagnotte/lib/actionTasks";
import { findMilestoneName } from "@/modules/cagnotte/lib/projectMilestoneOptions";
import { getApiErrorMessage } from "@/modules/cagnotte/lib/milestoneMutationHandlers";
import { normalizeActionStatus } from "@/modules/cagnotte/utils/dataTransform";
import { ActionContextLine, type ActionDialogContext } from "./actionFields/ActionContextLine";
import { ActionDateTimeFields } from "./actionFields/ActionDateTimeFields";
import { ActionDialogHeader } from "./actionFields/ActionDialogHeader";
import { ActionImportanceSelect } from "./actionFields/ActionImportanceSelect";
import { ActionMilestoneSelect } from "./actionFields/ActionMilestoneSelect";
import { ActionSection } from "./actionFields/ActionSection";
import { ActionStatusSelect } from "./actionFields/ActionStatusSelect";
import { ActionSubtasksList, SubtasksProgress } from "./actionFields/ActionSubtasksList";
import { ActionTimeSpentFields } from "./actionFields/ActionTimeSpentFields";
import { preventCloseOnInlineEscape, sectionGridClass } from "./actionFields/layout";

/** Champ nombre facultatif : vide → `null`. */
const toNullableNumber = (value: unknown) =>
  value === "" || value === null || value === undefined ? null : Number(value);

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
  /** Utilisateur connecté : auteur des sous-tâches saisies. */
  userId?: string;
  /**
   * Contributeurs proposés à l'ouverture (avec le champ `contributors`) ; une nouvelle liste
   * réinitialise le formulaire.
   */
  defaultContributors?: readonly SelectMemberValue[];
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

const DEFAULT_FEATURES = featuresFromFields(DEFAULT_ACTION_FIELDS);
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
  features = DEFAULT_FEATURES,
  milestones = [],
  creditsReadOnly = false,
  defaultCredits = 0,
  maxReadOnly = false,
  context,
  userId = "",
  defaultContributors = NO_CONTRIBUTORS,
  defaultStartDate = "",
  defaultEndDate = "",
  defaultTimeSpent = 0,
  defaultStatus = "todo",
  contentClassName,
  docked = false,
}: ActionCreateDialogProps) {
  const t = useT("modules/cagnotte");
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
  // Sous-tâches saisies, ajoutées à l'action une fois créée.
  const [subtasks, setSubtasks] = useState<ActionTask[]>([]);

  useEffect(() => {
    if (!open) return;
    form.reset(initialValues);
    form.clearErrors();
    setSubtasks([]);
  }, [open, initialValues, form]);

  const isPending = mutation.isPending;
  // Avec des sous-tâches, le temps passé est la somme des cochées.
  const hasSubtasks = withSubtasks && subtasks.length > 0;

  const onValid = (data: ActionCreateFormData) => {
    // Le backend résout `mentions: usernames[]` en `links.contributors.{userId}` ; les
    // Organizations n'ont pas d'username.
    const contributorUsernames = data.contributors
      .filter((c) => c.type === "citoyens" && typeof c.username === "string")
      .map((c) => c.username as string)
      .filter((u) => u.length > 0);
    const manualTimeSpent = withTimeSpent ? (data.timeSpent ?? 0) : defaultTimeSpent;
    const timeSpent = hasSubtasks ? sumCheckedMinutes(subtasks) : manualTimeSpent;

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
      },
      {
        onSuccess: (result) => {
          if (result.subtasksNotSaved) {
            toast.warning(String(t("ActionFields.subtasks.toasts.notSaved", undefined, { count: result.subtasksNotSaved })));
          }
          onOpenChange(false);
          onSuccess?.({ actionId: result.actionId, status: normalizeActionStatus(data.status) });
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

  const status = form.watch("status");
  const selectedMilestoneId = form.watch("milestoneId");
  const importance = form.watch("importance") ?? "";
  const timeSharing = form.watch("timeSharing") ?? "split";
  const tags = form.watch("tags");
  const contributors = form.watch("contributors");
  const startDate = form.watch("startDate");
  const endDate = form.watch("endDate");

  const errorText = (message?: string) => (message ? String(t(message)) : undefined);
  const { errors } = form.formState;
  const trackingCount = [withStatus, withMilestoneSelect, withImportance].filter(Boolean).length;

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
        <ActionDialogHeader title={String(t("ActionsSection.createActionDialog.title"))} plain={docked}>
          {context ? (
            <ActionContextLine
              context={context}
              milestoneName={withMilestoneSelect ? findMilestoneName(milestones, selectedMilestoneId) : milestoneTitle || undefined}
            />
          ) : null}
        </ActionDialogHeader>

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

            {trackingCount > 0 || withTags ? (
              <ActionSection id="new-action-tracking" icon={Flag} title={String(t("ActionFields.sections.tracking"))}>
                {trackingCount > 0 ? (
                  <div className={sectionGridClass(trackingCount)}>
                    {withStatus ? (
                      <ActionStatusSelect
                        id="new-action-status"
                        value={status}
                        onChange={(value) => form.setValue("status", value)}
                        disabled={isPending}
                      />
                    ) : null}
                    {withMilestoneSelect ? (
                      <ActionMilestoneSelect
                        id="new-action-milestone"
                        value={selectedMilestoneId}
                        onChange={(value) => form.setValue("milestoneId", value)}
                        milestones={milestones}
                        disabled={isPending}
                      />
                    ) : null}
                    {withImportance ? (
                      <ActionImportanceSelect
                        id="new-action-importance"
                        value={importance}
                        onChange={(value) => form.setValue("importance", value)}
                        disabled={isPending}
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
                    sharing={timeSharing}
                    onSharingChange={(value) => form.setValue("timeSharing", value)}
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
                    <label htmlFor="new-action-max" className="flex items-center gap-1.5">
                      {String(t("ActionFields.max.inline"))}
                      <Input
                        id="new-action-max"
                        type="number"
                        min={1}
                        step="1"
                        placeholder="—"
                        aria-label={String(t("ActionFields.max.label"))}
                        {...form.register("max", { setValueAs: toNullableNumber })}
                        disabled={isPending}
                        readOnly={maxReadOnly}
                        aria-invalid={!!errors.max}
                        className="h-8 w-16"
                      />
                    </label>
                  ) : undefined
                }
              >
                {errors.max ? <p className="text-xs text-destructive">{errorText(errors.max.message)}</p> : null}
                {withContributors ? (
                  <div className="space-y-2" role="group" aria-labelledby="new-action-assign-label">
                    <Label id="new-action-assign-label">{String(t("ActionFields.contributors.label"))}</Label>
                    <SelectMember
                      entity={projectEntity}
                      value={contributors}
                      onChange={(next) => form.setValue("contributors", Array.isArray(next) ? next : next ? [next] : [])}
                      multiple
                      searchType="citoyens"
                      disabled={isPending}
                      placeholder={String(t("ActionFields.contributors.placeholder"))}
                      searchPlaceholder={String(t("ActionFields.contributors.placeholder"))}
                    />
                  </div>
                ) : null}
                {withMax ? <p className="text-xs text-muted-foreground">{String(t("ActionFields.max.hint"))}</p> : null}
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
                  {String(t("ActionsSection.createActionDialog.savingState"))}
                </AlertDescription>
              </Alert>
            ) : null}
          </div>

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
