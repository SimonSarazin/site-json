import { useMemo, useState } from "react";
import { Briefcase, Star } from "lucide-react";
import { useT } from "@/hooks/useT";
import { initiales } from "@/lib/initiales";
import { cn } from "@/lib/utils";
import { formatAmount, visibleProjects } from "../lib/compactActions";
import type { CompactDashboardData } from "../types";
import { CountChip, Panel, type PanelFold } from "./Panel";

interface ProjectsPanelProps {
  /** Repli de la colonne vers la gauche (≥ xl). */
  fold?: PanelFold;
  className?: string;
  /** Porte la sélection en cours (fil rouge). */
  active?: boolean;
  data: Pick<CompactDashboardData, "projects" | "projectsTotal" | "projectStates" | "rangeDays">;
  selectedProjectId: string | null;
  onSelectProject: (id: string) => void;
}

/**
 * Projets actifs sur la période (triés par activité récente côté serveur),
 * favoris et organisation porteuse compris. Filtres : favoris, avancement.
 */
export function ProjectsPanel({ fold, className, active, data, selectedProjectId, onSelectProject }: ProjectsPanelProps) {
  const t = useT("modules/compact");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [avancement, setAvancement] = useState("");

  const projects = useMemo(
    () => visibleProjects(data.projects, { favoritesOnly, avancement }),
    [data.projects, favoritesOnly, avancement],
  );

  return (
    <Panel
      fold={fold}
      className={className}
      active={active}
      title={t("projects.title")}
      icon={<Briefcase className="size-4" />}
      tools={
        <>
          <button
            type="button"
            onClick={() => setFavoritesOnly((v) => !v)}
            aria-pressed={favoritesOnly}
            title={t("projects.favoritesOnly")}
            aria-label={t("projects.favoritesOnly")}
            className={cn("rounded p-1 transition-colors", favoritesOnly ? "text-primary" : "text-muted-foreground hover:text-foreground")}
          >
            <Star className={cn("size-4", favoritesOnly && "fill-current")} />
          </button>
          {data.projectStates.length > 0 && (
            <select
              value={avancement}
              onChange={(e) => setAvancement(e.target.value)}
              aria-label={t("projects.stateFilter")}
              className="h-7 rounded-md border bg-background px-2 text-xs"
            >
              <option value="">{t("projects.allStates")}</option>
              {data.projectStates.map((s) => (
                <option key={s.state} value={s.state}>
                  {s.state} ({s.count})
                </option>
              ))}
            </select>
          )}
          <CountChip title={t("projects.total", undefined, { shown: projects.length, total: data.projectsTotal })}>
            {projects.length}
          </CountChip>
        </>
      }
    >
      {projects.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("projects.empty", undefined, { days: data.rangeDays })}</p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-2">
          {projects.map((project) => {
            const selected = selectedProjectId === project.id;
            return (
              <li key={project.id}>
                <button
                  type="button"
                  onClick={() => onSelectProject(project.id)}
                  aria-pressed={selected}
                  className={cn(
                    "flex h-full w-full items-center gap-2.5 rounded-md border px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    selected ? "border-primary bg-primary/5" : "hover:bg-muted",
                  )}
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-sm font-semibold text-primary-foreground">
                    {initiales(project.name, 1) || "?"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1 truncate text-sm font-medium">
                      {project.isFavorite && <Star className="size-3 shrink-0 fill-current text-primary" aria-hidden />}
                      <span className="truncate">{project.name}</span>
                    </span>
                    <span className="mt-1 flex items-center gap-2">
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                        <span className="block h-full bg-primary" style={{ width: `${project.progression}%` }} />
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{project.progression}%</span>
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1 font-mono text-[11px] tabular-nums">
                    {project.type === "organizations" ? (
                      <span className="font-sans text-muted-foreground">{t("projects.organization")}</span>
                    ) : (
                      <span title={t("projects.financed")} className="rounded bg-secondary px-1.5 text-secondary-foreground">
                        {formatAmount(project.financed)}
                      </span>
                    )}
                    {project.toPay > 0 && (
                      <span title={t("projects.toPay")} className="rounded border border-primary/40 px-1.5 text-primary">
                        {formatAmount(project.toPay)}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
