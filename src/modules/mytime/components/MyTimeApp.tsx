/**
 * Application MyTime : en-tête (sélecteurs d'organisation et de projet),
 * l'écran courant, la barre de navigation du bas. Un glissement horizontal
 * passe au projet suivant / précédent, comme la maquette.
 */
import { Suspense, useCallback, useContext, useEffect, useRef, useState, type TouchEvent } from "react";
import { useIsFetching } from "@tanstack/react-query";
import { Link, useLocation } from "react-router";
import { lazy } from "vite-preload";
import { createPortal } from "react-dom";
import { Building2, CalendarDays, Check, ChevronDown, Flag, Folder, FolderKanban, Globe, History, ListChecks, LogIn, LogOut, Search, Settings, Timer, Users, X, type LucideIcon } from "lucide-react";
import { ClientOnly } from "@/components/layout/ClientOnly";
import { Input } from "@/components/ui/input";
import { useCocolight } from "@/hooks/useCocolight";
import { useT } from "@/hooks/useT";
import { buildReturnTo, LOGIN_PATH, type AuthReturnState } from "@/lib/authRedirect";
import { AuthModalContext } from "@/modules/auth/context/AuthModalContext";
import { useAuthActions } from "@/modules/auth/hooks/useAuthActions";
import { cn } from "@/lib/utils";
import { useMyTimeContext } from "../contexts/MyTimeContext";
import { MyTimeProvider } from "../contexts/MyTimeProvider";
import { MYTIME_QUERY_KEYS } from "../constants/queryKeys";
import { cycleProject } from "../lib/selection";
import type { MyTimeTab } from "../types";
import { AppSkeleton, EntityBadge, OptionsSkeleton, ScreenSkeleton, Spinner, StarMark } from "./parts";
import TrackScreen from "./TrackScreen";

// Un seul écran est rendu à la fois : les autres ne sont téléchargés qu'à leur première
// ouverture. « Suivi » reste chargé d'emblée, c'est l'écran d'arrivée. `lazy()` au niveau
// module, évalué une fois → référence stable.
const CalendarScreen = lazy(() => import("./CalendarScreen"));
const ProjectsScreen = lazy(() => import("./ProjectsScreen"));
const ProjectScreen = lazy(() => import("./ProjectScreen"));
const ContextScreen = lazy(() => import("./ContextScreen"));
const ScrumScreen = lazy(() => import("./ScrumScreen"));
const HistoryScreen = lazy(() => import("./HistoryScreen"));
const StatsScreen = lazy(() => import("./StatsScreen"));
// Panneau d'horaire : ouvert depuis une tâche, jamais au premier affichage.
const SlotPicker = lazy(() => import("./SlotPicker"));

/**
 * Client seulement : l'app dépend de `me`, toujours `null` au SSR. Sans ClientOnly, le
 * serveur rendrait l'invitation à se connecter et le navigateur d'un utilisateur connecté
 * l'app → hydration mismatch. Le squelette est le même HTML des deux côtés.
 */
export function MyTimeApp() {
  return <ClientOnly fallback={<AppSkeleton />}>{() => <MyTimeGate />}</ClientOnly>;
}

