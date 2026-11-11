import { useState, type DragEvent } from "react";
import { Check, GripVertical, ListPlus, Search } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import { useMyOpenActions } from "../hooks/useCompactHeader";
import { formatMinutes } from "../lib/compactHeader";
import { DOCKED_PICKER } from "../lib/dockedDialogs";
import type { CompactDropItem, CompactPickerAction } from "../types";

interface AddToDayDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Projets du tableau de bord (et son porteur) : le serveur refuse une action hors contexte. */
  scopeIds: readonly string[];
  /** Élément en cours de glisser vers la grille (null au relâcher). */
  onDragItem: (item: CompactDropItem | null) => void;
}

/** Fenêtre de « Ma journée » : ses clics ne ferment pas le sélecteur, posé à côté. */
export const DAY_DIALOG_ATTR = "data-compact-day";

/**
 * « Ajouter à ma journée », comme le legacy : toutes mes actions ouvertes,
 * avec leurs sous-tâches, à glisser sur la grille horaire de la journée,
 * ouverte à côté. Une action à sous-tâches ne se glisse pas — elle ne possède
 * pas sa durée — ce sont ses sous-tâches qui se posent ; sur une heure passée,
 * une sous-tâche posée se coche. Le bloc prend le temps déjà déclaré (un quart
 * d'heure au moins). Filtre par projet et par nom.
 */
export function AddToDayDialog({ open, onOpenChange, scopeIds, onDragItem }: AddToDayDialogProps) {
  const t = useT("modules/compact");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn("flex h-[85dvh] w-[min(24rem,calc(100vw-2rem))] max-w-none flex-col gap-3 sm:max-w-none", DOCKED_PICKER)}
        // La journée, à côté, reste à portée : y travailler ne ferme pas le sélecteur.
        onInteractOutside={(e) => {
          if ((e.target as Element | null)?.closest?.(`[${DAY_DIALOG_ATTR}]`)) e.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ListPlus className="size-5 text-primary" />
            {t("compose.title")}
          </DialogTitle>
          <DialogDescription>{t("compose.description")}</DialogDescription>
        </DialogHeader>
        <Picker scopeIds={scopeIds} onDragItem={onDragItem} />
      </DialogContent>
    </Dialog>
  );
}

/** Rendu DANS la fenêtre : filtres remis à zéro à chaque ouverture. */
function Picker({ scopeIds, onDragItem }: Pick<AddToDayDialogProps, "scopeIds" | "onDragItem">) {
  const t = useT("modules/compact");
  const actions = useMyOpenActions(true, scopeIds);
  const [projectId, setProjectId] = useState("");
  const [term, setTerm] = useState("");
  const all = actions.data ?? [];
  const projects = [...new Map(all.map((a) => [a.parentId, a.parentName || t("today.noProject")])).entries()].sort((a, b) =>
    a[1].localeCompare(b[1]),
  );
  const inProject = projectId ? all.filter((a) => a.parentId === projectId) : all;
  const needle = term.trim().toLowerCase();
  const shown = needle
    ? inProject.filter((a) => a.name.toLowerCase().includes(needle) || a.tasks.some((task) => task.name.toLowerCase().includes(needle)))
    : inProject;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={projectId}
          onChange={(e) => setProjectId(e.target.value)}
          aria-label={t("compose.project")}
          className="h-8 w-full min-w-0 rounded-md border bg-background px-2 text-sm"
        >
          <option value="">{t("compose.allProjects")}</option>
          {projects.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <label className="flex h-8 min-w-0 flex-1 items-center gap-1.5 rounded-md border bg-background px-2 focus-within:outline-2 focus-within:outline-ring">
          <Search className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder={t("compose.search")}
            aria-label={t("compose.search")}
            className="min-w-0 flex-1 bg-transparent text-sm outline-none"
          />
        </label>
        {actions.data && (
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
            {shown.length} / {inProject.length}
          </span>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto rounded-md border">
        {actions.error ? (
          <p className="p-4 text-center text-sm text-destructive">{actions.error.message}</p>
        ) : !actions.data ? (
          <div className="space-y-1.5 p-2">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : all.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">{t("compose.empty")}</p>
        ) : shown.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">{t("compose.noMatch")}</p>
        ) : (
          <ul className="divide-y">
            {shown.map((a) => (
              <PickerRow key={a.actionId} action={a} showProject={!projectId} onDragItem={onDragItem} />
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function PickerRow({
  action,
  showProject,
  onDragItem,
}: {
  action: CompactPickerAction;
  showProject: boolean;
  onDragItem: (item: CompactDropItem | null) => void;
}) {
  const t = useT("modules/compact");
  const hasTasks = action.tasks.length > 0;
  const done = action.tasks.filter((task) => task.checked).length;
  const meta = [showProject ? action.parentName || t("today.noProject") : null, action.milestoneName || t("compose.noMilestone")]
    .filter(Boolean)
    .join(" · ");
  const drag = (item: Omit<CompactDropItem, "kind" | "status" | "actionId">) => ({
    draggable: true,
    onDragStart: (e: DragEvent) => {
      // Firefox ne lance pas le glisser sans donnée ; la grille lit l'élément par onDragItem.
      e.dataTransfer.setData("text/plain", item.name);
      e.dataTransfer.effectAllowed = "move";
      onDragItem({ ...item, actionId: action.actionId, kind: "picker", status: item.checked ? "done" : "todo" });
    },
    onDragEnd: () => onDragItem(null),
  });

  return (
    <li className="py-1">
      <div
        {...(hasTasks ? {} : drag({ name: action.name, parentName: action.parentName, minutes: action.minutes }))}
        title={hasTasks ? t("compose.fromSubtasks") : t("compose.dragHint")}
        className={cn("group flex items-center gap-2 px-3 py-1", !hasTasks && "cursor-grab hover:bg-muted/60 active:cursor-grabbing")}
      >
        <GripVertical
          className={cn("-ml-1.5 size-3.5 shrink-0", hasTasks ? "invisible" : "text-muted-foreground/50 group-hover:text-muted-foreground")}
          aria-hidden
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium">{action.name}</span>
          <span className="block truncate text-[11px] text-muted-foreground">
            {meta}
            {hasTasks && ` · ${t("compose.subtasksDone", undefined, { done, total: action.tasks.length })}`}
          </span>
        </span>
        <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">{formatMinutes(action.minutes)}</span>
      </div>
      {hasTasks && (
        <ul className="ml-6 border-l pl-1">
          {action.tasks.map((task) => (
            <li
              key={task.taskId}
              {...drag({ name: task.name || t("compose.subtask"), parentName: action.name, taskId: task.taskId, minutes: task.minutes, checked: task.checked })}
              title={t("compose.dragHint")}
              className="group flex cursor-grab items-center gap-2 rounded-sm px-2 py-1 hover:bg-muted/60 active:cursor-grabbing"
            >
              <GripVertical className="-ml-1 size-3 shrink-0 text-muted-foreground/50 group-hover:text-muted-foreground" aria-hidden />
              {task.checked && <Check className="size-3 shrink-0 text-primary" aria-label={t("compose.checked")} />}
              <span className={cn("min-w-0 flex-1 truncate text-xs", task.checked && "text-muted-foreground line-through")}>
                {task.name || t("compose.subtask")}
              </span>
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">{formatMinutes(task.minutes)}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
