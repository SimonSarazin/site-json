/**
 * Écran « Track » : le temps du jour, les actions ouvertes du projet courant
 * (sous-actions dépliables, durée modifiable, clôture par compact/done) et
 * les actions terminées aujourd'hui.
 */
import { useMemo, useState } from "react";
import { Check, ChevronRight, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useCocolight } from "@/hooks/useCocolight";
import { useHydrated } from "@/hooks/useHydrated";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import { useActionTasks, useCreateAction, useDeleteAction, useEditAction } from "@/modules/cagnotte/actions/mutations";
import { useProjectEntity } from "@/modules/cagnotte/hooks/useProjectEntity";
import { getServerData } from "@/modules/cagnotte/utils/dataTransform";
import { CompactWriteError } from "@/modules/compact/hooks/useCompactDashboard";
import { useMyTimeContext } from "../contexts/MyTimeContext";
import { MYTIME_KEY, useCompleteMyAction, useMyActions, useMyPeriod } from "../hooks/useMyTime";
import { formatDuration, greetingKey } from "../lib/format";
import type { MyTimeAction, MyTimeTask } from "../types";
import { ActionCardSkeleton, DurationEdit, SectionTitle, Shimmer } from "./parts";

const ERROR_CODES = ["noTime", "alreadyDone", "forbidden", "outOfScope", "notFound"] as const;

