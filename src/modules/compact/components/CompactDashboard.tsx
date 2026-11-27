import { useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router";
import { AlertCircle, LogIn, UsersRound } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { useCocolight } from "@/hooks/useCocolight";
import { useHydrated } from "@/hooks/useHydrated";
import { useT } from "@/hooks/useT";
import { cn } from "@/lib/utils";
import { useProjectActionPermissions } from "@/modules/cagnotte/components/editors";
import { CompactCurrentModalContext, CompactModalContext } from "../contexts/CompactModalContext";
import { useCompactActions, useCompactDashboard, useCompactHours, useCompactMilestones, useCompactNews, useCompleteAction } from "../hooks/useCompactDashboard";
import { useCompactFold } from "../hooks/useCompactFold";
import { useIsXl } from "../hooks/useIsXl";
import { useCompactHeader } from "../hooks/useCompactHeader";
import { CompactAccessError, errorMessage } from "../lib/apiResponse";
import { DEFAULT_ACTION_EDITOR_FIELDS } from "../lib/actionEditor";
import { closingDeclarationAt } from "@/modules/cagnotte/lib/actionClosingGuard";
import { completeErrorCode, progressModal } from "../lib/compactActions";
import { isEmptyFocus, NO_FOCUS, toggleMilestone, togglePerson, toggleProject } from "../lib/compactFocus";
import type { CompactDashboardSectionProps } from "../schema";
import type { CompactAction, CompactActionFilter, CompactFocus, CompactModal } from "../types";
import { ActionsPanel } from "./ActionsPanel";
import { ActivityHoursPanel } from "./ActivityHoursPanel";
import { CommunityPanel } from "./CommunityPanel";
import { CompactActionDialogs } from "./CompactActionDialogs";
import { ContextBreadcrumb } from "./ContextBreadcrumb";
import { CreateActionButton } from "./CreateActionButton";
import { DashboardHeader } from "./DashboardHeader";
import { MilestonesPanel, type MilestoneEditor } from "./MilestonesPanel";
import { NewsPanel } from "./NewsPanel";
import { ProjectsPanel } from "./ProjectsPanel";
import { LoginButton } from "@/modules/auth/components/LoginButton";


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
  // Les pistes repliables passent de `minmax(rail, Nfr)` à `minmax(rail, 0fr)` :
  // seule la fraction change, ce qui s'interpole — d'une fraction à une longueur
  // fixe, la colonne sautait au lieu de glisser.
  "xl:transition-[grid-template-columns] xl:duration-[400ms] xl:ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
  "xl:[grid-template-areas:'news_projects_milestones_actions'_'news_community_hours_actions']",
);
/**
 * Mobile : hauteur du contenu, plafonnée (un panneau vide ne réserve plus 24rem) ;
 * à partir de `md`, hauteur fixe pour aligner les deux colonnes ; en `xl`, la grille décide.
 */
const CELL = "max-h-[26rem] md:h-[26rem] md:max-h-none xl:h-auto";
/** Largeur d'un rail replié. */
const RAIL = "2.75rem";
/** Piste d'une colonne repliable : même minimum (le rail), seule la fraction varie. */
const track = (collapsed: boolean, fr: number) => `minmax(${RAIL},${collapsed ? 0 : fr}fr)`;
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
 * dans son panneau, ou sa croix dans le fil d'Ariane, le retire. Avec `actionEditor`,
 * actions et jalons s'ouvrent dans les modales cagnotte.
 */
