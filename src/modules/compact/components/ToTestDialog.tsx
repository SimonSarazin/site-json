import { useState } from "react";
import { toast } from "sonner";
import { Check, Clock, FlaskConical, Hourglass, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import { useCurrentCompactModal, useOpenProgress } from "../contexts/CompactModalContext";
import { CompactWriteError, useCompleteAction } from "../hooks/useCompactDashboard";
import { errorMessage } from "../lib/apiResponse";
import { formatMinutes } from "../lib/compactHeader";
import { toTestProjects, waitedDays } from "../lib/compactToTest";
import { DOCKED_LIST } from "../lib/dockedDialogs";
import type { CompactHeaderData, CompactToTest } from "../types";

interface ToTestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  toTest: NonNullable<CompactHeaderData["toTest"]>;
}

/**
 * Fenêtre « À tester », ouverte par la pastille du même nom (comme le
 * legacy) : la file des tâches rendues qui attendent d'être testées, de la
 * plus ancienne à la plus récente, filtrable par projet. « Terminer » valide
 * une tâche d'un clic (statut, crédits, jalon : /costum/compact/done). Une
 * tâche cliquée s'ouvre dans sa vue « Avancement », à droite de la file.
 */
export function ToTestDialog({ open, onOpenChange, toTest }: ToTestDialogProps) {
  const t = useT("modules/compact");
  const current = useCurrentCompactModal();
  const editingId = current?.kind === "editAction" && current.dock === "list" ? current.actionId : null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "flex max-h-[85dvh] w-[min(42rem,calc(100vw-2rem))] max-w-none flex-col gap-4 sm:max-w-none xl:transition-[left,width] xl:duration-200 motion-reduce:transition-none",
          editingId && DOCKED_LIST,
        )}
        // Radix désactive les clics sur une fenêtre recouverte par une autre : ici, elle reste à côté.
        style={editingId ? { pointerEvents: "auto" } : undefined}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FlaskConical className="size-5 text-primary" />
            {t("totest.title")}
            <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs tabular-nums text-muted-foreground">{toTest.count}</span>
          </DialogTitle>
          <DialogDescription>{t("totest.description", undefined, { days: toTest.days })}</DialogDescription>
        </DialogHeader>

        <ToTestQueue toTest={toTest} editingId={editingId} />
      </DialogContent>
    </Dialog>
  );
}