function MyTimeGate() {
  const t = useT("modules/mytime");
  const { me, loading } = useCocolight();
  const location = useLocation();
  const loginModal = useContext(AuthModalContext);

  if (!loading && !me) {
    // Retour sur MyTime après connexion (`/` en app seule, `/mytime` sur un site) : seulement
    // pour le repli vers la page de connexion.
    const returnState: AuthReturnState = { from: buildReturnTo(location.pathname, location.search) };
    const buttonClass = "mt-gradient mt-glow mt-4 inline-flex rounded-2xl px-5 py-2.5 text-sm font-semibold";
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <div className="mt-glass max-w-sm rounded-3xl p-8 text-center">
          <LogIn className="mx-auto mb-3 size-8 text-primary" />
          <h2 className="text-lg font-semibold">{t("login.title")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{t("login.text")}</p>
          {/* La modale globale, comme toutes les pages du site : on se connecte sur place et
              l'app s'affiche aussitôt (`me` arrive). Elle n'existe que sous `AuthModalProvider`
              (monté par RootLayout) : ailleurs, la page de connexion. */}
          {loginModal ? (
            <button type="button" onClick={() => loginModal.openLogin()} className={buttonClass}>
              {t("login.button")}
            </button>
          ) : (
            <Link to={LOGIN_PATH} state={returnState} className={buttonClass}>
              {t("login.button")}
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <MyTimeProvider>
      <Shell />
    </MyTimeProvider>
  );
}

const SWIPE_MIN = 60;
const SWIPE_MAX_DRIFT = 60;
const SWIPE_MAX_MS = 600;

function Shell() {
  const { tab, detailId, projects, project, setProjectId, slot, openSlot } = useMyTimeContext();
  // Stable : le panneau s'en sert dans son effet (Échap) ; une fonction neuve le relancerait.
  const closeSlot = useCallback(() => openSlot(null), [openSlot]);
  const start = useRef<{ x: number; y: number; at: number } | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), 1200);
    return () => clearTimeout(timer);
  }, [flash]);

  const onTouchStart = (e: TouchEvent) => {
    const touch = e.touches[0];
    start.current = { x: touch.clientX, y: touch.clientY, at: Date.now() };
  };
  const onTouchEnd = (e: TouchEvent) => {
    const from = start.current;
    start.current = null;
    if (!from || Date.now() - from.at > SWIPE_MAX_MS || projects.length < 2) return;
    if (e.target instanceof Element && e.target.closest("input, textarea, select, button, a, [role=button], [data-no-swipe]")) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - from.x;
    const dy = touch.clientY - from.y;
    if (Math.abs(dx) < SWIPE_MIN || Math.abs(dy) > SWIPE_MAX_DRIFT) return;
    const nextProject = cycleProject(projects, project?.id ?? null, dx < 0 ? 1 : -1);
    if (!nextProject) return;
    setProjectId(nextProject.id);
    setFlash(nextProject.name);
  };

  return (
    <div className="mx-auto min-h-[calc(100dvh-var(--mytime-offset,0px))] w-full max-w-md pb-28">
      <TopBar />
      <main onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} className="touch-pan-y px-4 pt-4">
        <Suspense fallback={<ScreenSkeleton />}>{detailId ? <ProjectScreen projectId={detailId} /> : <Screen tab={tab} />}</Suspense>
      </main>
      {flash && (
        <div className="pointer-events-none fixed inset-x-0 top-1/2 z-50 flex -translate-y-1/2 justify-center" aria-live="polite">
          <div className="mt-glass mt-shadow-elevated rounded-2xl px-5 py-3 text-base font-semibold">{flash}</div>
        </div>
      )}
      <BottomNav />
      {slot && (
        <Suspense fallback={null}>
          <SlotPicker key={`${slot.target.actionId}:${slot.target.taskId ?? ""}`} edit={slot} onClose={closeSlot} />
        </Suspense>
      )}
    </div>
  );
}

function Screen({ tab }: { tab: MyTimeTab }) {
  switch (tab) {
    case "calendar":
      return <CalendarScreen />;
    case "projects":
      return <ProjectsScreen />;
    case "context":
      return <ContextScreen />;
    case "scrum":
      return <ScrumScreen />;
    case "history":
      return <HistoryScreen />;
    case "stats":
      return <StatsScreen />;
    default:
      return <TrackScreen />;
  }
}

