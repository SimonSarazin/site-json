import { useState, type CSSProperties } from "react";
import { Link } from "react-router";
import { AlertCircle, LogIn } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCocolight } from "@/hooks/useCocolight";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import { useCompactActions, useCompactDashboard, useCompactHours, useCompactMilestones, useCompactNews } from "../hooks/useCompactDashboard";
import { useCompactFold } from "../hooks/useCompactFold";
import { useCompactHeader } from "../hooks/useCompactHeader";
import { isEmptyFocus, NO_FOCUS, toggleMilestone, togglePerson, toggleProject } from "../lib/compactFocus";
import type { CompactDashboardSectionProps } from "../schema";
import type { CompactActionFilter, CompactFocus } from "../types";
import { ActionsPanel } from "./ActionsPanel";
import { ActivityHoursPanel } from "./ActivityHoursPanel";
import { CommunityPanel } from "./CommunityPanel";
import { ContextBreadcrumb } from "./ContextBreadcrumb";
import { DashboardHeader } from "./DashboardHeader";
import { MilestonesPanel } from "./MilestonesPanel";
import { NewsPanel } from "./NewsPanel";
import { ProjectsPanel } from "./ProjectsPanel";


/**
 * Grille du legacy (compactDashboard.css, `.dashboard-grid`) :
 *
 *   actualités | projets     | jalons | actions
 *   actualités | communauté  | heures | actions
 *
 * Rangées 47/53 comme les 35vh/40vh d'origine. En dessous de `xl` la grille
 * s'empile (2 colonnes puis 1) et chaque cellule prend une hauteur fixe.
 * Les colonnes Actualités, Projets/Communauté et Jalons/Heures se replient
 * en rail (`--col-news` / `--col-side` / `--col-mid`), à partir de `xl`.
 */
const GRID = cn(
  "grid min-h-0 flex-1 gap-3 md:grid-cols-2",
  "xl:grid-cols-[var(--col-news)_var(--col-side)_var(--col-mid)_minmax(0,1.1fr)] xl:grid-rows-[minmax(0,0.47fr)_minmax(0,0.53fr)]",
  "xl:transition-[grid-template-columns] xl:duration-300 motion-reduce:transition-none",
  "xl:[grid-template-areas:'news_projects_milestones_actions'_'news_community_hours_actions']",
);
const CELL = "h-[24rem] md:h-[26rem] xl:h-auto";
/** Largeur d'un rail replié. */
const RAIL = "2.75rem";
const AREAS = ["news", "projects", "milestones", "actions", "community", "hours"] as const;
const AREA_CLASS: Record<(typeof AREAS)[number], string> = {
  news: "xl:[grid-area:news]",
  projects: "xl:[grid-area:projects]",
  milestones: "xl:[grid-area:milestones]",
  actions: "xl:[grid-area:actions]",
  community: "xl:[grid-area:community]",
  hours: "xl:[grid-area:hours]",
};

/**
 * Tableau de bord compact : Actualités | Projets | Jalons | Actions | Communauté | Heures.
 * Projet, jalon et personne se cumulent en une pile de filtres qui restreint
 * les actions, les heures et le fil (requêtes dédiées). Re-cliquer un filtre
 * dans son panneau, ou sa croix dans le fil d'Ariane, le retire.
 */
