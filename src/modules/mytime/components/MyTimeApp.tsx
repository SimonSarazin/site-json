/**
 * Application MyTime : en-tête (sélecteurs d'organisation et de projet),
 * l'écran courant, la barre de navigation du bas. Un glissement horizontal
 * passe au projet suivant / précédent, comme la maquette.
 */
import { useEffect, useRef, useState, type TouchEvent } from "react";
import { useIsFetching } from "@tanstack/react-query";
import { Link, useLocation } from "react-router";
import { Building2, Check, ChevronDown, Flag, Folder, FolderKanban, Globe, History, ListChecks, LogIn, Timer, Users, X } from "lucide-react";
import { useCocolight } from "@/hooks/useCocolight";
import { useT } from "@/hooks/useT";
import { buildReturnTo, LOGIN_PATH, type AuthReturnState } from "@/lib/authRedirect";
import { cn } from "@/lib/utils";
import { MyTimeProvider, useMyTimeContext } from "../contexts/MyTimeContext";
import { MYTIME_KEY } from "../hooks/useMyTime";
import type { MyTimeTab } from "../types";
import { ContextScreen } from "./ContextScreen";
import { HistoryScreen } from "./HistoryScreen";
import { EntityBadge, OptionsSkeleton, Spinner } from "./parts";
import { ProjectScreen, ProjectsScreen } from "./ProjectsScreen";
import { ScrumScreen } from "./ScrumScreen";
import { StatsScreen } from "./StatsScreen";
import { TrackScreen } from "./TrackScreen";

export function MyTimeApp() {
  const t = useT("modules/mytime");
  const { me, loading } = useCocolight();
  const location = useLocation();

  if (!loading && !me) {
    // Retour sur MyTime après connexion (`/` en app seule, `/mytime` sur un site).
    const returnState: AuthReturnState = { from: buildReturnTo(location.pathname, location.search) };
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <div className="mt-glass max-w-sm rounded-3xl p-8 text-center">
          <LogIn className="mx-auto mb-3 size-8 text-primary" />
          <h2 className="text-lg font-semibold">{t("login.title")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{t("login.text")}</p>
          <Link to={LOGIN_PATH} state={returnState} className="mt-gradient mt-glow mt-4 inline-flex rounded-2xl px-5 py-2.5 text-sm font-semibold">
            {t("login.button")}
          </Link>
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
  const { tab, detailId, projects, project, setProjectId } = useMyTimeContext();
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
    if ((e.target as HTMLElement | null)?.closest("input, textarea, select, button, a, [role=button], [data-no-swipe]")) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - from.x;
    const dy = touch.clientY - from.y;
    if (Math.abs(dx) < SWIPE_MIN || Math.abs(dy) > SWIPE_MAX_DRIFT) return;
    const index = Math.max(0, projects.findIndex((p) => p.id === project?.id));
    const nextProject = projects[(index + (dx < 0 ? 1 : -1) + projects.length) % projects.length];
    setProjectId(nextProject.id);
    setFlash(nextProject.name);
  };

  return (
    <div className="mx-auto min-h-[calc(100dvh-var(--mytime-offset,0px))] w-full max-w-md pb-28">
      <TopBar />
      <main onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} className="touch-pan-y px-4 pt-4">
        {detailId ? <ProjectScreen projectId={detailId} /> : <Screen tab={tab} />}
      </main>
      {flash && (
        <div className="pointer-events-none fixed inset-x-0 top-1/2 z-50 flex -translate-y-1/2 justify-center" aria-live="polite">
          <div className="mt-glass mt-shadow-elevated rounded-2xl px-5 py-3 text-base font-semibold">{flash}</div>
        </div>
      )}
      <BottomNav />
    </div>
  );
}