function TopBar() {
  const t = useT("modules/mytime");
  const { navigate } = useMyTimeContext();
  // Toute requête MyTime en vol (premier chargement, changement de contexte, rafraîchissement
  // après une écriture) : une fine barre sous l'en-tête, visible quel que soit l'écran.
  const fetching = useIsFetching({ queryKey: MYTIME_QUERY_KEYS.ALL_PREFIX() }) > 0;
  return (
    <header
      aria-busy={fetching || undefined}
      className="sticky top-[var(--mytime-offset,0px)] z-30 flex has-[[data-header-open]]:z-50 items-center justify-between gap-2 bg-[color-mix(in_oklab,var(--background)_80%,transparent)] px-4 pb-2 pt-3 backdrop-blur-md"
    >
      {fetching && <span aria-hidden className="mt-loading-bar" />}
      <button type="button" onClick={() => navigate("stats")} title={t("header.toStats")} className="shrink-0 text-sm font-bold transition-transform active:scale-95">
        <span className="mt-text-gradient">My</span> Time
      </button>
      <div className="flex min-w-0 items-center gap-1.5">
        <ContextPicker />
        <SettingsMenu />
      </div>
    </header>
  );
}

/**
 * Réglages du compte, à droite du sélecteur de contexte : qui est connecté et la
 * déconnexion. En app installée (PWA) il n'y a ni en-tête du site ni menu de compte :
 * sans ce bouton, impossible de changer d'utilisateur. La déconnexion passe par
 * `useAuthActions`, la même que le menu de compte du site.
 */
function SettingsMenu() {
  const t = useT("modules/mytime");
  const { name, email, avatarUrl, logout } = useAuthActions();
  const [open, setOpen] = useState(false);
  // Racine `.mytime` qui reçoit la couche de fermeture : lue au clic, pas au rendu.
  const [host, setHost] = useState<Element | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  const toggle = () => {
    setHost(trigger.current?.closest(".mytime") ?? document.body);
    setOpen((v) => !v);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div data-header-open={open || undefined} className="relative shrink-0">
      <button
        ref={trigger}
        type="button"
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("settings.open")}
        title={t("settings.open")}
        className={cn(
          "mt-elevated grid size-8 place-items-center rounded-full text-muted-foreground ring-1 ring-transparent outline-none transition-[transform,color] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-95",
          open && "text-foreground ring-primary/60",
        )}
      >
        <Settings className={cn("size-4 transition-transform duration-300", open && "rotate-90")} />
      </button>

      {/* Clic hors du menu : le ferme. Transparent, contrairement au voile du contexte (un
          si petit menu n'a pas à assombrir la page) ; dans la racine `.mytime` pour la même
          raison : le flou de l'en-tête confinerait un `fixed` à sa boîte. */}
      {open &&
        host &&
        createPortal(<button type="button" tabIndex={-1} aria-label={t("header.close")} onClick={() => setOpen(false)} className="fixed inset-0 z-[45] cursor-default" />, host)}

      {open && (
        <div
          role="menu"
          aria-label={t("settings.title")}
          className="mt-sheet absolute right-0 z-50 mt-2 w-60 origin-top-right overflow-hidden rounded-2xl motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:slide-in-from-top-1"
        >
          <div className="flex items-center gap-3 px-3.5 py-3">
            <EntityBadge name={name ?? "?"} image={avatarUrl} className="size-9 rounded-full text-sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{name ?? t("settings.signedIn")}</p>
              {email && <p className="truncate text-xs text-muted-foreground">{email}</p>}
            </div>
          </div>
          <button
            type="button"
            role="menuitem"
            autoFocus
            onClick={() => {
              setOpen(false);
              logout();
            }}
            className="flex w-full items-center gap-2.5 border-t border-[var(--border)] px-3.5 py-3 text-sm font-medium text-destructive outline-none hover:bg-destructive/10 focus-visible:bg-destructive/10"
          >
            <LogOut className="size-4" /> {t("settings.logout")}
          </button>
        </div>
      )}
    </div>
  );
}

type Level = "organization" | "project" | "milestone";

interface Option {
  id: string | null;
  name: string;
  image?: string | null;
  /** Icône du choix « aucun » (id null) quand elle diffère de celle du niveau. */
  icon?: LucideIcon;
  starred?: boolean;
}

/** Icône d'un choix « aucun » : la sienne, à défaut le globe (« tous »). */
function NoneGlyph({ icon: Icon = Globe, className }: { icon?: LucideIcon; className?: string }) {
  return <Icon className={className} />;
}

