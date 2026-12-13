import { useMemo, useState, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Circle, CircleCheck, Clock, Coins, ListTodo, Loader2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/hooks/useT";
import { useLocalization } from "@/hooks/useLocalization";
import { cn } from "@/lib/utils";
import { countActions, filterActions, isDone, isUrgent } from "../lib/compactActions";
import type { CompactAction, CompactActionFilter } from "../types";
import { Panel } from "./Panel";

interface ActionsPanelProps {
  className?: string;
  actions: CompactAction[];
  loading: boolean;
  filter: CompactActionFilter;
  onFilterChange: (filter: CompactActionFilter) => void;
  /** Termine une action (confirmation dans la ligne) ; absent : lecture seule. */
  onComplete?: (action: CompactAction) => Promise<void>;
  /** Ouvre une action de projet ; absent = lignes en lecture seule. */
  onOpenAction?: (action: CompactAction) => void;
  /** Vue « Avancement » d'une action de projet : temps de la ligne, et case (cf. `completeViaProgress`). */
  onOpenProgress?: (action: CompactAction) => void;
  /**
   * La case d'une action de projet à sous-tâches (ou dont on ne sait pas si elle en a) ouvre
   * « Avancement » (clôture par le statut « Terminé ») au lieu de la confirmation. Sans sous-tâches,
   * ou sans cette option, la case confirme la clôture ; sans temps déclaré, elle ouvre « Avancement ».
   */
  completeViaProgress?: boolean;
  /** À droite du pied (création d'action). */
  footerAction?: ReactNode;
}

const FILTERS: { value: CompactActionFilter; key: string }[] = [
  { value: "all", key: "actions.filterAll" },
  { value: "todo", key: "actions.filterTodo" },
  { value: "done", key: "actions.filterDone" },
];

export function ActionsPanel({
  className,
  actions,
  loading,
  filter,
  onFilterChange,
  onComplete,
  onOpenAction,
  onOpenProgress,
  completeViaProgress,
  footerAction,
}: ActionsPanelProps) {
  // Ligne dont la confirmation est ouverte ; actions en cours de clôture ;
  // actions terminées ici, affichées cochées jusqu'à la relecture du serveur.
  const [confirming, setConfirming] = useState<string | null>(null);
  const [completing, setCompleting] = useState<Set<string>>(new Set());
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const complete = async (action: CompactAction) => {
    if (!onComplete) return;
    setConfirming(null);
    setCompleting((s) => new Set(s).add(action.id));
    try {
      await onComplete(action);
      setCompleted((s) => new Set(s).add(action.id));
    } catch {
      // Le message vient de l'appelant (toast) ; la ligne reste à faire.
    } finally {
      setCompleting((s) => {
        const next = new Set(s);
        next.delete(action.id);
        return next;
      });
    }
  };
  const t = useT("modules/compact");
  const { currentLocale } = useLocalization();
  const counts = useMemo(() => countActions(actions), [actions]);
  // Compteur « urgentes » du pied, enfoncé : la liste ne garde que les urgentes, en plus du filtre.
  const [urgentOnly, setUrgentOnly] = useState(false);
  const shown = useMemo(() => filterActions(actions, filter, urgentOnly), [actions, filter, urgentOnly]);

  const formatDate = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString(currentLocale, { day: "2-digit", month: "short" }) : "—";

  return (
    <Panel
      className={className}
      title={t("actions.title")}
      icon={<ListTodo className="size-4" />}
      tools={
        <>
          <div role="group" aria-label={t("actions.title")} className="flex rounded-md border p-0.5">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => onFilterChange(f.value)}
                aria-pressed={filter === f.value}
                className={cn(
                  "rounded px-2 py-0.5 text-xs transition-colors",
                  filter === f.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t(f.key)}
              </button>
            ))}
          </div>
          <span className="text-xs text-muted-foreground">{t("actions.pending", undefined, { count: counts.todo })}</span>
        </>
      }
      footer={
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1">
            <CircleCheck className="size-3.5" />
            {t("actions.completed", undefined, { count: counts.done })}
          </span>
          <button
            type="button"
            onClick={() => setUrgentOnly((on) => !on)}
            aria-pressed={urgentOnly}
            // Rien à filtrer : inactif, sauf pour relâcher un filtre resté enfoncé.
            disabled={!urgentOnly && counts.urgent === 0}
            title={t(urgentOnly ? "actions.urgentClear" : "actions.urgentFilter")}
            className={cn(
              "-mx-1.5 flex items-center gap-1 rounded px-1.5 py-0.5 text-primary transition-colors focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-60",
              urgentOnly ? "bg-primary text-primary-foreground" : "hover:bg-primary/10",
            )}
          >
            <AlertCircle className="size-3.5" aria-hidden />
            {t("actions.urgent", undefined, { count: counts.urgent })}
          </button>
          {footerAction}
        </div>
      }
    >
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t(urgentOnly ? "actions.emptyUrgent" : "actions.empty")}</p>
      ) : (
        <ul className="space-y-1.5">
          {shown.map((action) => {
            const done = isDone(action);
            const fullyPaid = action.credits > 0 && (action.paymentStatus === "payed" || action.paid >= action.credits);
            // Seules les actions de projet s'ouvrent : le SDK ne charge pas celles d'une organisation.
            const openable = !!onOpenAction && action.parentType === "projects";
            const progressOpenable = !!onOpenProgress && action.parentType === "projects";
            // La case ouvre « Avancement » plutôt que la confirmation.
            const checkOpensProgress =
              progressOpenable && (action.timeSpentMinutes <= 0 || (!!completeViaProgress && action.subtaskCount !== 0));
            return (
              <li
                key={action.id}
                className={cn(
                  "flex gap-2.5 rounded-md border px-2.5 py-1.5",
                  openable && "relative hover:bg-muted/50 focus-within:ring-2 focus-within:ring-ring",
                )}
              >
                {done || completed.has(action.id) ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                ) : completing.has(action.id) ? (
                  <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-primary motion-reduce:animate-none" aria-label={t("actions.completing")} />
                ) : onComplete ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (checkOpensProgress) {
                        setConfirming(null);
                        onOpenProgress?.(action);
                        return;
                      }
                      setConfirming(confirming === action.id ? null : action.id);
                    }}
                    aria-haspopup={checkOpensProgress ? "dialog" : undefined}
                    aria-expanded={checkOpensProgress ? undefined : confirming === action.id}
                    aria-label={t("actions.completeOne", undefined, { name: action.name })}
                    title={t("actions.complete")}
                    className="group/check relative z-10 mt-0.5 shrink-0 cursor-pointer self-start rounded-full text-muted-foreground transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <Circle className="size-4 group-hover/check:hidden" aria-hidden />
                    <CheckCircle2 className="hidden size-4 group-hover/check:block" aria-hidden />
                  </button>
                ) : (
                  <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                )}
                <div className="min-w-0 flex-1">
                  <p className={cn("text-[13px] font-medium leading-snug", done && "text-muted-foreground line-through")}>
                    {isUrgent(action) && <AlertCircle className="mr-1 inline size-3.5 text-primary" aria-hidden />}
                    {action.name}
                  </p>
                  {action.parentName && <p className="truncate text-xs text-muted-foreground">{action.parentName}</p>}
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      {formatDate(action.startDate)} | {formatDate(action.endDate)}
                    </span>
                    {progressOpenable ? (
                      <button
                        type="button"
                        onClick={() => onOpenProgress?.(action)}
                        aria-label={t("actions.openProgress", undefined, { name: action.name })}
                        title={t("actions.openProgressTitle")}
                        className="relative z-10 flex cursor-pointer items-center gap-1 rounded-sm hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <Clock className="size-3" />
                        {t("actions.minutes", undefined, { count: action.timeSpentMinutes })}
                      </button>
                    ) : (
                      <span className="flex items-center gap-1">
                        <Clock className="size-3" />
                        {t("actions.minutes", undefined, { count: action.timeSpentMinutes })}
                      </span>
                    )}
                    {action.credits > 0 && (
                      <span
                        className={cn("flex items-center gap-1 tabular-nums", fullyPaid && "text-primary")}
                        title={t("actions.paid", undefined, { paid: action.paid, credits: action.credits })}
                      >
                        <Coins className="size-3" />
                        {action.paid}/{action.credits}
                      </span>
                    )}
                  </div>
                  {confirming === action.id && (
                    <div
                      role="group"
                      aria-label={t("actions.complete")}
                      onKeyDown={(e) => e.key === "Escape" && setConfirming(null)}
                      className="relative z-10 mt-2 flex flex-wrap items-center gap-2 rounded-md bg-primary/5 px-2 py-1.5 text-xs"
                    >
                      <span className="min-w-0 flex-1">
                        {action.credits > 0
                          ? t("actions.confirmWithCredits", undefined, { credits: action.credits })
                          : t("actions.confirm")}
                      </span>
                      <button
                        type="button"
                        autoFocus
                        onClick={() => void complete(action)}
                        className="rounded-md bg-primary px-2.5 py-1 font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        {t("actions.complete")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirming(null)}
                        className="rounded-md px-2 py-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        {t("actions.cancel")}
                      </button>
                    </div>
                  )}
                </div>
                {openable && (
                  <button
                    type="button"
                    onClick={() => onOpenAction?.(action)}
                    className="absolute inset-0 cursor-pointer rounded-md focus-visible:outline-none"
                    aria-label={t("actions.open", undefined, { name: action.name })}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
