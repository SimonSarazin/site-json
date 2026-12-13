/**
 * Écran « Contexte » : l'organisation choisie (ou toutes), le temps de
 * l'utilisateur dans ce périmètre, ses personnes actives et ses projets.
 */
import { useMemo } from "react";
import { Building2, CheckCircle2, Clock, Folder, ListTodo, Users } from "lucide-react";
import { useCocolight } from "@/hooks/useCocolight";
import { useLocalization } from "@/hooks/useLocalization";
import { useT } from "@/hooks/useT";
import { getServerData } from "@/modules/cagnotte/utils/dataTransform";
import { useMyTimeContext } from "../contexts/MyTimeContext";
import { useContextDashboard, useMyActions, useMyPeriod } from "../hooks/useMyTime";
import { formatDuration, shortWeekday } from "../lib/format";
import { lastDays, minutesPerDay, minutesPerProject, toEntries } from "../lib/period";
import { inScope } from "../lib/selection";
import { Card, DayBars, EntityBadge, OptionsSkeleton, SectionTitle, Shimmer, StarMark, StatTile } from "./parts";

export default function ContextScreen() {
  const t = useT("modules/mytime");
  const { currentLocale } = useLocalization();
  const { me } = useCocolight();
  const { org, orgs, orgsLoading, orgLocked, project, projectLocked, setOrgId, scope, projects, projectsLoading, navigate, openProject } = useMyTimeContext();
  // Site d'un projet : l'écran parle du projet (sa communauté), son organisation en sous-titre.
  const focusProject = projectLocked ? project : null;
  const subject = focusProject ?? org;
  const dashboard = useContextDashboard(focusProject?.id ?? org?.id ?? null, focusProject ? "projects" : "organizations");
  const period = useMyPeriod(30);
  const actions = useMyActions("all");

  const entries = useMemo(() => toEntries((period.data?.actions ?? []).filter((a) => inScope(scope, a.projectId))), [period.data, scope]);
  const total = entries.reduce((sum, e) => sum + e.minutes, 0);
  const doneCount = new Set(entries.filter((e) => e.done).map((e) => e.actionId)).size;
  const openCount = (actions.data ?? []).filter((a) => inScope(scope, a.parentId)).length;
  const week = useMemo(() => minutesPerDay(entries, lastDays(7)).map((d) => ({ ...d, label: shortWeekday(d.date, currentLocale) })), [entries, currentLocale]);
  const weekMinutes = week.reduce((sum, d) => sum + d.minutes, 0);
  const perProject = useMemo(() => new Map(minutesPerProject(entries).map((p) => [p.projectId, p.minutes])), [entries]);
  const active = dashboard.data?.community.activeUsers ?? [];
  const meName = String(getServerData(me).name ?? "");

  return (
    <div className="space-y-5 pb-6">
      <Card>
        <div className="flex items-start gap-3">
          <EntityBadge name={subject?.name ?? meName} image={subject?.image ?? null} className="size-12 rounded-2xl text-2xl" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] uppercase tracking-widest text-muted-foreground">
              {focusProject ? t("context.project") : org ? t("context.organization") : t("context.personal")}
            </p>
            <h1 className="truncate text-2xl font-bold leading-tight">{subject?.name ?? t("header.allContexts")}</h1>
            {focusProject && org?.name && <p className="mt-1 truncate text-sm text-muted-foreground">{org.name}</p>}
            {!subject && <p className="mt-1 text-sm text-muted-foreground">{t("context.allDesc")}</p>}
          </div>
        </div>
      </Card>

      {/* Organisation fixée par le site : pas d'autre contexte à proposer. */}
      {!orgLocked && orgs.length > 0 && (
        <div className="mt-scrollbar-none -mx-1 flex gap-1.5 overflow-x-auto px-1">
          {[{ id: null, name: t("header.allContexts"), starred: false }, ...orgs].map((o) => (
            <button
              key={o.id ?? "all"}
              type="button"
              onClick={() => setOrgId(o.id)}
              data-active={(org?.id ?? null) === o.id}
              className="mt-elevated flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium data-[active=true]:bg-[image:var(--mt-gradient)] data-[active=true]:text-primary-foreground"
            >
              {o.starred && <StarMark className="size-3" />}
              {o.name}
            </button>
          ))}
        </div>
      )}

      <section className="grid grid-cols-2 gap-3">
        <StatTile icon={<Clock className="size-4" />} label={t("context.time30")} value={formatDuration(total)} loading={period.isLoading} />
        {subject ? (
          <StatTile icon={<Users className="size-4" />} label={t("context.members")} value={String(dashboard.data?.community.members.length ?? "—")} loading={dashboard.isLoading} />
        ) : (
          <StatTile icon={<Building2 className="size-4" />} label={t("context.organizations")} value={String(orgs.length)} loading={orgsLoading} />
        )}
        <StatTile icon={<CheckCircle2 className="size-4" />} label={t("context.done")} value={String(doneCount)} loading={period.isLoading} />
        <StatTile icon={<ListTodo className="size-4" />} label={t("context.open")} value={String(openCount)} loading={actions.isLoading} />
      </section>

      <Card>
        <SectionTitle className="mb-3">{t("context.last7")}</SectionTitle>
        {period.isLoading ? (
          <Shimmer className="h-28 w-full rounded-xl" />
        ) : weekMinutes === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">{t("context.noActivity")}</p>
        ) : (
          <DayBars days={week} label={(d) => `${d.label} · ${formatDuration(d.minutes)}`} />
        )}
        <div className="mt-3 text-right">
          <button type="button" onClick={() => navigate("stats")} className="text-xs font-medium text-primary">
            {t("context.detailedStats")}
          </button>
        </div>
      </Card>

      {subject && active.length > 0 && (
        <Card>
          <div className="mb-3 flex items-center gap-2">
            <Users className="size-4 text-primary" />
            <SectionTitle>{t("context.community", undefined, { count: active.length })}</SectionTitle>
          </div>
          <ul className="space-y-2">
            {active.map((p) => (
              <li key={p.id} className="flex items-center gap-3">
                <EntityBadge name={p.name} image={p.image} className="size-8 rounded-full text-sm" />
                <p className="flex min-w-0 flex-1 items-center gap-1.5 truncate text-sm font-medium">
                  {p.name}
                  {p.id === me?.id && <span className="text-[9px] uppercase tracking-widest text-primary">{t("context.me")}</span>}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Les projets sont ceux d'une organisation : sous « Tous les contextes », pas de liste.
          Site d'un projet : la carte du haut, c'est déjà lui. */}
      {org && !focusProject && (
        <Card>
          <div className="mb-3 flex items-center gap-2">
            <Folder className="size-4 text-primary" />
            <SectionTitle>{t("context.projects", undefined, { count: projects.length })}</SectionTitle>
          </div>
          {projectsLoading ? (
            <OptionsSkeleton count={3} label={t("loading.projects")} />
          ) : projects.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("context.noProjects")}</p>
          ) : (
            <div className="space-y-1">
              {projects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => openProject(p.id)}
                  className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-2 rounded-xl px-2 py-1.5 text-sm transition-all hover:bg-[var(--mt-surface-elevated)] active:scale-[0.98]"
                >
                  <EntityBadge name={p.name} image={p.image} className="size-6 rounded-lg text-xs" />
                  <span className="flex-1 truncate text-left">{p.name}</span>
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">{formatDuration(perProject.get(p.id) ?? 0)}</span>
                  <span className="text-muted-foreground">›</span>
                </button>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
