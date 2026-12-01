/**
 * Champs et sections communs aux modales de création et d'édition d'une action : contrôlés par
 * la modale (valeurs, `onChange`, enregistrements RHF), identifiants préfixés par `idPrefix`.
 */
import type { ReactNode } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { AlertCircle, CalendarDays, EyeOff, Flag, Loader2 } from "lucide-react";
import type { Project } from "@communecter/cocolight-api-client";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TagsInput } from "@/components/form/TagsInput";
import { SelectMember, type SelectMemberValue } from "@/components/form/SelectMember";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import { withoutStatusTags } from "@/modules/cagnotte/lib/actionStatus";
import { ACTION_MAX_TAGS, type ActionDialogFeatures, type ActionMilestoneOption, type ActionVisibleStatus } from "@/modules/cagnotte/types";
import { ActionDateTimeFields } from "./ActionDateTimeFields";
import { ActionImportanceSelect } from "./ActionImportanceSelect";
import { ActionMilestoneSelect } from "./ActionMilestoneSelect";
import { ActionSection } from "./ActionSection";
import { ActionStatusSelect } from "./ActionStatusSelect";
import { sectionGridClass } from "./layout";

function FieldError({ message }: { message?: string }) {
  return message ? <p className="text-xs text-destructive">{message}</p> : null;
}

interface ActionTitleFieldProps {
  idPrefix: string;
  registration: UseFormRegisterReturn;
  error?: string;
  disabled: boolean;
}

/** Titre de l'action, en tête du formulaire. */
export function ActionTitleField({ idPrefix, registration, error, disabled }: ActionTitleFieldProps) {
  const t = useT("modules/cagnotte");
  return (
    <div className="space-y-2">
      <Label htmlFor={`${idPrefix}-name`}>{String(t("ActionFields.name.label"))}</Label>
      <Input
        id={`${idPrefix}-name`}
        {...registration}
        placeholder={String(t("ActionFields.name.placeholder"))}
        disabled={disabled}
        aria-invalid={!!error}
        className="h-12 text-base font-semibold"
      />
      <FieldError message={error} />
    </div>
  );
}

interface ActionTrackingSectionProps {
  idPrefix: string;
  features: ActionDialogFeatures;
  status: ActionVisibleStatus;
  onStatusChange: (status: ActionVisibleStatus) => void;
  milestoneId: string;
  onMilestoneChange: (milestoneId: string) => void;
  milestones: readonly ActionMilestoneOption[];
  importance: string;
  onImportanceChange: (importance: string) => void;
  tags: string[];
  onTagsChange: (tags: string[]) => void;
  disabled: boolean;
}

/** Section « Suivi » : statut, jalon, priorité et tags ; absente sans aucun de ces champs. */
export function ActionTrackingSection({
  idPrefix,
  features,
  status,
  onStatusChange,
  milestoneId,
  onMilestoneChange,
  milestones,
  importance,
  onImportanceChange,
  tags,
  onTagsChange,
  disabled,
}: ActionTrackingSectionProps) {
  const t = useT("modules/cagnotte");
  const count = [features.status, features.milestone, features.importance].filter(Boolean).length;
  if (count === 0 && !features.tags) return null;
  // Les tags d'état (totest, next, discuter) appartiennent au sélecteur de statut.
  const statusOwnsTags = !!features.status && !!features.tags;

  return (
    <ActionSection id={`${idPrefix}-tracking`} icon={Flag} title={String(t("ActionFields.sections.tracking"))}>
      {count > 0 ? (
        <div className={sectionGridClass(count)}>
          {features.status ? (
            <ActionStatusSelect id={`${idPrefix}-status`} value={status} onChange={onStatusChange} disabled={disabled} />
          ) : null}
          {features.milestone ? (
            <ActionMilestoneSelect
              id={`${idPrefix}-milestone`}
              value={milestoneId}
              onChange={onMilestoneChange}
              milestones={milestones}
              disabled={disabled}
            />
          ) : null}
          {features.importance ? (
            <ActionImportanceSelect
              id={`${idPrefix}-importance`}
              value={importance}
              onChange={onImportanceChange}
              disabled={disabled}
            />
          ) : null}
        </div>
      ) : null}
      {features.tags ? (
        <div className="space-y-2">
          <Label>{String(t("ActionFields.tags.label"))}</Label>
          <TagsInput
            tags={tags}
            onTagsChange={(value) => onTagsChange(statusOwnsTags ? withoutStatusTags(value) : value)}
            maxTags={ACTION_MAX_TAGS}
            disabled={disabled}
            texts={{
              placeholder: String(t("ActionFields.tags.placeholder")),
              maxReached: String(t("ActionFields.tags.maxReached")),
            }}
          />
          {tags.some((tag) => tag.trim().toLowerCase() === "off") ? (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {String(t("ActionFields.tags.offWarning"))}
            </p>
          ) : null}
        </div>
      ) : null}
    </ActionSection>
  );
}

interface ActionScheduleSectionProps {
  idPrefix: string;
  withDates: boolean;
  startDate: string;
  endDate: string;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  startError?: string;
  endError?: string;
  creditsRegistration: UseFormRegisterReturn;
  creditsError?: string;
  creditsReadOnly: boolean;
  /** Récompense affichée (défaut) ; masquée dans la vue « Avancement ». */
  withCredits?: boolean;
  disabled: boolean;
}

