import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/hooks/useT";
import { useLocalization } from "@/hooks/useLocalization";
import { useProjectActionPermissions } from "@/modules/cagnotte/components/editors";
import { useCompactModal } from "../contexts/CompactModalContext";
import { formatMinutes } from "../lib/compactHeader";

export interface SlotRangeMenuProps {
  startAt: number;
  endAt: number;
  /** Projets où créer (ceux du tableau de bord, le projet focalisé d'abord). */
  projects: readonly { id: string; name: string }[];
  /** Calendrier d'où vient la plage : l'action créée s'ouvre à sa droite. */
  dock: "day" | "calendar";
  /** Contributeur proposé (soi, dans « Ma journée »). */
  personId?: string | null;
  onClose: () => void;
}

/**
 * Menu d'une plage tracée sur un calendrier, comme le legacy : l'horaire, la
 * durée, ce que la création en fera, le projet, et « Nouvelle action » — la
 * création s'ouvre à droite du calendrier, préremplie avec la plage. Le
 * statut proposé suit la plage : écoulée, « À tester » ; en cours, « En
 * cours » ; à venir, « Next ». Dans « Ma journée », une plage écoulée est du
 * travail fait : sa durée devient aussi le temps passé de l'action.
 */
type RangePhase = "past" | "now" | "future";

/** Où tombe la plage par rapport à maintenant (secondes) : écoulée, en cours, à venir. */
export function rangePhase(startAt: number, endAt: number, now: number): RangePhase {
  return endAt <= now ? "past" : startAt <= now ? "now" : "future";
}

/** Statut proposé à la création : du travail fait se teste, en cours se suit, à venir est le prochain. */
const PHASE_STATUS = { past: "totest", now: "tracking", future: "next" } as const;

export function SlotRangeMenu({ startAt, endAt, projects, dock, personId = null, onClose }: SlotRangeMenuProps) {
  const t = useT("modules/compact");
  const { currentLocale } = useLocalization();
  const openModal = useCompactModal();
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const { perms, isLoading } = useProjectActionPermissions(projectId || null);
  const allowed = !!openModal && !!projectId && !isLoading && perms.canCreateActionInProject;
  // Lu à l'ouverture du menu : le rendu reste pur.
  const [phase] = useState(() => rangePhase(startAt, endAt, Date.now() / 1000));
  const past = phase === "past";
  const clock = (seconds: number) => new Date(seconds * 1000).toLocaleTimeString(currentLocale, { hour: "2-digit", minute: "2-digit" });
  const rule = t(`slotMenu.rule_${phase}${past && dock === "day" ? "_day" : ""}`);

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
        </>
      )}
    </div>
  );
}
