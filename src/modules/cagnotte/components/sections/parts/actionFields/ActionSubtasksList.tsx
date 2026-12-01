/**
 * Liste des sous-tâches de la section « Avancement » : cocher, ajouter, renommer, minutes,
 * supprimer. L'hôte applique chaque geste (`onOperation`) : écrit aussitôt en édition, gardé
 * dans une liste locale à la création.
 */
import { useRef, useState, type KeyboardEvent } from "react";
import { Check, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import {
  DEFAULT_SUBTASK_MINUTES,
  tasksProgress,
  toMinutes,
  type ActionTask,
  type ActionTaskOperation,
} from "@/modules/cagnotte/lib/actionTasks";

interface ActionSubtasksListProps {
  tasks: readonly ActionTask[];
  /** Cocher, ajouter, modifier, supprimer ; sinon lecture seule. */
  canEdit: boolean;
  /** Un geste en cours d'enregistrement : tout est figé. */
  pending: boolean;
  /** Ajout fermé (action terminée) : ce motif remplace la ligne d'ajout. */
  addDisabledReason?: string;
  /** Applique un geste ; `onDone` vide la saisie, une fois le geste pris en compte. */
  onOperation: (operation: ActionTaskOperation, onDone?: () => void) => void;
}

interface Draft {
  taskId: string;
  label: string;
  minutes: string;
}

/** Résumé pour l'en-tête de la section : sous-tâches cochées sur le total, minutes cochées. */
export function SubtasksProgress({ tasks }: { tasks: readonly ActionTask[] }) {
  const t = useT("modules/cagnotte");
  const { done, total, minutes } = tasksProgress(tasks);
  const params = { done: String(done), total: String(total), minutes: String(minutes) };
  return <>{String(t("ActionFields.progress.summary", undefined, params))}</>;
}

export function ActionSubtasksList({ tasks, canEdit, pending, addDisabledReason, onOperation }: ActionSubtasksListProps) {
  const t = useT("modules/cagnotte");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [newLabel, setNewLabel] = useState("");
  // Préremplie : une sous-tâche ajoutée sans y penser compte 15 min, pas zéro.
  const [newMinutes, setNewMinutes] = useState(String(DEFAULT_SUBTASK_MINUTES));
  const minutesRef = useRef<HTMLInputElement>(null);

  const add = () => {
    const label = newLabel.trim();
    if (!label || pending) return;
    onOperation({ kind: "add", label, minutes: toMinutes(newMinutes) }, () => {
      setNewLabel("");
      setNewMinutes(String(DEFAULT_SUBTASK_MINUTES));
    });
  };

  const saveDraft = () => {
    if (!draft || pending) return;
    const task = tasks.find((item) => item.taskId === draft.taskId);
    const label = draft.label.trim();
    const minutes = toMinutes(draft.minutes);
    const labelChanged = label !== "" && label !== task?.task;
    const minutesChanged = minutes !== task?.timeSpent;
    if (!labelChanged && !minutesChanged) {
      setDraft(null);
      return;
    }
    onOperation(
      {
        kind: "edit",
        taskId: draft.taskId,
        ...(labelChanged ? { label } : {}),
        ...(minutesChanged ? { minutes } : {}),
      },
      () => setDraft(null),
    );
  };

  // Entrée valide sans soumettre le formulaire de la modale ; Échap annule la saisie.
  const onDraftKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      saveDraft();
    } else if (event.key === "Escape") {
      setDraft(null);
    }
  };
  // Entrée enchaîne libellé → minutes → ajout ; les minutes partent de la durée par défaut.
  const onLabelKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (!newLabel.trim()) return;
    minutesRef.current?.focus();
    minutesRef.current?.select();
  };
  const onMinutesKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    add();
  };

  const { done, total } = tasksProgress(tasks);

  const renderDraft = (current: Draft) => (
    <li key={current.taskId} className="flex items-center gap-2 rounded-lg bg-muted/60 px-2 py-1.5">
      <Input
        data-inline-edit=""
        value={current.label}
        onChange={(event) => setDraft({ ...current, label: event.target.value })}
        onKeyDown={onDraftKeyDown}
        aria-label={String(t("ActionFields.subtasks.labelInput"))}
        disabled={pending}
        className="h-8 flex-1"
      />
      <Input
        data-inline-edit=""
        type="number"
        min={0}
        step="1"
        value={current.minutes}
        onChange={(event) => setDraft({ ...current, minutes: event.target.value })}
        onKeyDown={onDraftKeyDown}
        aria-label={String(t("ActionFields.subtasks.minutesInput"))}
        disabled={pending}
        className="h-8 w-20"
      />
      <Button
        type="button"
        size="icon"
        className="h-8 w-8"
        onClick={saveDraft}
        disabled={pending}
        aria-label={String(t("ActionFields.subtasks.save"))}
      >
        <Check className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        onClick={() => setDraft(null)}
        disabled={pending}
        aria-label={String(t("ActionFields.subtasks.cancel"))}
      >
        <X className="h-4 w-4" />
      </Button>
    </li>
  );

  const renderTask = (task: ActionTask, index: number) => {
    if (draft && draft.taskId === task.taskId) return renderDraft(draft);
    const name = task.task || "—";
    // Sans identifiant, une sous-tâche ne se désigne pas : affichée seulement.
    const editable = canEdit && task.taskId !== "";
    return (
      <li key={task.taskId || `index-${index}`} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-muted/60">
        <Checkbox
          checked={task.checked}
          onCheckedChange={(checked) => onOperation({ kind: "toggle", taskId: task.taskId, checked: checked === true })}
          disabled={!editable || pending}
          aria-label={String(t("ActionFields.subtasks.check", undefined, { name }))}
        />
        <span className={cn("min-w-0 flex-1 break-words text-sm", task.checked && "text-muted-foreground line-through")}>
          {name}
        </span>
        {task.timeSpent > 0 ? (
          <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {String(t("ActionFields.subtasks.minutes", undefined, { count: String(task.timeSpent) }))}
          </span>
        ) : null}
        {editable ? (
          <span className="flex shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground"
              onClick={() =>
                setDraft({ taskId: task.taskId, label: task.task, minutes: task.timeSpent ? String(task.timeSpent) : "" })
              }
              disabled={pending}
              aria-label={String(t("ActionFields.subtasks.edit", undefined, { name }))}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-destructive"
              onClick={() => onOperation({ kind: "remove", taskId: task.taskId })}
              disabled={pending}
              aria-label={String(t("ActionFields.subtasks.remove", undefined, { name }))}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </span>
        ) : null}
      </li>
    );
  };

  return (
    <div className="space-y-3">
      {total > 0 ? (
        <>
          <Progress
            value={(done / total) * 100}
            className="h-1.5"
            aria-label={String(t("ActionFields.subtasks.progressLabel"))}
          />
          <ul className="space-y-0.5">{tasks.map(renderTask)}</ul>
        </>
      ) : (
        <p className="text-xs text-muted-foreground">{String(t("ActionFields.subtasks.empty"))}</p>
      )}
      {canEdit && addDisabledReason ? <p className="text-xs text-muted-foreground">{addDisabledReason}</p> : null}
      {canEdit && !addDisabledReason ? (
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={newLabel}
            onChange={(event) => setNewLabel(event.target.value)}
            onKeyDown={onLabelKeyDown}
            placeholder={String(t("ActionFields.subtasks.addPlaceholder"))}
            aria-label={String(t("ActionFields.subtasks.addPlaceholder"))}
            disabled={pending}
            className="h-9 min-w-0 grow basis-full border-dashed bg-transparent sm:basis-0"
          />
          <Input
            type="number"
            min={0}
            step="1"
            value={newMinutes}
            ref={minutesRef}
            onChange={(event) => setNewMinutes(event.target.value)}
            onKeyDown={onMinutesKeyDown}
            placeholder={String(t("ActionFields.subtasks.minutesPlaceholder"))}
            aria-label={String(t("ActionFields.subtasks.minutesInput"))}
            disabled={pending}
            className="h-9 w-20"
          />
          <Button type="button" variant="outline" size="sm" className="h-9 max-sm:grow" onClick={add} disabled={pending || !newLabel.trim()}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            {String(t("ActionFields.subtasks.add"))}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
