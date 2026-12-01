/**
 * Écran « Track » : le temps du jour, les actions ouvertes du projet courant
 * (sous-actions dépliables, durée modifiable, clôture par compact/done) et
 * les actions terminées aujourd'hui.
 */
import { Suspense, useMemo, useState, type ReactNode } from "react";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, CalendarClock, Check, ChevronRight, CircleAlert, Clock, Plus, Trash2 } from "lucide-react";
import { useCocolight } from "@/hooks/useCocolight";
import { useHydrated } from "@/hooks/useHydrated";
import { useLocalization } from "@/hooks/useLocalization";
import { useT } from "@/hooks/useT";
import { lazy } from "vite-preload";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useActionTasks, useCreateAction, useDeleteAction, useEditAction } from "@/modules/cagnotte/actions/mutations";
import { useProjectEntity } from "@/modules/cagnotte/hooks/useProjectEntity";
import { getServerData } from "@/modules/cagnotte/utils/dataTransform";
import { slotKey } from "@/modules/compact/lib/dayGrid";
import type { CompactSlot } from "@/modules/compact/types";
import { useMyTimeContext } from "../contexts/MyTimeContext";
import { MYTIME_QUERY_KEYS } from "../constants/queryKeys";
import { useCompleteMyAction, useMyActions, useMyPeriod, useMySlots, useRetouchActions } from "../hooks/useMyTime";
import { sortByAdded, type AddedOrder } from "../lib/addedOrder";
import { str } from "../lib/coerce";
import { completionBlocker } from "../lib/completion";
import { formatDuration, greetingKey } from "../lib/format";
import { withActionMinutes, withoutAction, withoutTask, withTask } from "../lib/optimistic";
import { periodBounds } from "../lib/period";
import { latestPlacements, placementLabel } from "../lib/slots";
import { inScope, inSelection } from "../lib/selection";
import type { MyTimeAction, MyTimeSlotTarget, MyTimeTask } from "../types";
import { ActionCardSkeleton, DurationEdit, SectionTitle, Shimmer } from "./parts";

// Chargée à la première suppression demandée : rien à télécharger tant qu'on ne supprime pas.
const ConfirmDialog = lazy(() => import("./ConfirmDialog"));