export function TrackScreen() {
  const t = useT("modules/mytime");
  const { project, projectsLoading, milestone, scope } = useMyTimeContext();
  const today = useMyPeriod(1);
  const actions = useMyActions("all");
  // L'heure locale n'est connue que côté navigateur.
  const greeting = useHydrated() ? greetingKey(new Date().getHours()) : null;

  const todo = useMemo(
    () => (actions.data ?? []).filter((a) => project && a.parentId === project.id && (!milestone || a.milestoneId === milestone.id)),
    [actions.data, project, milestone],
  );
  const done = useMemo(
    () => (today.data?.actions ?? []).filter((a) => a.doneAt !== null && (!scope || scope.has(a.projectId))).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0)),
    [today.data, scope],
  );
  const todayMinutes = useMemo(
    () => (today.data?.actions ?? []).filter((a) => !scope || scope.has(a.projectId)).reduce((sum, a) => sum + a.minutes, 0),
    [today.data, scope],
  );

  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between pt-2">
        <div>
          <p className="min-h-5 text-sm text-muted-foreground">{greeting ? t(`greeting.${greeting}`) : ""}</p>
          <h1 className="text-3xl font-bold leading-tight">
            <span className="mt-text-gradient">My</span> Time
          </h1>
        </div>
        <div className="text-right">
          <p className="text-[11px] uppercase tracking-widest text-muted-foreground">{t("track.today")}</p>
          {today.isLoading ? <Shimmer className="mt-1 ml-auto h-8 w-20 rounded-lg" /> : <p className="font-mono text-2xl font-semibold tabular-nums">{formatDuration(todayMinutes)}</p>}
        </div>
      </header>

      <section className="space-y-3">
        <SectionTitle className="px-1">{t("track.todo")}</SectionTitle>
        <NewActionForm />
        {actions.error ? (
          <p className="mt-glass rounded-2xl p-4 text-sm text-destructive">{actions.error.message}</p>
        ) : actions.isLoading || (projectsLoading && !project) ? (
          // Les actions, mais aussi les projets du contexte : sans projet actif, la liste
          // serait vide et annoncerait à tort « aucune action ».
          <ActionCardSkeleton label={t("loading.actions")} />
        ) : todo.length === 0 ? (
          <div className="mt-glass rounded-2xl p-6 text-center text-sm text-muted-foreground">{t("track.empty")}</div>
        ) : (
          todo.map((a) => <ActionCard key={a.actionId} action={a} />)
        )}
      </section>

      {today.isLoading && (
        <section>
          <Shimmer className="mb-2 ml-1 h-3 w-40 rounded" />
          <ActionCardSkeleton count={2} label={t("loading.data")} />
        </section>
      )}

      {done.length > 0 && (
        <section>
          <SectionTitle className="mb-2 px-1">{t("track.doneToday", undefined, { count: done.length })}</SectionTitle>
          <ul className="space-y-2">
            {done.map((a) => (
              <li key={a.actionId} className="mt-glass flex items-center gap-3 rounded-2xl p-3 opacity-80">
                <span className="mt-gradient mt-glow grid size-8 shrink-0 place-items-center rounded-lg">
                  <Check className="size-4" strokeWidth={3} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-muted-foreground line-through">{a.name}</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    <span className="font-mono tabular-nums">{formatDuration(a.minutes)}</span>
                    {a.projectName && ` · ${a.projectName}`}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** « Nouvelle action… » : créée dans le projet courant (et son jalon choisi), l'utilisateur en contributeur. */
function NewActionForm() {
  const t = useT("modules/mytime");
  const { api, me } = useCocolight();
  const { project, projectsLoading, milestone } = useMyTimeContext();
  const isProject = project?.type === "projects";
  const entity = useProjectEntity(isProject ? project.id : null);
  const create = useCreateAction({ api, projectId: project?.id ?? "", project: entity.data ?? null, extraInvalidate: [[MYTIME_KEY]] });
  const [name, setName] = useState("");
  const username = String(getServerData(me).username ?? "");
  const disabled = !isProject || !entity.data || create.isPending;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const value = name.trim();
        if (!value || disabled) return;
        create.mutate(
          { name: value, credits: 0, status: "todo", ...(milestone ? { milestoneId: milestone.id } : {}), ...(username ? { contributorUsernames: [username] } : {}) },
          { onSuccess: () => setName("") },
        );
      }}
      className="mt-glass flex items-center gap-2 rounded-2xl p-2"
    >
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={
          isProject
            ? t("track.newActionIn", undefined, { project: milestone ? `${project.name} · ${milestone.name}` : project.name })
            : projectsLoading
              ? t("loading.projects")
              : t("track.newActionNoProject")
        }
        disabled={!isProject}
        className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
      />
      <button type="submit" disabled={disabled || !name.trim()} aria-label={t("track.add")} className="mt-gradient mt-glow grid size-9 shrink-0 place-items-center rounded-xl transition-transform active:scale-95 disabled:opacity-50">
        <Plus className="size-4" strokeWidth={3} />
      </button>
    </form>
  );
}

function useActionWrites(action: MyTimeAction) {
  const { api } = useCocolight();
  const isProject = action.parentType === "projects";
  const entity = useProjectEntity(isProject ? action.parentId : null);
  const ctx = { api, projectId: action.parentId, project: entity.data ?? null, extraInvalidate: [[MYTIME_KEY]], statusSource: "compact" as const };
  return { ready: isProject && !!entity.data, edit: useEditAction(ctx), remove: useDeleteAction(ctx), tasks: useActionTasks(ctx) };
}

function ActionCard({ action }: { action: MyTimeAction }) {
  const t = useT("modules/mytime");
  const { me } = useCocolight();
  const { org, orgs } = useMyTimeContext();
  const [open, setOpen] = useState(true);
  const [subtask, setSubtask] = useState("");
  const writes = useActionWrites(action);
  const complete = useCompleteMyAction(org?.id ?? null, orgs.map((o) => o.id));
  const userId = me?.id ?? "";
  // Avec des sous-actions, le temps de l'action est la somme des cochées : il se règle sur elles.
  const ownsDuration = action.tasks.length === 0;

  const finish = () =>
    complete.mutate(
      { action },
      {
        onSuccess: () => toast.success(t("track.completed")),
        onError: (error) => {
          const code = error instanceof CompactWriteError ? error.code : null;
          toast.error(code && (ERROR_CODES as readonly string[]).includes(code) ? t(`errors.${code}`) : error.message || t("errors.generic"));
        },
      },
    );

  return (
    <div className="mt-glass overflow-hidden rounded-2xl">
      <div className="flex items-center gap-2 p-3">
        <button
          type="button"
          onClick={finish}
          disabled={complete.isPending}
          aria-label={t("track.complete")}
          title={t("track.complete")}
          className="grid size-8 shrink-0 place-items-center rounded-lg border text-muted-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-50"
        >
          <Check className="size-4" strokeWidth={3} />
        </button>
        <button type="button" onClick={() => setOpen((v) => !v)} aria-label={t("track.subtasks")} aria-expanded={open} className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-[var(--mt-surface-elevated)]">
          <ChevronRight className={cn("size-4 transition-transform", open && "rotate-90")} />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{action.name}</p>
          <div className="truncate text-xs text-muted-foreground">
            {ownsDuration && writes.ready ? (
              <DurationEdit minutes={action.minutes} onCommit={(minutes) => writes.edit.mutate({ actionId: action.actionId, name: action.name, updates: { timeSpent: minutes } })} />
            ) : (
              <span title={ownsDuration ? undefined : t("track.durationFromTasks")}>
                <DurationEdit minutes={action.minutes} />
              </span>
            )}
            {action.milestoneName && ` · ${action.milestoneName}`}
          </div>
        </div>
        {writes.ready && (
          <button
            type="button"
            onClick={() => window.confirm(t("track.deleteConfirm", undefined, { name: action.name })) && writes.remove.mutate({ actionId: action.actionId, name: action.name })}
            aria-label={t("track.delete")}
            title={t("track.delete")}
            className="grid size-10 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-destructive/20 hover:text-destructive"
          >
            <Trash2 className="size-4" />
          </button>
        )}
      </div>
      {open && (
        <div className="space-y-2 border-t bg-[color-mix(in_oklab,var(--mt-surface)_40%,transparent)] px-3 py-2">
          {action.tasks.map((task) => (
            <SubtaskRow
              key={task.taskId}
              task={task}
              editable={writes.ready}
              onToggle={() => writes.tasks.mutate({ actionId: action.actionId, userId, operation: { kind: "toggle", taskId: task.taskId, checked: !task.checked } })}
              onMinutes={(minutes) => writes.tasks.mutate({ actionId: action.actionId, userId, operation: { kind: "edit", taskId: task.taskId, minutes } })}
              onRemove={() =>
                window.confirm(t("track.deleteTaskConfirm", undefined, { name: task.name })) &&
                writes.tasks.mutate({ actionId: action.actionId, userId, operation: { kind: "remove", taskId: task.taskId } })
              }
            />
          ))}
          {writes.ready && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const label = subtask.trim();
                if (!label) return;
                writes.tasks.mutate({ actionId: action.actionId, userId, operation: { kind: "add", label } }, { onSuccess: () => setSubtask("") });
              }}
              className="flex items-center gap-2 pl-6"
            >
              <input
                value={subtask}
                onChange={(e) => setSubtask(e.target.value)}
                placeholder={t("track.addSubtask")}
                aria-label={t("track.addSubtask")}
                className="min-w-0 flex-1 bg-transparent py-1 text-xs outline-none placeholder:text-muted-foreground"
              />
            </form>
          )}
        </div>
      )}
    </div>
  );
}