function Screen({ tab }: { tab: MyTimeTab }) {
  switch (tab) {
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
  const fetching = useIsFetching({ queryKey: [MYTIME_KEY] }) > 0;
  return (
    <header
      aria-busy={fetching || undefined}
      className="sticky top-[var(--mytime-offset,0px)] z-30 flex items-center justify-between gap-2 bg-[color-mix(in_oklab,var(--background)_80%,transparent)] px-4 pb-2 pt-3 backdrop-blur-md"
    >
      {fetching && <span aria-hidden className="mt-loading-bar" />}
      <button type="button" onClick={() => navigate("stats")} title={t("header.toStats")} className="shrink-0 text-sm font-bold transition-transform active:scale-95">
        <span className="mt-text-gradient">My</span> Time
      </button>
      <ContextPicker />
    </header>
  );
}

type Level = "organization" | "project" | "milestone";

interface Option {
  id: string | null;
  name: string;
  image?: string | null;
}

/** Au-delà, la liste d'un niveau prend un champ de recherche (comme compact). */
const SEARCH_THRESHOLD = 7;

/**
 * Sélecteur de contexte : un petit bouton qui ouvre la pile Organisation →
 * Projet → Jalon, reprise du fil vertical de compact en mobile — un niveau par
 * ligne, étiqueté, les nœuds reliés par le fil (pointillé vers un niveau vide).
 * Une ligne se déplie sur ses choix, en place : pas de popover imbriqué, et pas
 * de portail, pour garder le thème MyTime.
 */
function ContextPicker() {
  const t = useT("modules/mytime");
  const { orgs, orgsLoading, org, setOrgId, projects, projectsLoading, project, setProjectId, milestones, milestonesLoading, milestone, setMilestoneId, navigate } =
    useMyTimeContext();
  const [open, setOpen] = useState(false);
  const [level, setLevel] = useState<Level | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const close = () => {
    setOpen(false);
    setLevel(null);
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
  }[] = [
    {
      level: "organization",
      current: org ?? { id: null, name: t("header.allContexts") },
      options: [{ id: null, name: t("header.allContexts") }, ...orgs],
      loading: orgsLoading,
      empty: t("header.noOrganization"),
      pick: (id) => setOrgId(id),
    },
    {
      level: "project",
      current: project,
      options: projects,
      loading: projectsLoading,
      empty: t("header.noProjectInContext"),
      pick: (id) => id && setProjectId(id),
    },
  ];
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
  // Pas encore de projet parce que la liste charge : le bouton l'annonce au lieu d'un nom vide.
  const waiting = !project && projectsLoading;

  // Le bouton dit le niveau le plus fin posé : jalon, sinon projet, sinon organisation.
  const deepest = milestone ? `${project?.name} · ${milestone.name}` : (project?.name ?? org?.name ?? t("header.allContexts"));

  return (
    <div className="relative min-w-0">
      <button
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={t("header.changeContext")}
        className="mt-elevated flex min-w-0 items-center gap-1.5 rounded-full py-1 pl-1 pr-2.5 text-xs font-medium transition-transform active:scale-[0.97]"
      >
        {waiting ? (
          <span className="grid size-6 place-items-center rounded-full bg-[var(--mt-surface)]">
            <Spinner />
          </span>
        ) : project ? (
          <EntityBadge name={project.name} image={project.image} className="size-6 rounded-full text-[10px]" />
        ) : org ? (
          <EntityBadge name={org.name} image={org.image} className="size-6 rounded-full text-[10px]" />
        ) : (
          <span className="grid size-6 place-items-center rounded-full bg-[var(--mt-surface)]">
            <Globe className="size-3.5" />
          </span>
        )}
        <span className={cn("max-w-[9.5rem] truncate", waiting && "text-muted-foreground")}>{waiting ? t("loading.projects") : deepest}</span>
        <ChevronDown className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <>
          <button type="button" aria-label={t("header.close")} onClick={close} className="fixed inset-0 z-30 cursor-default" />
          <div
            role="dialog"
            aria-label={t("header.context")}
            className="mt-glass mt-shadow-elevated absolute right-0 z-40 mt-2 flex max-h-[70vh] w-[min(20rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl"
          >
            <p className="px-4 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{t("header.context")}</p>
            <ol className="overflow-y-auto px-2 pb-2">
              {rows.map((row, i) => {
                const filled = !!row.current;
                const linkedNext = filled && !!rows[i + 1]?.current;
                const last = i === rows.length - 1 || !rows[i + 1]?.current;
                return (
                  <li key={row.level} className="relative pl-6">
                    {/* Fil vers le nœud suivant, tiré de CE nœud (centre à 22 px) jusqu'au centre du
                        suivant : il suit la hauteur de la ligne, même dépliée sur ses choix. */}
                    {i < rows.length - 1 && (
                      <span
                        aria-hidden
                        className={cn("absolute -bottom-[22px] left-[11px] top-[22px]", linkedNext ? "w-0.5 bg-primary" : "border-l border-dashed border-muted-foreground/50")}
                      />
                    )}
                    <span
                      aria-hidden
                      className={cn(
                        "absolute left-[7px] top-[17px] z-10 size-2.5 rounded-full",
                        filled ? cn("bg-primary", last && "ring-4 ring-primary/20") : "border border-dashed border-muted-foreground/70 bg-[var(--mt-surface)]",
                      )}
                    />
                    <LevelRow
                      level={row.level}
                      current={row.current}
                      options={row.options}
                      loading={row.loading}
                      empty={row.empty}
                      expanded={level === row.level}
                      onToggle={() => setLevel(level === row.level ? null : row.level)}
                      onPick={(id) => {
                        row.pick(id);
                        // On descend la pile : l'organisation ouvre les projets ; le projet replie
                        // (sa ligne Jalon apparaît une fois ses jalons chargés) ; le jalon ferme.
                        if (row.level === "organization") setLevel("project");
                        else if (row.level === "project") setLevel(null);
                        else close();
                      }}
                      onClear={row.clear}
                    />
                  </li>
                );
              })}
            </ol>
            <button
              type="button"
              onClick={() => {
                close();
                navigate("projects");
              }}
              className="flex w-full items-center justify-center gap-2 border-t px-4 py-2.5 text-xs font-medium text-primary hover:bg-[var(--mt-surface-elevated)]"
            >
              <FolderKanban className="size-3.5" /> {t("header.manageProjects")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function LevelRow({
  level,
  current,
  options,
  loading,
  empty,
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
  const Icon = LEVEL_ICONS[level];

  return (
    <div>
      <div className="flex min-h-11 items-center gap-1">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-label={current ? `${t(`header.change.${level}`)} : ${current.name}` : t(`header.choose.${level}`)}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-xl px-2 py-2 text-left text-sm hover:bg-[var(--mt-surface-elevated)]"
        >
          <span className="w-[5.25rem] shrink-0 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{label}</span>
          {current ? (
            <span className="min-w-0 flex-1 truncate font-medium">{current.name}</span>
          ) : loading ? (
            <span className="flex min-w-0 flex-1 items-center gap-1.5 truncate text-muted-foreground">
              <Spinner /> {t(LOADING_KEYS[level])}
            </span>
          ) : (
            <span className="flex min-w-0 flex-1 items-center gap-1.5 truncate text-muted-foreground">
              <Icon className="size-3.5 shrink-0" /> {t(`header.choose.${level}`)}
            </span>
          )}
          <ChevronDown className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform", expanded && "rotate-180")} />
        </button>
        {onClear && (
          <button
            type="button"
            onClick={onClear}
            aria-label={t(`header.clear.${level}`)}
            title={t(`header.clear.${level}`)}
            className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-[var(--mt-surface-elevated)] hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      {expanded && (
        <div className="mb-1 ml-1 rounded-xl bg-[var(--mt-surface)] p-1">
          {loading ? (
            <OptionsSkeleton count={level === "milestone" ? 3 : 4} badge={level !== "milestone"} label={t(LOADING_KEYS[level])} />
          ) : (
            <>
              {options.length > SEARCH_THRESHOLD && (
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t(`header.search.${level}`)}
                  className="mb-1 w-full rounded-lg bg-transparent px-2.5 py-2 text-sm outline-none placeholder:text-muted-foreground"
                />
              )}
              <ul role="listbox" aria-label={label} className="max-h-60 overflow-y-auto">
                {shown.length === 0 && <li className="px-2.5 py-2 text-xs text-muted-foreground">{options.length === 0 ? empty : t("header.noResult")}</li>}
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
                        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-[var(--mt-surface-elevated)]"
                      >
                        {o.id === null ? (
                          <Globe className="size-4 shrink-0 text-muted-foreground" />
                        ) : level === "milestone" ? (
                          <Flag className="size-4 shrink-0 text-muted-foreground" />
                        ) : (
                          <EntityBadge name={o.name} image={o.image ?? null} className="size-6 rounded-lg text-[10px]" />
                        )}
                        <span className="min-w-0 flex-1 truncate">{o.name}</span>
                        {selected && <Check className="size-4 shrink-0 text-primary" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}

const LEVEL_ICONS = { organization: Building2, project: Folder, milestone: Flag } as const;
const LOADING_KEYS = { organization: "loading.organizations", project: "loading.projects", milestone: "loading.milestones" } as const;

const NAV: { tab: MyTimeTab; icon: typeof Timer }[] = [
  { tab: "track", icon: Timer },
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
      <div className="mt-glass mt-shadow-elevated mx-auto grid max-w-md grid-cols-5 rounded-3xl">
        {NAV.map(({ tab: target, icon: Icon }) => {
          const active = !detailId && tab === target;
          return (
            <button
              key={target}
              type="button"
              onClick={() => navigate(target)}
              aria-current={active ? "page" : undefined}
              data-active={active}
              className="relative flex flex-col items-center gap-1 py-3 text-xs font-medium text-muted-foreground transition-colors data-[active=true]:text-primary"
            >
              <Icon className="size-5" strokeWidth={active ? 2.5 : 2} />
              <span>{t(`nav.${target}`)}</span>
              {active && <span className="mt-gradient mt-glow absolute -top-0.5 h-1 w-8 rounded-full" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
