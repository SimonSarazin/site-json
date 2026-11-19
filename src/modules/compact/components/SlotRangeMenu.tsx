import { useState } from "react";
import { toast } from "sonner";
import { Check, Link2, Plus, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/hooks/useT";
import { useLocalization } from "@/hooks/useLocalization";
import { cn } from "@/lib/utils";
import { useProjectActionPermissions } from "@/modules/cagnotte/components/editors";
import { useCompactModal } from "../contexts/CompactModalContext";
import { useMyOpenActions } from "../hooks/useCompactHeader";
import { formatMinutes } from "../lib/compactHeader";
import type { CompactDropItem } from "../types";

export interface SlotRangeMenuProps {
  startAt: number;
  endAt: number;
  /** Projets où créer (ceux du tableau de bord, le projet focalisé d'abord). */
  projects: readonly { id: string; name: string }[];
  /** Calendrier d'où vient la plage : l'action créée s'ouvre à sa droite. */
  dock: "day" | "calendar";
  /** Contributeur proposé (soi, dans « Ma journée »). */
  personId?: string | null;
  /**
   * Pose une de mes actions (ou une de ses sous-tâches) sur la plage. Le
   * calendrier dit ce que la pose écrit ; sans elle, pas d'« Assigner ».
   */
  onAssign?: (item: CompactDropItem, startAt: number, endAt: number) => Promise<void>;
  onClose: () => void;
}

/**
 * Menu d'une plage tracée sur un calendrier, comme le legacy : l'horaire, la
 * durée, ce que la création en fera, le projet, et « Nouvelle action » — la
 * création s'ouvre à droite du calendrier, préremplie avec la plage. Le
 * statut proposé suit la plage : écoulée, « À tester » ; en cours, « En
 * cours » ; à venir, « Next ». Dans « Ma journée », une plage écoulée est du
 * travail fait : sa durée devient aussi le temps passé de l'action.
 *
 * « Assigner une action » pose sur la plage une action existante du projet :
 * une sous-tâche, ou une action qui n'en a pas (une action à sous-tâches ne
 * possède pas sa durée, comme pour le glisser).
 */
type RangePhase = "past" | "now" | "future";

/** Où tombe la plage par rapport à maintenant (secondes) : écoulée, en cours, à venir. */
export function rangePhase(startAt: number, endAt: number, now: number): RangePhase {
  return endAt <= now ? "past" : startAt <= now ? "now" : "future";
}

/** Statut proposé à la création : du travail fait se teste, en cours se suit, à venir est le prochain. */
const PHASE_STATUS = { past: "totest", now: "tracking", future: "next" } as const;

export function SlotRangeMenu({ startAt, endAt, projects, dock, personId = null, onAssign, onClose }: SlotRangeMenuProps) {
  const t = useT("modules/compact");
  const { currentLocale } = useLocalization();
  const openModal = useCompactModal();
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [assigning, setAssigning] = useState(false);
  const { perms, isLoading } = useProjectActionPermissions(projectId || null);
  const allowed = !!openModal && !!projectId && !isLoading && perms.canCreateActionInProject;
  // Lu à l'ouverture du menu : le rendu reste pur.
  const [phase] = useState(() => rangePhase(startAt, endAt, Date.now() / 1000));
  const past = phase === "past";
  const clock = (seconds: number) => new Date(seconds * 1000).toLocaleTimeString(currentLocale, { hour: "2-digit", minute: "2-digit" });
  const rule = assigning
    ? t(`slotMenu.assignRule_${dock}${dock === "day" && past ? "_past" : ""}`)
    : t(`slotMenu.rule_${phase}${past && dock === "day" ? "_day" : ""}`);

  // Le menu se ferme d'abord, comme le legacy ; un échec se dit après coup.
  const assign = (item: CompactDropItem) => {
    onClose();
    onAssign?.(item, startAt, endAt).catch((error: Error) => {
      toast.error(t("grid.placeFailed"), { description: error.message });
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2">
        <p className="min-w-0 flex-1">
          <span className="block font-mono text-sm font-semibold tabular-nums">
            {clock(startAt)} – {clock(endAt)}
          </span>
          <span className="text-xs text-muted-foreground">{formatMinutes(Math.round((endAt - startAt) / 60))}</span>
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("slotMenu.cancel")}
          title={t("slotMenu.cancel")}
          className="-mr-1 -mt-1 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <X className="size-4" />
        </button>
      </div>
      <p className="border-l-2 border-primary/40 pl-2 text-xs text-muted-foreground">{rule}</p>
      {projects.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t("slotMenu.noProject")}</p>
      ) : (
        <>
          <label className="block space-y-1">
            <span className="text-xs font-medium">{t("slotMenu.project")}</span>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="h-8 w-full min-w-0 rounded-md border bg-background px-2 text-sm"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-2">
            <span className="block" title={!isLoading && !perms.canCreateActionInProject ? t("actions.addForbidden") : undefined}>
              <Button
                type="button"
                size="sm"
                className="w-full gap-1"
                disabled={!allowed}
                onClick={() => {
                  onClose();
                  const timeSpent = dock === "day" && past ? Math.round((endAt - startAt) / 60) : undefined;
                  const status = PHASE_STATUS[phase];
                  openModal?.({ kind: "createAction", projectId, milestoneId: null, personId, startAt, endAt, timeSpent, status, dock });
                }}
              >
                <Plus className="size-4" />
                {t("slotMenu.create")}
              </Button>
            </span>
            {onAssign && (
              <Button
                type="button"
                size="sm"
                variant={assigning ? "secondary" : "outline"}
                className="w-full gap-1"
                aria-expanded={assigning}
                disabled={!projectId}
                onClick={() => setAssigning((v) => !v)}
              >
                <Link2 className="size-4" />
                {t("slotMenu.assign")}
              </Button>
            )}
          </div>
          {assigning && onAssign && <AssignList key={projectId} projectId={projectId} onPick={assign} />}
        </>
      )}
    </div>
  );
}