/** Au-delà, la liste d'un niveau prend un champ de recherche (comme compact). */
const SEARCH_THRESHOLD = 7;

/**
 * Sélecteur de contexte : un petit bouton qui ouvre la pile Organisation →
 * Projet → Jalon, reprise du fil vertical de compact en mobile — un niveau par
 * ligne, dont le nœud est la pastille même de l'entité choisie, reliées par le
 * fil (pointillé vers un niveau vide). Une ligne se déplie sur ses choix, en
 * place : pas de popover imbriqué.
 *
 * Panneau OPAQUE : l'en-tête qui le contient est déjà flouté (`backdrop-blur`),
 * ce qui empêche tout flou imbriqué — un panneau « verre » y laissait voir la
 * page en transparence. Un voile assombrit la page derrière ; il est rendu dans
 * la racine `.mytime` (portail) parce que le flou de l'en-tête confine aussi
 * les éléments `fixed` à sa boîte.
 */
function ContextPicker() {
  const t = useT("modules/mytime");
  const { orgs, orgsLoading, org, orgLocked, projectLocked, setOrgId, projects, projectsLoading, project, setProjectId, milestones, milestonesLoading, milestone, setMilestoneId, navigate } =
    useMyTimeContext();
  const [open, setOpen] = useState(false);
  const [level, setLevel] = useState<Level | null>(null);
  // Racine `.mytime` qui reçoit le voile : lue au clic, pas au rendu.
  const [host, setHost] = useState<Element | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      setLevel(null);
      trigger.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const show = () => {
    setHost(root.current?.closest(".mytime") ?? document.body);
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    setLevel(null);
    trigger.current?.focus();
  };

  const rows: {
    level: Level;
    current: Option | null;
    options: Option[];
    /** Liste en cours de chargement : fantômes à la place des choix. */
    loading: boolean;
    empty: string;
    pick: (id: string | null) => void;
    clear?: () => void;
  }[] = [];
  // Organisation fixée par le site : pas de ligne à choisir, le sélecteur part des projets.
  if (!orgLocked) {
    rows.push({
      level: "organization",
      current: org ?? { id: null, name: t("header.allContexts") },
      options: [{ id: null, name: t("header.allContexts") }, ...orgs],
      loading: orgsLoading,
      empty: t("header.noOrganization"),
      pick: (id) => setOrgId(id),
    });
  }
  // Les projets sont ceux d'une organisation : leur ligne n'apparaît qu'une fois celle-ci choisie.
  // Projet fixé par le site : pas de ligne non plus, seuls ses jalons restent à choisir.
  if (org && !projectLocked) {
    // « Sans projet » d'abord : les actions posées sur l'organisation elle-même.
    const noProject: Option = { id: null, name: t("header.withoutProject"), icon: Building2 };
    rows.push({
      level: "project",
      current: project ?? noProject,
      options: [noProject, ...projects],
      loading: projectsLoading,
      empty: t("header.noProjectInContext"),
      pick: (id) => setProjectId(id),
    });
  }
  // La ligne Jalon apparaît dès que ses jalons se chargent (puis seulement s'il y en a) :
  // l'utilisateur voit qu'elle arrive au lieu de la voir surgir.
  if (project && (milestonesLoading || milestones.length > 0)) {
    rows.push({
      level: "milestone",
      current: milestone,
      options: [{ id: null, name: t("header.allMilestones") }, ...milestones],
      loading: milestonesLoading,
      empty: t("header.noResult"),
      pick: (id) => setMilestoneId(id),
      clear: milestone ? () => setMilestoneId(null) : undefined,
    });
  }
  // Le bouton dit le niveau le plus fin posé : jalon, sinon projet, sinon organisation.
  const deepestLabel = milestone ? `${project?.name} · ${milestone.name}` : (project?.name ?? org?.name ?? t("header.allContexts"));
  // Ce même niveau, mis en avant sur le fil : c'est lui qui filtre l'écran.
  const deepestIndex = rows.reduce((last, row, i) => (row.current ? i : last), 0);
  const badge = project ? (
    <EntityBadge name={project.name} image={project.image} className="size-6 rounded-full text-[10px]" />
  ) : org ? (
    <EntityBadge name={org.name} image={org.image} className="size-6 rounded-full text-[10px]" />
  ) : (
    <span className="grid size-6 place-items-center rounded-full bg-[var(--mt-surface)]">
      <Globe className="size-3.5" />
    </span>
  );

  // Rien à choisir (projet fixé par le site, sans jalon ouvert) : le contexte s'affiche, sans menu.
  if (rows.length === 0) {
    return (
      <div className="mt-elevated flex min-w-0 items-center gap-1.5 rounded-full py-1 pl-1 pr-2.5 text-xs font-medium">
        {badge}
        <span className="max-w-[9.5rem] truncate">{deepestLabel}</span>
      </div>
    );
  }

  return (
    <div ref={root} data-header-open={open || undefined} className="relative min-w-0">
      <button
        ref={trigger}
        type="button"
        onClick={() => (open ? close() : show())}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={t("header.changeContext")}
        className={cn(
          "mt-elevated flex min-w-0 items-center gap-1.5 rounded-full py-1 pl-1 pr-2.5 text-xs font-medium ring-1 ring-transparent transition-[transform,box-shadow] outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97]",
          open && "ring-primary/60",
        )}
      >
        {badge}
        <span className="max-w-[9.5rem] truncate">{deepestLabel}</span>
        <ChevronDown className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      {open &&
        host &&
        createPortal(<button type="button" tabIndex={-1} aria-label={t("header.close")} onClick={close} className="mt-scrim fixed inset-0 z-[45] cursor-default" />, host)}

      {/* Centré sous l'en-tête plutôt qu'accroché au bouton, que l'engrenage décale vers la
          gauche. `fixed` se place ici dans la boîte de l'en-tête (son flou la rend conteneur). */}
      {open && (
        <div
          role="dialog"
          aria-label={t("header.context")}
          className="mt-sheet fixed inset-x-4 top-full z-50 mx-auto flex max-h-[min(72vh,36rem)] max-w-[22rem] origin-top flex-col overflow-hidden rounded-3xl motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:slide-in-from-top-1"
        >
          <div className="flex items-center justify-between pb-1 pl-4 pr-2 pt-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{t("header.context")}</p>
            <button
              type="button"
              onClick={close}
              aria-label={t("header.close")}
              title={t("header.close")}
              className="grid size-8 place-items-center rounded-full text-muted-foreground outline-none hover:bg-[var(--mt-surface-elevated)] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-4" />
            </button>
          </div>
          <ol className="overflow-y-auto px-3 pb-2">
            {rows.map((row, i) => (
              <LevelRow
                key={row.level}
                level={row.level}
                current={row.current}
                options={row.options}
                loading={row.loading}
                empty={row.empty}
                hasNext={i < rows.length - 1}
                linkedNext={!!row.current && !!rows[i + 1]?.current}
                deepest={i === deepestIndex}
                expanded={level === row.level}
                onToggle={() => setLevel(level === row.level ? null : row.level)}
                onPick={(id) => {
                  row.pick(id);
                  // On descend la pile : l'organisation ouvre ses projets (« Tous les contextes »
                  // n'en a pas : on ferme) ; le projet replie (sa ligne Jalon apparaît une fois
                  // ses jalons chargés) ; le jalon ferme.
                  if (row.level === "organization") {
                    if (id) setLevel("project");
                    else close();
                  }
                  else if (row.level === "project") setLevel(null);
                  else close();
                }}
                onClear={row.clear}
              />
            ))}
          </ol>
          <button
            type="button"
            onClick={() => {
              close();
              navigate("projects");
            }}
            className="flex w-full items-center justify-center gap-2 border-t border-[var(--border)] px-4 py-3 text-xs font-semibold text-primary outline-none hover:bg-[var(--mt-surface-elevated)] focus-visible:bg-[var(--mt-surface-elevated)]"
          >
            <FolderKanban className="size-3.5" /> {t("header.manageProjects")}
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Nœud du fil : la pastille de l'entité choisie (image, sinon initiale), un globe pour
 * « Tous les … », un bâtiment pour « Sans projet », un
 * drapeau pour un jalon ; un emplacement pointillé tant que rien
 * n'est choisi. Le niveau le plus fin posé porte l'anneau citron.
 */
function LevelNode({ level, current, loading, deepest }: { level: Level; current: Option | null; loading: boolean; deepest: boolean }) {
  const Icon = LEVEL_ICONS[level];
  const accent = deepest && "ring-2 ring-primary ring-offset-2 ring-offset-[var(--popover)]";
  if (!current) {
    return (
      <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-dashed border-muted-foreground/50 text-muted-foreground">
        {loading ? <Spinner /> : <Icon className="size-4" />}
      </span>
    );
  }
  if (current.id === null) {
    return (
      <span className={cn("mt-elevated grid size-9 shrink-0 place-items-center rounded-xl text-muted-foreground", accent)}>
        <NoneGlyph icon={current.icon} className="size-4" />
      </span>
    );
  }
  if (level === "milestone") {
    return (
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary", accent)}>
        <Flag className="size-4" />
      </span>
    );
  }
  return <EntityBadge name={current.name} image={current.image ?? null} className={cn("size-9 rounded-xl text-sm", accent)} />;
}

function LevelRow({
  level,
  current,
  options,
  loading,
  empty,
  hasNext,
  linkedNext,
  deepest,
  expanded,
  onToggle,
  onPick,
  onClear,
}: {
  level: Level;
  current: Option | null;
  options: Option[];
  loading: boolean;
  empty: string;
  /** Un niveau suit : le fil descend jusqu'à son nœud. */
  hasNext: boolean;
  /** Ce niveau et le suivant sont posés : fil plein, sinon pointillé. */
  linkedNext: boolean;
  deepest: boolean;
  expanded: boolean;
  onToggle: () => void;
  onPick: (id: string | null) => void;
  onClear?: () => void;
}) {
  const t = useT("modules/mytime");
  const [query, setQuery] = useState("");
  const label = t(`header.levels.${level}`);
  const q = query.trim().toLowerCase();
  const shown = q ? options.filter((o) => o.name.toLowerCase().includes(q)) : options;

  return (
    <li className="relative">
      {/* Fil tiré du bas de CE nœud (8 px de marge + 36 px de nœud) jusqu'au haut du suivant :
          il suit la hauteur de la ligne, même dépliée sur ses choix. */}
      {hasNext && (
        <span
          aria-hidden
          className={cn("absolute -bottom-2 left-[17px] top-11", linkedNext ? "w-0.5 rounded-full bg-primary/70" : "border-l-2 border-dotted border-muted-foreground/40")}
        />
      )}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-label={current ? `${t(`header.change.${level}`)} : ${current.name}` : t(`header.choose.${level}`)}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl py-2 pr-2 text-left outline-none transition-colors hover:bg-[var(--mt-surface-elevated)] focus-visible:ring-2 focus-visible:ring-ring"
        >
          <LevelNode level={level} current={current} loading={loading} deepest={deepest} />
          <span className="min-w-0 flex-1">
            <span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{label}</span>
            {current ? (
              <span className="flex items-center gap-1.5 text-[15px] font-semibold leading-snug">
                <span className="truncate">{current.name}</span>
                {current.starred && <StarMark />}
              </span>
            ) : loading ? (
              <span className="flex items-center gap-1.5 truncate text-sm leading-snug text-muted-foreground">{t(LOADING_KEYS[level])}</span>
            ) : (
              <span className="block truncate text-sm leading-snug text-muted-foreground">{t(`header.choose.${level}`)}</span>
            )}
          </span>
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", expanded && "rotate-180 text-primary")} />
        </button>
        {onClear && (
          <button
            type="button"
            onClick={onClear}
            aria-label={t(`header.clear.${level}`)}
            title={t(`header.clear.${level}`)}
            className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground outline-none hover:bg-[var(--mt-surface-elevated)] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {expanded && (
        // Aligné sur le texte de la ligne (nœud 36 px + 12 px) : les choix se lisent comme sa suite.
        <div className="mb-2 ml-12 rounded-2xl bg-[var(--background)] p-1 ring-1 ring-[var(--border)]">
          {loading ? (
            <OptionsSkeleton count={level === "milestone" ? 3 : 4} badge={level !== "milestone"} label={t(LOADING_KEYS[level])} />
          ) : (
            <>
              {options.length > SEARCH_THRESHOLD && (
                <div className="relative mb-1">
                  <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    autoFocus
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t(`header.search.${level}`)}
                    aria-label={t(`header.search.${level}`)}
                    className="h-10 rounded-xl border-transparent bg-[var(--mt-surface)] pl-8 text-sm"
                  />
                </div>
              )}
              <ul role="listbox" aria-label={label} className="max-h-60 space-y-0.5 overflow-y-auto">
                {shown.length === 0 && <li className="px-3 py-2.5 text-xs text-muted-foreground">{options.length === 0 ? empty : t("header.noResult")}</li>}
                {shown.map((o) => {
                  const selected = o.id === (current?.id ?? null);
                  return (
                    <li key={o.id ?? "all"} role="option" aria-selected={selected}>
                      <button
                        type="button"
                        onClick={() => {
                          setQuery("");
                          if (!selected) onPick(o.id);
                          else onToggle();
                        }}
                        className={cn(
                          "flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-sm outline-none transition-colors hover:bg-[var(--mt-surface-elevated)] focus-visible:ring-2 focus-visible:ring-ring",
                          selected && "bg-primary/10 font-semibold",
                        )}
                      >
                        {o.id === null ? (
                          <NoneGlyph icon={o.icon} className="size-4 shrink-0 text-muted-foreground" />
                        ) : level === "milestone" ? (
                          <Flag className="size-4 shrink-0 text-muted-foreground" />
                        ) : (
                          <EntityBadge name={o.name} image={o.image ?? null} className="size-6 rounded-lg text-[10px]" />
                        )}
                        <span className="min-w-0 flex-1 truncate">{o.name}</span>
                        {o.starred && <StarMark />}
                        {selected && <Check className="size-4 shrink-0 text-primary" strokeWidth={3} />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      )}
    </li>
  );
}

const LEVEL_ICONS = { organization: Building2, project: Folder, milestone: Flag } as const;
const LOADING_KEYS = { organization: "loading.organizations", project: "loading.projects", milestone: "loading.milestones" } as const;

const NAV: { tab: MyTimeTab; icon: typeof Timer }[] = [
  { tab: "track", icon: Timer },
  { tab: "calendar", icon: CalendarDays },
  { tab: "projects", icon: Folder },
  { tab: "context", icon: Users },
  { tab: "scrum", icon: ListChecks },
  { tab: "history", icon: History },
];

function BottomNav() {
  const t = useT("modules/mytime");
  const { tab, detailId, navigate } = useMyTimeContext();
  return (
    <nav aria-label={t("nav.label")} className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
      <div className="mt-glass mt-shadow-elevated mx-auto grid max-w-md grid-cols-6 rounded-3xl">
        {NAV.map(({ tab: target, icon: Icon }) => {
          const active = !detailId && tab === target;
          return (
            <button
              key={target}
              type="button"
              onClick={() => navigate(target)}
              aria-current={active ? "page" : undefined}
              data-active={active}
              className="relative flex min-w-0 flex-col items-center gap-1 py-3 text-[11px] font-medium text-muted-foreground transition-colors data-[active=true]:text-primary"
            >
              <Icon className="size-5" strokeWidth={active ? 2.5 : 2} />
              <span className="max-w-full truncate px-0.5">{t(`nav.${target}`)}</span>
              {active && <span className="mt-gradient mt-glow absolute -top-0.5 h-1 w-8 rounded-full" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
