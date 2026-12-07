/** Écran « Projets » : les projets du contexte, leur temps validé et leurs actions ouvertes. */
import { useMemo } from "react";
import { ChevronRight } from "lucide-react";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import { useMyTimeContext } from "../contexts/MyTimeContext";
import { useMyActions, useMyProjectHours } from "../hooks/useMyTime";
import { formatDuration } from "../lib/format";
import { EntityBadge, Shimmer, StarMark } from "./parts";

export default function ProjectsScreen() {
  const t = useT("modules/mytime");
  const { org, projects, projectsLoading, projectLocked, project: current, setProjectId, openProject } = useMyTimeContext();
  const hours = useMyProjectHours();
  const actions = useMyActions("all");

  const openCount = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of actions.data ?? []) counts.set(a.parentId, (counts.get(a.parentId) ?? 0) + 1);
    return counts;
  }, [actions.data]);
  const hoursOf = (id: string) => hours.data?.find((h) => h.id === id)?.totalHours ?? 0;

  return (
    <div className="space-y-5">
      <header className="pt-2">
        <h1 className="text-3xl font-bold">{t("projects.title")}</h1>
        <p className="text-sm text-muted-foreground">
          {org ? (
            <>
              {t("projects.inContext")} <span className="font-medium text-foreground">{org.name}</span>
            </>
          ) : projectLocked ? null : (
            t("projects.allContexts")
          )}
        </p>
      </header>

      {/* Projet fixé par le site, même sans organisation parente : sa fiche reste dans la liste. */}
      {!org && !projectLocked ? (
        <div className="mt-glass rounded-2xl p-6 text-center text-sm text-muted-foreground">{t("projects.chooseOrganization")}</div>
      ) : projectsLoading ? (
        <div role="status" aria-label={t("loading.projects")} className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="mt-glass flex items-center gap-3 rounded-2xl p-3">
              <Shimmer className="size-12 shrink-0 rounded-2xl" />
              <div className="min-w-0 flex-1 space-y-2">
                <Shimmer className={i % 2 ? "h-3.5 w-1/2 rounded" : "h-3.5 w-2/3 rounded"} />
                <Shimmer className="h-2.5 w-1/3 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="mt-glass rounded-2xl p-6 text-center text-sm text-muted-foreground">{t("projects.empty")}</div>
      ) : (
        <ul className="space-y-2">
          {projects.map((p) => {
            const active = p.id === current?.id;
            const open = openCount.get(p.id) ?? 0;
            return (
              <li key={p.id} className={cn("mt-glass flex items-center gap-3 rounded-2xl p-3", active && "mt-glow ring-2 ring-primary")}>
                <button type="button" onClick={() => setProjectId(p.id)} aria-pressed={active} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <EntityBadge name={p.name} image={p.image} className="size-12 rounded-2xl text-xl" />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <span className="truncate">{p.name}</span>
                      {p.starred && <StarMark />}
                    </p>
                    <p className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="font-mono tabular-nums">{formatDuration(hoursOf(p.id) * 60)}</span>
                      {open > 0 && <span className="truncate">· {t("projects.openActions", undefined, { count: open })}</span>}
                    </p>
                  </div>
                </button>
                <button type="button" onClick={() => openProject(p.id)} aria-label={t("projects.open")} title={t("projects.open")} className="grid size-10 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-[var(--mt-surface-elevated)]">
                  <ChevronRight className="size-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