/**
 * Mes actions ouvertes du projet : le serveur ne pose que ce sur quoi on
 * travaille. Le nom d'une action fait remonter toutes ses sous-tâches — on
 * cherche souvent par le sujet, pas par le détail.
 */
function AssignList({ projectId, onPick }: { projectId: string; onPick: (item: CompactDropItem) => void }) {
  const t = useT("modules/compact");
  const actions = useMyOpenActions(true, [projectId]);
  const [term, setTerm] = useState("");
  const needle = term.trim().toLowerCase();
  const matches = (text: string) => !needle || text.toLowerCase().includes(needle);
  const groups = (actions.data ?? [])
    .map((a) => ({ action: a, tasks: matches(a.name) ? a.tasks : a.tasks.filter((task) => matches(task.name)) }))
    .filter((g) => (g.action.tasks.length === 0 ? matches(g.action.name) : g.tasks.length > 0));
  const row = "flex w-full items-center gap-1.5 rounded-sm px-2 py-1 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring";

  return (
    <div className="space-y-2">
      <label className="flex h-8 items-center gap-1.5 rounded-md border bg-background px-2 focus-within:outline-2 focus-within:outline-ring">
        <Search className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <input
          type="search"
          autoFocus
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder={t("slotMenu.assignSearch")}
          aria-label={t("slotMenu.assignSearch")}
          className="min-w-0 flex-1 bg-transparent text-sm outline-none"
        />
      </label>
      <div className="max-h-60 overflow-y-auto rounded-md border p-1">
        {actions.error ? (
          <p className="p-3 text-center text-xs text-destructive">{actions.error.message}</p>
        ) : !actions.data ? (
          <div className="space-y-1">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-7 w-full" />
            ))}
          </div>
        ) : groups.length === 0 ? (
          <p className="p-3 text-center text-xs text-muted-foreground">{needle ? t("compose.noMatch") : t("slotMenu.assignEmpty")}</p>
        ) : (
          <ul className="space-y-1">
            {groups.map(({ action: a, tasks }) =>
              a.tasks.length === 0 ? (
                <li key={a.actionId}>
                  <button
                    type="button"
                    className={cn(row, "text-[13px] font-medium")}
                    onClick={() => onPick({ actionId: a.actionId, name: a.name, parentName: a.parentName, status: "todo", kind: "picker", minutes: a.minutes })}
                  >
                    <span className="min-w-0 flex-1 truncate">{a.name}</span>
                  </button>
                </li>
              ) : (
                <li key={a.actionId}>
                  <span className="block truncate px-2 pt-1 text-[11px] font-semibold text-muted-foreground">{a.name}</span>
                  <ul className="ml-2 border-l pl-1">
                    {tasks.map((task) => (
                      <li key={task.taskId}>
                        <button
                          type="button"
                          className={cn(row, "text-xs")}
                          onClick={() =>
                            onPick({
                              actionId: a.actionId,
                              taskId: task.taskId,
                              name: task.name || t("compose.subtask"),
                              parentName: a.name,
                              status: task.checked ? "done" : "todo",
                              kind: "picker",
                              minutes: task.minutes,
                              checked: task.checked,
                            })
                          }
                        >
                          {task.checked && <Check className="size-3 shrink-0 text-primary" aria-label={t("compose.checked")} />}
                          <span className={cn("min-w-0 flex-1 truncate", task.checked && "text-muted-foreground line-through")}>
                            {task.name || t("compose.subtask")}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </li>
              ),
            )}
          </ul>
        )}
      </div>
    </div>
  );
}