export function CompactDashboard({ props }: { props: CompactDashboardSectionProps }) {
  const t = useT("modules/compact");
  const { me, loading: sessionLoading } = useCocolight();
  // `me` est toujours `null` au SSR mais déjà connu au premier rendu client d'un compte connecté :
  // trancher connecté/déconnecté avant l'hydratation ferait diverger le HTML (invite de connexion
  // côté serveur, squelette côté client). D'ici là, c'est le squelette, des deux côtés.
  const hydrated = useHydrated();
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
  const completeAction = useCompleteAction();
  const { fold: savedFold, toggle: toggleFold, autoCollapse, releaseAuto } = useCompactFold();
  // Le repli n'existe qu'à partir de xl : en dessous, la grille s'empile.
  const isXl = useIsXl();
  const fold = { news: savedFold.news && isXl, side: savedFold.side && isXl, mid: savedFold.mid && isXl };
  const [modal, setModal] = useState<CompactModal | null>(null);
  const editor = props.actionEditor;
  const editorEnabled = editor?.enabled === true;
  const editorFields = editor?.fields ?? DEFAULT_ACTION_EDITOR_FIELDS;
  // Projet sélectionné qui peut porter actions et jalons (l'organisation porteuse ne le peut pas).
  const focusedProjectId =
    dashboard.data?.projects.find((p) => p.id === selectedProjectId)?.type === "projects" ? selectedProjectId : null;
  const milestoneRights = useProjectActionPermissions(editorEnabled && editor?.milestones ? focusedProjectId : null);
  const openProgress = (action: CompactAction) => {
    const next = progressModal({ projectId: action.parentId, parentType: action.parentType, actionId: action.id });
    if (next) setModal(next);
  };

  const accessReason = dashboard.error instanceof CompactAccessError ? dashboard.error.reason : null;

  // Session expirée côté serveur : même invitation que sans session. La connexion passe par la
  // modale globale, sur place : `/compact` reste la page affichée.
  if ((hydrated && !sessionLoading && !me) || accessReason === "authRequired") {
    return (
      <AccessPanel icon={<LogIn className="mx-auto mb-3 size-8 text-primary" />} title={t("login.title")} text={t("login.text")}>
        <LoginButton label={t("login.button")} size="default" className="mt-4" />
      </AccessPanel>
    );
  }

  if (accessReason === "notMember") {
    return (
      <AccessPanel
        icon={<UsersRound className="mx-auto mb-3 size-8 text-primary" />}
        title={t("notMember.title")}
        text={t("notMember.text")}
      >
        <Button asChild variant="outline" className="mt-4">
          <Link to="/">{t("notMember.button")}</Link>
        </Button>
      </AccessPanel>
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
        <div className={GRID} style={{ "--col-news": track(false, 1), "--col-side": track(false, 1.45), "--col-mid": track(false, 1) } as CSSProperties}>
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
   * depuis un panneau, une personne ou un jalon replie la colonne qui le
   * porte (Projets/Communauté, Jalons/Heures) : on le change ensuite depuis
   * le fil d'Ariane. Un projet, lui, ne replie rien. Quand la colonne ne porte plus aucun
   * filtre, elle se redéplie si son repli était automatique.
   */
  const changeFocus = (next: CompactFocus, fromColumn?: "side" | "mid") => {
    setFocus(next);
    if (!next.projectId && !next.personId) releaseAuto("side");
    if (!next.milestoneId) releaseAuto("mid");
    // Un filtre posé replie sa colonne ; un filtre retiré, non.
    // Choisir un projet ne replie pas : Projets et Communauté partagent la
    // colonne, et la communauté doit rester sous la main pour croiser le
    // projet avec une personne.
    const added =
      fromColumn === "side"
        ? !!next.personId && next.personId !== focus.personId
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
  // Périmètre du calendrier de l'équipe : les projets du tableau de bord (organisation comprise).
  const projectIds = data.projects.map((p) => p.id);
  // Où créer une action depuis une plage tracée sur un calendrier : les projets (pas
  // l'organisation porteuse), le projet sélectionné d'abord.
  const creatable = data.projects
    .filter((p) => p.type === "projects")
    .sort((a, b) => Number(b.id === focusedProjectId) - Number(a.id === focusedProjectId))
    .map((p) => ({ id: p.id, name: p.name }));
  const projectName = focus.projectId ? (selectedProject?.name ?? "") : null;
  const milestoneName = focus.milestoneId ? (milestones.data?.find((m) => m.id === focus.milestoneId)?.name ?? "") : null;
  const personName = focus.personId ? (people.find((p) => p.id === focus.personId)?.name ?? "") : null;
  const projectScope = [projectName, milestoneName].filter((n): n is string => n !== null).join(" • ");

  const gridVars = {
    "--col-news": track(fold.news, 1),
    "--col-side": track(fold.side, 1.45),
    "--col-mid": track(fold.mid, 1),
  } as CSSProperties;
  const midFold = (context: string | null) => ({ collapsed: fold.mid, onToggle: () => toggleFold("mid"), name: t("fold.mid"), context });
  const sideFold = (context: string | null) => ({ collapsed: fold.side, onToggle: () => toggleFold("side"), name: t("fold.side"), context });

  // Les jalons du panneau (`compactMilestones`) et ceux du SDK partagent leur id.
  const milestoneEditor: MilestoneEditor | undefined =
    editorEnabled && editor?.milestones && focusedProjectId
      ? {
          canCreate: milestoneRights.perms.canCreateMilestone,
          canEdit: (id) => milestoneRights.perms.canEditMilestone(milestoneRights.milestones.find((m) => m.milestoneId === id)),
          create: () => setModal({ kind: "createMilestone", projectId: focusedProjectId }),
          edit: (id) => setModal({ kind: "editMilestone", projectId: focusedProjectId, milestoneId: id }),
          // Même droit que la création à l'unité : admin, sur un jalon encore modifiable.
          canBatch: (id) => milestoneRights.perms.canCreateAction(milestoneRights.milestones.find((m) => m.milestoneId === id)),
          batch: (id, name) => setModal({ kind: "batchActions", projectId: focusedProjectId, milestoneId: id, milestoneName: name }),
        }
      : undefined;

  return (
    <CompactModalContext.Provider value={editorEnabled ? setModal : null}>
      <CompactCurrentModalContext.Provider value={modal}>
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <DashboardHeader
            credits={data.me.credits}
            header={header}
            projectIds={projectIds}
            projects={creatable}
            person={focus.personId && focus.personId !== data.me.id ? { id: focus.personId, name: personName || t("crumb.person") } : null}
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
              // Mobile : Projets, Jalons, Communauté, Actions, Heures, puis le fil.
              className={cn(CELL, AREA_CLASS.news, "order-last md:order-none")}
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
              milestoneEditor={milestoneEditor}
            />
            <ActionsPanel
              className={cn(CELL, AREA_CLASS.actions, "max-md:order-1")}
              actions={isEmptyFocus(focus) ? data.actions : (focused.data ?? [])}
              loading={!isEmptyFocus(focus) && focused.isPending}
              filter={filter}
              onFilterChange={setFilter}
              onComplete={async (action) => {
                try {
                  const { myShare } = await completeAction.mutateAsync({
                    actionId: action.id,
                    at: closingDeclarationAt(action.endDate),
                  });
                  toast.success(t("actions.doneToast", undefined, { name: action.name }), {
                    description: myShare > 0 ? t("actions.creditsReceived", undefined, { credits: myShare }) : undefined,
                  });
                } catch (error) {
                  const code = completeErrorCode(error);
                  toast.error(t("actions.completeFailed"), {
                    description: code ? t(`actions.error_${code}`) : errorMessage(error),
                  });
                  // Pas de temps déclaré : la vue « Avancement » s'ouvre pour le saisir.
                  if (code === "noTime" && editorEnabled) openProgress(action);
                  throw error;
                }
              }}
              onOpenAction={
                editorEnabled
                  ? (action) => setModal({ kind: "editAction", projectId: action.parentId, actionId: action.id })
                  : undefined
              }
              onOpenProgress={editorEnabled ? openProgress : undefined}
              // La case d'une action à sous-tâches ouvre « Avancement », dont le statut « Terminé » clôt l'action.
              completeViaProgress={editorEnabled && editorFields.includes("status")}
              footerAction={
                editorEnabled ? (
                  <CreateActionButton projectId={focusedProjectId} milestoneId={focus.milestoneId} personId={focus.personId} />
                ) : null
              }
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
              className={cn(CELL, AREA_CLASS.hours, "max-md:order-2")}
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
          {editorEnabled ? (
            <CompactActionDialogs
              modal={modal}
              onClose={() => setModal(null)}
              fields={editorFields}
              closingGuard={editor?.closingGuard === true}
              people={people}
            />
          ) : null}
        </div>
      </CompactCurrentModalContext.Provider>
    </CompactModalContext.Provider>
  );
}

/** Écran d'accès refusé (non connecté, non membre) : explication et seule issue utile. */
function AccessPanel({ icon, title, text, children }: { icon: ReactNode; title: string; text: string; children: ReactNode }) {
  return (
    <div className="flex flex-1 items-center justify-center">
      <div className="max-w-md rounded-md border bg-card p-8 text-center">
        {icon}
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{text}</p>
        {children}
      </div>
    </div>
  );
}