export function CompactDashboard({ props }: { props: CompactDashboardSectionProps }) {
  const t = useT("modules/compact");
  const { me, loading: sessionLoading } = useCocolight();
  const dashboard = useCompactDashboard();
  const [focus, setFocus] = useState<CompactFocus>(NO_FOCUS);
  const [filter, setFilter] = useState<CompactActionFilter>(props.defaultActionFilter ?? "todo");
  const rangeDays = dashboard.data?.rangeDays ?? 90;
  const focused = useCompactActions(focus, rangeDays);
  const selectedProjectId = focus.projectId;
  const header = useCompactHeader(selectedProjectId);
  const milestones = useCompactMilestones(selectedProjectId);
  const hours = useCompactHours(focus);
  const news = useCompactNews();
  const { fold, toggle: toggleFold, autoCollapse, releaseAuto } = useCompactFold();

  if (!sessionLoading && !me) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="max-w-md rounded-md border bg-card p-8 text-center">
          <LogIn className="mx-auto mb-3 size-8 text-primary" />
          <h2 className="text-lg font-semibold">{t("login.title")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{t("login.text")}</p>
          <Button asChild className="mt-4">
            <Link to="/login">{t("login.button")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (dashboard.error) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Alert variant="destructive" className="max-w-xl">
          <AlertCircle className="size-4" />
          <AlertTitle>{t("error.title")}</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center gap-3">
            {dashboard.error.message}
            <Button size="sm" variant="outline" onClick={() => void dashboard.refetch()}>
              {t("error.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!dashboard.data) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <Skeleton className="h-14 w-full shrink-0" />
        <div className={GRID} style={{ "--col-news": "minmax(0,1fr)", "--col-side": "minmax(0,1.45fr)", "--col-mid": "minmax(0,1fr)" } as CSSProperties}>
          {AREAS.map((area) => (
            <Skeleton key={area} className={cn(CELL, AREA_CLASS[area])} />
          ))}
        </div>
      </div>
    );
  }

  const data = dashboard.data;
  /**
   * Changer la pile de filtres (projet, jalon, personne — cumulables). Posé
   * depuis un panneau, un filtre replie la colonne qui le porte (projet /
   * personne → Projets/Communauté, jalon → Jalons/Heures) : on le change
   * ensuite depuis le fil d'Ariane. Quand la colonne ne porte plus aucun
   * filtre, elle se redéplie si son repli était automatique.
   */
  const changeFocus = (next: CompactFocus, fromColumn?: "side" | "mid") => {
    setFocus(next);
    if (!next.projectId && !next.personId) releaseAuto("side");
    if (!next.milestoneId) releaseAuto("mid");
    // Un filtre posé replie sa colonne ; un filtre retiré, non.
    const added =
      fromColumn === "side"
        ? (next.projectId && next.projectId !== focus.projectId) || (next.personId && next.personId !== focus.personId)
        : fromColumn === "mid" && !!next.milestoneId && next.milestoneId !== focus.milestoneId;
    if (fromColumn && added) autoCollapse(fromColumn);
    // Un jalon montre tous les statuts : le legacy repasse le filtre sur « Tous ».
    if (next.milestoneId && next.milestoneId !== focus.milestoneId) setFilter("all");
  };

  // Actifs d'abord, puis le reste des membres, sans doublon.
  const people = [...data.community.activeUsers, ...data.community.members].filter(
    (p, i, all) => all.findIndex((q) => q.id === p.id) === i,
  );
  const selectedProject = data.projects.find((p) => p.id === focus.projectId) ?? null;
  const projectName = focus.projectId ? (selectedProject?.name ?? "") : null;
  const milestoneName = focus.milestoneId ? (milestones.data?.find((m) => m.id === focus.milestoneId)?.name ?? "") : null;
  const personName = focus.personId ? (people.find((p) => p.id === focus.personId)?.name ?? "") : null;
  const projectScope = [projectName, milestoneName].filter((n): n is string => n !== null).join(" • ");

  const gridVars = {
    "--col-news": fold.news ? RAIL : "minmax(0,1fr)",
    "--col-side": fold.side ? RAIL : "minmax(0,1.45fr)",
    "--col-mid": fold.mid ? RAIL : "minmax(0,1fr)",
  } as CSSProperties;
  const midFold = (context: string | null) => ({ collapsed: fold.mid, onToggle: () => toggleFold("mid"), name: t("fold.mid"), context });
  const sideFold = (context: string | null) => ({ collapsed: fold.side, onToggle: () => toggleFold("side"), name: t("fold.side"), context });

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <DashboardHeader
        credits={data.me.credits}
        header={header}
        breadcrumb={
          <ContextBreadcrumb
            focus={focus}
            projects={data.projects}
            people={people}
            milestones={selectedProjectId ? milestones.data : undefined}
            onFocusChange={(next) => changeFocus(next)}
          />
        }
      />
      <div className={GRID} style={gridVars}>
        <NewsPanel
          className={cn(CELL, AREA_CLASS.news)}
          fold={{ collapsed: fold.news, onToggle: () => toggleFold("news"), name: t("news.title") }}
          news={news.data}
          loading={news.isPending}
          error={news.error}
          project={selectedProject}
        />
        <ProjectsPanel
          className={cn(CELL, AREA_CLASS.projects)}
          fold={sideFold(projectName)}
          active={!!focus.projectId}
          data={data}
          selectedProjectId={focus.projectId}
          onSelectProject={(id) => changeFocus(toggleProject(focus, id), "side")}
        />
        <MilestonesPanel
          className={cn(CELL, AREA_CLASS.milestones)}
          fold={midFold(milestoneName)}
          active={!!focus.milestoneId}
          projectId={selectedProjectId}
          milestones={milestones.data}
          loading={milestones.isPending}
          error={milestones.error}
          selectedMilestoneId={focus.milestoneId}
          onSelectMilestone={(id) => changeFocus(toggleMilestone(focus, id), "mid")}
        />
        <ActionsPanel
          className={cn(CELL, AREA_CLASS.actions)}
          actions={isEmptyFocus(focus) ? data.actions : (focused.data ?? [])}
          loading={!isEmptyFocus(focus) && focused.isPending}
          filter={filter}
          onFilterChange={setFilter}
        />
        <CommunityPanel
          className={cn(CELL, AREA_CLASS.community)}
          fold={sideFold(personName)}
          active={!!focus.personId}
          community={data.community}
          actions={data.actions}
          rangeDays={data.rangeDays}
          selectedPersonId={focus.personId}
          onSelectPerson={(id) => changeFocus(togglePerson(focus, id), "side")}
        />
        <ActivityHoursPanel
          className={cn(CELL, AREA_CLASS.hours)}
          fold={midFold(null)}
          mode={focus.personId ? "person" : focus.projectId ? "project" : null}
          scopeLabel={
            personName !== null
              ? [t("hours.personScope", undefined, { name: personName }), projectScope].filter(Boolean).join(" • ")
              : projectScope
          }
          rows={hours.data}
          loading={hours.isPending}
          error={hours.error}
        />
      </div>
    </div>
  );
}