/** Section « Quand et pour combien » : dates (champ `dates`) et récompense. */
export function ActionScheduleSection({
  idPrefix,
  withDates,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  startError,
  endError,
  creditsRegistration,
  creditsError,
  creditsReadOnly,
  withCredits = true,
  disabled,
}: ActionScheduleSectionProps) {
  const t = useT("modules/cagnotte");
  if (!withDates && !withCredits) return null;
  return (
    <ActionSection
      id={`${idPrefix}-schedule`}
      icon={CalendarDays}
      title={String(t(withDates ? "ActionFields.sections.schedule" : "ActionFields.sections.reward"))}
    >
      {/* Selon la place de la fenêtre, pas de l'écran (cf. ActionSection) : posée à côté
          d'une autre, elle est étroite. */}
      <div className={cn("grid grid-cols-1 gap-3", withDates && "@md:grid-cols-2")}>
        {withDates ? (
          <ActionDateTimeFields
            idPrefix={idPrefix}
            startDate={startDate}
            endDate={endDate}
            onStartDateChange={onStartDateChange}
            onEndDateChange={onEndDateChange}
            startError={startError}
            endError={endError}
            disabled={disabled}
          />
        ) : null}
        {withCredits ? (
          <div className="min-w-0 space-y-2">
            <Label htmlFor={`${idPrefix}-credits`}>{String(t("ActionFields.credits.label"))}</Label>
            <div className="relative">
              <Input
                id={`${idPrefix}-credits`}
                type="number"
                min={0}
                step="1"
                {...creditsRegistration}
                disabled={disabled}
                readOnly={creditsReadOnly}
                aria-invalid={!!creditsError}
                className={cn("pr-16", withDates ? "" : "sm:w-44")}
              />
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">
                {String(t("ActionFields.credits.unit"))}
              </span>
            </div>
            <FieldError message={creditsError} />
          </div>
        ) : null}
      </div>
    </ActionSection>
  );
}

interface ActionMaxFieldProps {
  idPrefix: string;
  registration: UseFormRegisterReturn;
  invalid: boolean;
  readOnly: boolean;
  disabled: boolean;
}

/** Nombre maximum de contributeurs, dans l'en-tête de la section des personnes. */
export function ActionMaxField({ idPrefix, registration, invalid, readOnly, disabled }: ActionMaxFieldProps) {
  const t = useT("modules/cagnotte");
  return (
    <label htmlFor={`${idPrefix}-max`} className="flex items-center gap-1.5">
      {String(t("ActionFields.max.inline"))}
      <Input
        id={`${idPrefix}-max`}
        type="number"
        min={1}
        step="1"
        placeholder="—"
        aria-label={String(t("ActionFields.max.label"))}
        {...registration}
        disabled={disabled}
        readOnly={readOnly}
        aria-invalid={invalid}
        className="h-8 w-16"
      />
    </label>
  );
}

interface ActionContributorsFieldProps {
  idPrefix: string;
  /** Projet de l'action : on y cherche les membres ; `null` désactive la recherche. */
  project: Project | null;
  value: SelectMemberValue[];
  onChange: (contributors: SelectMemberValue[]) => void;
  disabled: boolean;
}

/**
 * Contributeurs à envoyer à la création : le backend résout `mentions: usernames[]` en
 * `links.contributors.{userId}` ; les Organizations n'ont pas d'username.
 */
export function contributorUsernames(contributors: readonly SelectMemberValue[]): string[] {
  return contributors
    .filter((c) => c.type === "citoyens" && typeof c.username === "string")
    .map((c) => c.username as string)
    .filter((u) => u.length > 0);
}

/** Contributeurs assignés, choisis parmi les membres du projet. */
export function ActionContributorsField({ idPrefix, project, value, onChange, disabled }: ActionContributorsFieldProps) {
  const t = useT("modules/cagnotte");
  return (
    <div className="space-y-2" role="group" aria-labelledby={`${idPrefix}-assign-label`}>
      <Label id={`${idPrefix}-assign-label`}>{String(t("ActionFields.contributors.label"))}</Label>
      <SelectMember
        entity={project}
        value={value}
        onChange={(next) => onChange(Array.isArray(next) ? next : next ? [next] : [])}
        multiple
        searchType="citoyens"
        disabled={disabled}
        placeholder={String(t("ActionFields.contributors.placeholder"))}
        searchPlaceholder={String(t("ActionFields.contributors.placeholder"))}
      />
    </div>
  );
}

/** Erreur générale du formulaire, puis l'enregistrement en cours (`pending` : son message). */
export function ActionFormAlerts({ error, pending }: { error?: string; pending?: ReactNode }) {
  return (
    <>
      {error ? (
        <Alert variant="destructive" aria-live="polite">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {pending ? (
        <Alert aria-live="polite" className="border-primary/20 bg-primary/5 text-primary">
          <Loader2 className="h-4 w-4 animate-spin" />
          <AlertDescription className="text-primary">{pending}</AlertDescription>
        </Alert>
      ) : null}
    </>
  );
}