export default function TrackScreen() {
  const t = useT("modules/mytime");
  const { org, project, milestone, scope } = useMyTimeContext();
  const today = useMyPeriod(1);
  const actions = useMyActions("all");
  // L'heure locale n'est connue que côté navigateur.
  const greeting = useHydrated() ? greetingKey(new Date().getHours()) : null;

  // Par date d'ajout, les plus récentes d'abord ; le bouton de la section inverse.
  const [order, setOrder] = useState<AddedOrder>("newest");
  const todo = useMemo(() => {
    const selection = { orgId: org?.id ?? null, projectId: project?.id ?? null, milestoneId: milestone?.id ?? null };
    return sortByAdded(
      (actions.data ?? []).filter((a) => inSelection(a, selection)),
      order,
    );
  }, [actions.data, org, project, milestone, order]);
  const done = useMemo(
    () => (today.data?.actions ?? []).filter((a) => a.doneAt !== null && inScope(scope, a.projectId)).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0)),
    [today.data, scope],
  );
  // Créneaux des deux derniers mois : l'horaire affiché sur chaque tâche (sa pose la plus récente).
  // Bornes au jour près : la clé ne change qu'à minuit.
  const recent = periodBounds(62);
  const slots = useMySlots(recent.from, recent.to);
  const placements = useMemo(() => latestPlacements(slots.data ?? []), [slots.data]);
  const todayMinutes = useMemo(
    () => (today.data?.actions ?? []).filter((a) => inScope(scope, a.projectId)).reduce((sum, a) => sum + a.minutes, 0),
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
        <div className="flex items-center justify-between gap-2 px-1">
          <SectionTitle>{t("track.todo")}</SectionTitle>
          {todo.length > 1 && (
            <button
              type="button"
              onClick={() => setOrder(order === "newest" ? "oldest" : "newest")}
              aria-label={t(`track.sort.${order}Label`)}
              title={t(`track.sort.${order}Label`)}
              className="mt-elevated flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-muted-foreground outline-none transition-transform hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-95"
            >
              {order === "newest" ? <ArrowDownWideNarrow className="size-3.5" /> : <ArrowUpNarrowWide className="size-3.5" />}
              {t(`track.sort.${order}`)}
            </button>
          )}
        </div>
        <NewActionForm />
        {actions.error ? (
          <p className="mt-glass rounded-2xl p-4 text-sm text-destructive">{t("error.title")}</p>
        ) : actions.isLoading ? (
          <ActionCardSkeleton label={t("loading.actions")} />
        ) : todo.length === 0 ? (
          <div className="mt-glass rounded-2xl p-6 text-center text-sm text-muted-foreground">{t(project ? "track.empty" : org ? "track.emptyNoProject" : "track.emptyAll")}</div>
        ) : (
          // Hors projet, les cartes mêlent plusieurs parents : chacune dit le sien.
          todo.map((a) => <ActionCard key={a.actionId} action={a} placements={placements} showParent={!project} />)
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
  const create = useCreateAction({ api, projectId: project?.id ?? "", project: entity.data ?? null, extraInvalidate: [MYTIME_QUERY_KEYS.ALL_PREFIX()] });
  const [name, setName] = useState("");
  const username = str(getServerData(me).username);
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
      <Input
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
        aria-label={t("track.newAction")}
        className="h-10 min-w-0 flex-1 rounded-xl border-0 bg-transparent px-3 text-sm shadow-none dark:bg-transparent"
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
  // Seulement ce qu'une retouche change : relire tout MyTime faisait recharger tout l'écran.
  const extraInvalidate = [MYTIME_QUERY_KEYS.ACTIONS_PREFIX(), MYTIME_QUERY_KEYS.PERIOD_PREFIX(), MYTIME_QUERY_KEYS.SLOTS_PREFIX()];
  const ctx = { api, projectId: action.parentId, project: entity.data ?? null, extraInvalidate, statusSource: "compact" as const };
  return { ready: isProject && !!entity.data, edit: useEditAction(ctx), remove: useDeleteAction(ctx), tasks: useActionTasks(ctx) };
}

function ActionCard({ action, placements, showParent }: { action: MyTimeAction; placements: ReadonlyMap<string, CompactSlot>; showParent: boolean }) {
  const t = useT("modules/mytime");
  const { me } = useCocolight();
  const { org, orgs } = useMyTimeContext();
  // Repliée par défaut : la liste se lit d'un coup d'œil, les sous-tâches s'ouvrent à la demande.
  const [open, setOpen] = useState(false);
  const [subtask, setSubtask] = useState("");
  // Suppression en attente de confirmation (l'action ou l'une de ses sous-actions).
  const [confirm, setConfirm] = useState<{ title: string; run: () => void } | null>(null);
  const writes = useActionWrites(action);
  const retouch = useRetouchActions();
  const complete = useCompleteMyAction(org?.id ?? null, orgs.map((o) => o.id));
  const userId = me?.id ?? "";
  // Avec des sous-actions, le temps de l'action est la somme des cochées : il se règle sur elles.
  const ownsDuration = action.tasks.length === 0;

  // Le message reste tant que le blocage dure, et s'efface seul dès qu'il est levé
  // (sous-tâches cochées, temps saisi) : il se recalcule sur l'action à chaque rendu.
  const [triedToFinish, setTriedToFinish] = useState(false);
  const blocker = triedToFinish ? completionBlocker(action) : null;
  const uncheckedCount = action.tasks.filter((task) => !task.checked).length;

  const finish = () => {
    const reason = completionBlocker(action);
    setTriedToFinish(true);
    if (!reason) {
      complete.mutate({ action });
      return;
    }
    // Les sous-tâches en cause sont dans la carte repliée : on la déplie.
    if (reason !== "noTime") setOpen(true);
  };

  return (
    <div className={cn("mt-glass overflow-hidden rounded-2xl", blocker && "ring-1 ring-destructive/70")}>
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
              <DurationEdit
                minutes={action.minutes}
                onCommit={(minutes) => {
                  const undo = retouch((list) => withActionMinutes(list, action.actionId, minutes));
                  writes.edit.mutate({ actionId: action.actionId, name: action.name, updates: { timeSpent: minutes } }, { onError: undo });
                }}
              />
            ) : (
              <span title={ownsDuration ? undefined : t("track.durationFromTasks")}>
                <DurationEdit minutes={action.minutes} />
              </span>
            )}
            {showParent && action.parentName && ` · ${action.parentName}`}
            {action.milestoneName && ` · ${action.milestoneName}`}
          </div>
        </div>
        {/* Avec des sous-actions, l'horaire se pose sur chacune d'elles, pas sur l'action. */}
        {ownsDuration && (
          <SlotButton
            target={{ actionId: action.actionId, taskId: null, name: action.name, context: action.parentName, parentId: action.parentId, parentType: action.parentType, minutes: action.minutes }}
            placement={placements.get(slotKey({ actionId: action.actionId, taskId: "" })) ?? null}
          />
        )}
        {writes.ready && (
          <button
            type="button"
            onClick={() =>
              setConfirm({
                title: t("track.deleteConfirm", undefined, { name: action.name }),
                run: () => {
                  const undo = retouch((list) => withoutAction(list, action.actionId));
                  writes.remove.mutate({ actionId: action.actionId, name: action.name }, { onError: undo });
                },
              })
            }
            aria-label={t("track.delete")}
            title={t("track.delete")}
            className="grid size-10 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-destructive/20 hover:text-destructive"
          >
            <Trash2 className="size-4" />
          </button>
        )}
      </div>
      {blocker && (
        <p role="alert" className="flex items-start gap-2 border-t border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <CircleAlert aria-hidden className="mt-px size-3.5 shrink-0" />
          <span>{t(`track.blocked.${blocker}`, undefined, { count: uncheckedCount })}</span>
        </p>
      )}
      {open && (
        <div className="space-y-2 border-t bg-[color-mix(in_oklab,var(--mt-surface)_40%,transparent)] px-3 py-2">
          {action.tasks.map((task) => (
            <SubtaskRow
              key={task.taskId}
              task={task}
              editable={writes.ready}
              flagged={blocker === "uncheckedTasks" && !task.checked}
              slot={
                <SlotButton
                  small
                  target={{ actionId: action.actionId, taskId: task.taskId, name: task.name, context: action.name, parentId: action.parentId, parentType: action.parentType, minutes: task.minutes }}
                  placement={placements.get(slotKey({ actionId: action.actionId, taskId: task.taskId })) ?? null}
                />
              }
              onToggle={() => {
                const undo = retouch((list) => withTask(list, action.actionId, task.taskId, { checked: !task.checked }));
                writes.tasks.mutate({ actionId: action.actionId, userId, operation: { kind: "toggle", taskId: task.taskId, checked: !task.checked } }, { onError: undo });
              }}
              onMinutes={(minutes) => {
                const undo = retouch((list) => withTask(list, action.actionId, task.taskId, { minutes }));
                writes.tasks.mutate({ actionId: action.actionId, userId, operation: { kind: "edit", taskId: task.taskId, minutes } }, { onError: undo });
              }}
              onRemove={() =>
                setConfirm({
                  title: t("track.deleteTaskConfirm", undefined, { name: task.name }),
                  run: () => {
                    const undo = retouch((list) => withoutTask(list, action.actionId, task.taskId));
                    writes.tasks.mutate({ actionId: action.actionId, userId, operation: { kind: "remove", taskId: task.taskId } }, { onError: undo });
                  },
                })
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
              <Input
                value={subtask}
                onChange={(e) => setSubtask(e.target.value)}
                placeholder={t("track.addSubtask")}
                aria-label={t("track.addSubtask")}
                className="h-8 min-w-0 flex-1 rounded-lg border-0 bg-transparent px-2 text-xs shadow-none md:text-xs dark:bg-transparent"
              />
            </form>
          )}
        </div>
      )}
      {confirm && (
        <Suspense fallback={null}>
          <ConfirmDialog
            title={confirm.title}
            onConfirm={() => {
              confirm.run();
              setConfirm(null);
            }}
            onClose={() => setConfirm(null)}
          />
        </Suspense>
      )}
    </div>
  );
}

function SubtaskRow({
  task,
  editable,
  flagged,
  slot,
  onToggle,
  onMinutes,
  onRemove,
}: {
  task: MyTimeTask;
  editable: boolean;
  /** Non cochée alors qu'on a voulu terminer l'action : signalée en rouge. */
  flagged: boolean;
  /** Bouton d'horaire de la sous-tâche. */
  slot: ReactNode;
  onToggle: () => void;
  onMinutes: (minutes: number) => void;
  onRemove: () => void;
}) {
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
          flagged && "border-destructive ring-2 ring-destructive/40",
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
      {slot}
      {editable && (
        <button type="button" onClick={onRemove} aria-label={t("track.delete")} className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:text-destructive">
          <Trash2 className="size-3.5" />
        </button>
      )}
    </div>
  );
}

/**
 * Horloge d'une tâche (action sans sous-tâche, ou sous-tâche) : ouvre le panneau d'horaire.
 * Une fois placée, son horaire s'affiche en pastille, qui rouvre le panneau sur sa journée.
 */
function SlotButton({ target, placement, small = false }: { target: MyTimeSlotTarget; placement: CompactSlot | null; small?: boolean }) {
  const t = useT("modules/mytime");
  const { currentLocale: locale } = useLocalization();
  const { openSlot } = useMyTimeContext();
  const open = () => openSlot({ target, placement });

  if (placement) {
    const when = placementLabel(placement, locale);
    return (
      <button
        type="button"
        onClick={open}
        aria-label={t("slot.changeFor", undefined, { name: target.name, when })}
        title={t("slot.set")}
        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-primary/15 px-2.5 font-mono text-[11px] font-semibold text-primary outline-none transition-colors hover:bg-primary/25 focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Clock className="size-3" strokeWidth={2.5} />
        {when}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={open}
      aria-label={t("slot.setFor", undefined, { name: target.name })}
      title={t("slot.set")}
      className={cn(
        "mt-elevated grid shrink-0 place-items-center text-muted-foreground outline-none transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring",
        small ? "size-8 rounded-lg" : "size-10 rounded-xl",
      )}
    >
      <CalendarClock className={small ? "size-3.5" : "size-4"} />
    </button>
  );
}