function SubtaskRow({ task, editable, onToggle, onMinutes, onRemove }: { task: MyTimeTask; editable: boolean; onToggle: () => void; onMinutes: (minutes: number) => void; onRemove: () => void }) {
  const t = useT("modules/mytime");
  return (
    <div className="flex items-center gap-2 pl-6">
      <button
        type="button"
        onClick={onToggle}
        disabled={!editable}
        aria-label={task.checked ? t("track.uncompleteTask") : t("track.completeTask")}
        aria-pressed={task.checked}
        className={cn(
          "grid size-6 shrink-0 place-items-center rounded-md border transition-colors disabled:opacity-60",
          task.checked ? "mt-gradient mt-glow border-primary" : "text-muted-foreground hover:border-primary hover:text-primary",
        )}
      >
        {task.checked && <Check className="size-3" strokeWidth={3} />}
      </button>
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-sm", task.checked && "text-muted-foreground line-through")}>{task.name}</p>
        <div className="text-[11px] text-muted-foreground">
          <DurationEdit minutes={task.minutes} onCommit={editable ? onMinutes : undefined} />
        </div>
      </div>
      {editable && (
        <button type="button" onClick={onRemove} aria-label={t("track.delete")} className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:text-destructive">
          <Trash2 className="size-3.5" />
        </button>
      )}
    </div>
  );
}