/** File filtrable, rendue DANS la fenêtre : le filtre repart de zéro à chaque ouverture. */
function ToTestQueue({ toTest, editingId }: { toTest: ToTestDialogProps["toTest"]; editingId: string | null }) {
  const t = useT("modules/compact");
  const [projectId, setProjectId] = useState<string | null>(null);
  const projects = toTestProjects(toTest.items);
  // Puce « Tous » en tête : `projectId` nul, aucun filtre.
  const allProjects: { projectId: string | null; projectName: string; count: number } = {
    projectId: null,
    projectName: t("totest.allProjects"),
    count: toTest.items.length,
  };
  // Le projet filtré a pu se vider entre deux rafraîchissements : on retombe sur tout.
  const filter = projectId && projects.some((p) => p.projectId === projectId) ? projectId : null;
  const shown = filter ? toTest.items.filter((a) => a.projectId === filter) : toTest.items;
  const completeAction = useCompleteAction();
  // Tâches en cours de validation, et validées ici (affichées comme telles
  // jusqu'à ce que la file relue les retire).
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [validated, setValidated] = useState<Set<string>>(new Set());
  // Ouvre la vue « Avancement » d'une tâche, à droite de la file.
  const openProgressTarget = useOpenProgress("list");
  // Seule une action de projet s'ouvre.
  const canOpen = (a: CompactToTest) => !!openProgressTarget && a.parentType === "projects";
  const openProgress = (a: CompactToTest) =>
    openProgressTarget?.({ projectId: a.projectId, parentType: a.parentType, actionId: a.actionId });

  /**
   * « Terminer » sans ouvrir la tâche, comme le legacy : le test se fait
   * ailleurs, on ne revient ici que pour acter, et la file se dépile à la
   * chaîne — d'où un clic, sans confirmation. Le bouton se verrouille le temps
   * de l'appel (un double clic terminerait et créditerait deux fois — le
   * serveur le refuse de toute façon).
   */
  const validate = async (actionId: string, name: string) => {
    setBusy((s) => new Set(s).add(actionId));
    try {
      const { myShare } = await completeAction.mutateAsync({ actionId });
      setValidated((s) => new Set(s).add(actionId));
      toast.success(t("totest.validated", undefined, { name }), {
        description: myShare > 0 ? t("actions.creditsReceived", undefined, { credits: myShare }) : undefined,
      });
    } catch (error) {
      const code = error instanceof CompactWriteError ? error.code : null;
      toast.error(t("totest.validateFailed"), {
        description: code && ["noTime", "alreadyDone", "forbidden"].includes(code) ? t(`actions.error_${code}`) : errorMessage(error),
      });
    } finally {
      setBusy((s) => {
        const next = new Set(s);
        next.delete(actionId);
        return next;
      });
    }
  };
  const now = new Date();

  const waited = (since: number) => {
    const days = waitedDays(since, now);
    if (days === null) return null;
    if (days === 0) return t("totest.today");
    if (days === 1) return t("totest.yesterday");
    return t("totest.since", undefined, { days });
  };

  return (
    <>
      {/* Une seule puce ne filtre rien : on n'en montre que s'il y a un choix. */}
      {projects.length > 1 && (
        <div role="group" aria-label={t("totest.filter")} className="flex flex-wrap gap-1.5">
          {[allProjects, ...projects].map((p) => {
            const selected = filter === p.projectId;
            return (
              <button
                key={p.projectId ?? "*"}
                type="button"
                aria-pressed={selected}
                onClick={() => setProjectId(p.projectId)}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors",
                  selected ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {p.projectName || t("pledges.project")}
                <span className="font-mono tabular-nums opacity-70">{p.count}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto rounded-md border">
        {shown.length === 0 ? (
          <div className="py-10 text-center">
            <FlaskConical className="mx-auto mb-2 size-8 text-muted-foreground/50" />
            <p className="text-sm font-medium">{t("totest.emptyTitle")}</p>
            <p className="text-xs text-muted-foreground">{t("totest.emptyText", undefined, { days: toTest.days })}</p>
          </div>
        ) : (
          <ul className="divide-y">
            {shown.map((a) => {
              const since = waited(a.waitingSince);
              return (
                <li
                  key={a.actionId}
                  className={cn(
                    "relative flex items-start gap-3 px-3 py-2.5 transition-colors",
                    canOpen(a) && "hover:bg-muted/40",
                    a.actionId === editingId && "bg-primary/5",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    {canOpen(a) ? (
                      // Toute la ligne est cliquable (`after:` couvre le <li>) ; les boutons passent au-dessus.
                      <button
                        type="button"
                        aria-haspopup="dialog"
                        aria-current={a.actionId === editingId ? "true" : undefined}
                        onClick={() => openProgress(a)}
                        aria-label={t("totest.open", undefined, { name: a.name || t("totest.task") })}
                        className={cn(
                          "block w-full cursor-pointer truncate text-left text-sm font-medium after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-ring",
                          a.actionId === editingId && "text-primary",
                        )}
                      >
                        {a.name || t("totest.task")}
                      </button>
                    ) : (
                      <p className="truncate text-sm font-medium">{a.name || t("totest.task")}</p>
                    )}
                    <p className="truncate text-xs text-muted-foreground">
                      {[
                        a.projectName || t("pledges.project"),
                        a.milestoneName,
                        a.declaredBy && t("totest.by", undefined, { name: a.declaredBy }),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <span className="flex shrink-0 flex-col items-end gap-1 text-xs">
                    {since && (
                      <span className="flex items-center gap-1 text-primary">
                        <Hourglass className="size-3" />
                        {since}
                      </span>
                    )}
                    {a.minutes > 0 && (
                      <span className="flex items-center gap-1 font-mono tabular-nums text-muted-foreground">
                        <Clock className="size-3" />
                        {formatMinutes(a.minutes)}
                      </span>
                    )}
                  </span>
                  {validated.has(a.actionId) ? (
                    <span className="flex shrink-0 items-center gap-1 self-center rounded-md px-2.5 py-1 text-xs font-medium text-primary">
                      <Check className="size-3.5" />
                      {t("totest.done")}
                    </span>
                  ) : a.minutes <= 0 && canOpen(a) ? (
                    // Sans temps déclaré, la clôture est refusée (noTime) : on le déclare.
                    <button
                      type="button"
                      onClick={() => openProgress(a)}
                      aria-label={t("totest.declareTimeOne", undefined, { name: a.name || t("totest.task") })}
                      title={t("actions.error_noTime")}
                      className="relative z-10 flex shrink-0 cursor-pointer items-center gap-1 self-center rounded-md border border-primary/40 px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <Clock className="size-3.5" aria-hidden />
                      {t("totest.declareTime")}
                    </button>
                  ) : a.minutes <= 0 ? (
                    // Sans temps déclaré, le serveur refuse la clôture (noTime) :
                    // pas de bouton, mais on dit pourquoi.
                    <span className="relative z-10 flex shrink-0 items-center gap-1 self-center px-2.5 py-1 text-xs text-muted-foreground" title={t("actions.error_noTime")}>
                      <Clock className="size-3.5" aria-hidden />
                      {t("totest.noTime")}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void validate(a.actionId, a.name)}
                      disabled={busy.has(a.actionId)}
                      aria-label={t("totest.validateOne", undefined, { name: a.name })}
                      title={t("totest.validateTitle")}
                      className="relative z-10 flex shrink-0 cursor-pointer items-center gap-1 self-center rounded-md border border-primary/40 px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-wait disabled:opacity-60 disabled:hover:bg-transparent disabled:hover:text-primary"
                    >
                      {busy.has(a.actionId) ? <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden /> : <Check className="size-3.5" aria-hidden />}
                      {t("totest.validate")}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}

// Chargée en lazy par DashboardHeader (`lazy()` attend un export par défaut).
export default ToTestDialog;
