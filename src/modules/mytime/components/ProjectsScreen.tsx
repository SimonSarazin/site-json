/** Écran « Projets » (projets du contexte) et fiche d'un projet. */
import { useMemo } from "react";
import { ArrowLeft, CheckCircle2, ChevronRight, Clock, ListTodo, Play, Timer } from "lucide-react";
import { useT } from "@/hooks/useT";
import { useLocalization } from "@/hooks/useLocalization";
import { cn } from "@/lib/utils";
import { useMyTimeContext } from "../contexts/MyTimeContext";
import { useMyActions, useMyPeriod, useMyProjectHours } from "../hooks/useMyTime";
import { formatDuration, shortWeekday } from "../lib/format";
import { lastDays, minutesPerDay, toEntries } from "../lib/period";
import { Card, DayBars, EntityBadge, SectionTitle, Shimmer, StatTile } from "./parts";

export function ProjectsScreen() {
  const t = useT("modules/mytime");
  const { org, projects, projectsLoading, project: current, setProjectId, openProject } = useMyTimeContext();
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
          ) : (
            t("projects.allContexts")
          )}
        </p>
      </header>

      {projectsLoading ? (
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
                    <p className="truncate font-semibold">{p.name}</p>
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

export function ProjectScreen({ projectId }: { projectId: string }) {
  const t = useT("modules/mytime");
  const { currentLocale: locale } = useLocalization();
  const { org, projects, setProjectId, navigate, openProject } = useMyTimeContext();
  const actions = useMyActions("all");
  const hours = useMyProjectHours();
  const period = useMyPeriod(7);

  const project = projects.find((p) => p.id === projectId) ?? null;
  const row = hours.data?.find((h) => h.id === projectId) ?? null;
  const open = (actions.data ?? []).filter((a) => a.parentId === projectId);
  const entries = useMemo(() => toEntries((period.data?.actions ?? []).filter((a) => a.projectId === projectId)), [period.data, projectId]);
  const days = useMemo(() => minutesPerDay(entries, lastDays(7)).map((d) => ({ ...d, label: shortWeekday(d.date, locale) })), [entries, locale]);
  const weekMinutes = days.reduce((sum, d) => sum + d.minutes, 0);
  const name = project?.name || row?.name || open[0]?.parentName || "";

  return (
    <div className="space-y-5 pb-6">
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => openProject(null)} aria-label={t("project.back")} className="mt-elevated grid size-9 place-items-center rounded-full">
          <ArrowLeft className="size-4" />
        </button>
        {org && <span className="truncate text-xs text-muted-foreground">{org.name}</span>}
      </div>

      {!name && !actions.isLoading && !hours.isLoading ? (
        <p className="text-sm text-muted-foreground">{t("project.notFound")}</p>
      ) : (
        <>
          <Card>
            <div className="flex items-start gap-3">
              <EntityBadge name={name} image={project?.image ?? row?.image ?? null} className="size-12 rounded-2xl text-2xl" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] uppercase tracking-widest text-muted-foreground">{t("project.label")}</p>
                <h1 className="truncate text-2xl font-bold leading-tight">{name}</h1>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setProjectId(projectId);
                navigate("track");
              }}
              className="mt-gradient mt-glow mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-2xl py-2 text-sm font-semibold"
            >
              <Play className="size-3.5" /> {t("project.track")}
            </button>
          </Card>

          <section className="grid grid-cols-2 gap-3">
            <StatTile icon={<Clock className="size-4" />} label={t("project.time7d")} value={formatDuration(weekMinutes)} loading={period.isLoading} />
            <StatTile icon={<ListTodo className="size-4" />} label={t("project.open")} value={String(open.length)} loading={actions.isLoading} />
            <StatTile icon={<Timer className="size-4" />} label={t("project.validated")} value={formatDuration((row?.totalHours ?? 0) * 60)} loading={hours.isLoading} />
            <StatTile icon={<CheckCircle2 className="size-4" />} label={t("project.doneActions")} value={String(row?.actionsCount ?? 0)} loading={hours.isLoading} />
          </section>

          <Card>
            <SectionTitle className="mb-3">{t("project.last7")}</SectionTitle>
            {period.isLoading ? (
              <Shimmer className="h-28 w-full rounded-xl" />
            ) : weekMinutes === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">{t("project.noActivity")}</p>
            ) : (
              <DayBars days={days} label={(d) => `${d.label} · ${formatDuration(d.minutes)}`} />
            )}
          </Card>

          <Card>
            <SectionTitle className="mb-3">{t("project.actions", undefined, { count: open.length })}</SectionTitle>
            {actions.isLoading ? (
              <div role="status" aria-label={t("loading.actions")} className="space-y-2.5">
                {["w-3/4", "w-1/2", "w-2/3"].map((w) => (
                  <Shimmer key={w} className={`h-3.5 ${w} rounded`} />
                ))}
              </div>
            ) : open.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("project.noActions")}</p>
            ) : (
              <ul className="space-y-2">
                {open.slice(0, 20).map((a) => (
                  <li key={a.actionId} className="flex items-center gap-2 text-sm">
                    <span className="text-muted-foreground">•</span>
                    <span className="flex-1 truncate">{a.name}</span>
                    <span className="font-mono text-xs tabular-nums text-muted-foreground">{formatDuration(a.minutes)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
