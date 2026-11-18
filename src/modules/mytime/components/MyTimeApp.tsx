/**
 * Application MyTime : en-tête (sélecteurs d'organisation et de projet),
 * l'écran courant, la barre de navigation du bas. Un glissement horizontal
 * passe au projet suivant / précédent, comme la maquette.
 */
import { useEffect, useRef, useState, type TouchEvent } from "react";
import { Link, useLocation } from "react-router";
import { Building2, Check, ChevronDown, Folder, FolderKanban, Globe, History, ListChecks, LogIn, Timer, Users } from "lucide-react";
import { useCocolight } from "@/hooks/useCocolight";
import { useT } from "@/hooks/useT";
import { buildReturnTo, LOGIN_PATH, type AuthReturnState } from "@/lib/authRedirect";
import { cn } from "@/lib/utils";
import { MyTimeProvider, useMyTimeContext } from "../contexts/MyTimeContext";
import type { MyTimeTab } from "../types";
import { ContextScreen } from "./ContextScreen";
import { HistoryScreen } from "./HistoryScreen";
import { EntityBadge } from "./parts";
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
  return (
    <header className="sticky top-[var(--mytime-offset,0px)] z-30 flex items-center justify-between gap-2 bg-[color-mix(in_oklab,var(--background)_80%,transparent)] px-4 pb-2 pt-3 backdrop-blur-md">
      <button type="button" onClick={() => navigate("stats")} title={t("header.toStats")} className="shrink-0 text-sm font-bold transition-transform active:scale-95">
        <span className="mt-text-gradient">My</span> Time
      </button>
      <div className="flex min-w-0 items-center gap-2">
        <OrgPicker />
        <ProjectPicker />
      </div>
    </header>
  );
}

/** Menu déroulant posé dans la section (pas de portail : il garde le thème MyTime). */
function Dropdown({ trigger, open, setOpen, align = "left", children }: { trigger: React.ReactNode; open: boolean; setOpen: (v: boolean) => void; align?: "left" | "right"; children: React.ReactNode }) {
  const t = useT("modules/mytime");
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);
  return (
    <div className="relative min-w-0">
      {trigger}
      {open && (
        <>
          <button type="button" aria-label={t("header.close")} onClick={() => setOpen(false)} className="fixed inset-0 z-30 cursor-default" />
          <div className={cn("mt-glass mt-shadow-elevated absolute z-40 mt-2 max-h-[60vh] w-64 overflow-y-auto rounded-2xl", align === "right" ? "right-0" : "left-0")}>{children}</div>
        </>
      )}
    </div>
  );
}

function PickerButton({ open, onClick, icon, label, max }: { open: boolean; onClick: () => void; icon: React.ReactNode; label: string; max: string }) {
  return (
    <button type="button" onClick={onClick} aria-expanded={open} className="mt-elevated flex min-w-0 items-center gap-2 rounded-2xl px-3 py-2 text-sm font-medium transition-transform active:scale-[0.98]">
      {icon}
      <span className={cn("truncate", max)}>{label}</span>
      <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
    </button>
  );
}

function MenuItem({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" role="menuitemradio" aria-checked={selected} onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-[var(--mt-surface-elevated)]">
      {children}
      {selected && <Check className="size-4 shrink-0 text-primary" />}
    </button>
  );
}

function OrgPicker() {
  const t = useT("modules/mytime");
  const { orgs, org, setOrgId } = useMyTimeContext();
  const [open, setOpen] = useState(false);
  const pick = (id: string | null) => {
    setOrgId(id);
    setOpen(false);
  };
  return (
    <Dropdown
      open={open}
      setOpen={setOpen}
      trigger={
        <PickerButton
          open={open}
          onClick={() => setOpen(!open)}
          icon={org ? <EntityBadge name={org.name} image={org.image} className="size-5 rounded-md text-[10px]" /> : <Globe className="size-4 shrink-0" />}
          label={org?.name ?? t("header.allContexts")}
          max="max-w-[110px]"
        />
      }
    >
      <div role="menu">
        <MenuItem selected={!org} onClick={() => pick(null)}>
          <Globe className="size-4 text-muted-foreground" />
          <span className="flex-1 text-sm font-medium">{t("header.allContexts")}</span>
        </MenuItem>
        <div className="border-t" />
        {orgs.length === 0 && <p className="px-4 py-3 text-xs text-muted-foreground">{t("header.noOrganization")}</p>}
        {orgs.map((o) => (
          <MenuItem key={o.id} selected={o.id === org?.id} onClick={() => pick(o.id)}>
            <EntityBadge name={o.name} image={o.image} className="size-7 rounded-lg text-xs" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{o.name}</p>
              <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <Building2 className="size-3" /> {t("header.organization")}
              </p>
            </div>
          </MenuItem>
        ))}
      </div>
    </Dropdown>
  );
}

function ProjectPicker() {
  const t = useT("modules/mytime");
  const { projects, project, setProjectId, navigate } = useMyTimeContext();
  const [open, setOpen] = useState(false);
  return (
    <Dropdown
      open={open}
      setOpen={setOpen}
      align="right"
      trigger={
        <PickerButton
          open={open}
          onClick={() => setOpen(!open)}
          icon={project ? <EntityBadge name={project.name} image={project.image} className="size-5 rounded-md text-[10px]" /> : <Folder className="size-4 shrink-0" />}
          label={project?.name ?? t("header.noProject")}
          max="max-w-[90px]"
        />
      }
    >
      <div role="menu">
        {projects.length === 0 && <p className="px-4 py-3 text-xs text-muted-foreground">{t("header.noProjectInContext")}</p>}
        {projects.map((p) => (
          <MenuItem
            key={p.id}
            selected={p.id === project?.id}
            onClick={() => {
              setProjectId(p.id);
              setOpen(false);
            }}
          >
            <EntityBadge name={p.name} image={p.image} className="size-8 rounded-xl text-sm" />
            <span className="flex-1 truncate text-sm font-medium">{p.name}</span>
          </MenuItem>
        ))}
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            navigate("projects");
          }}
          className="flex w-full items-center justify-center gap-2 border-t px-4 py-3 text-xs font-medium text-primary hover:bg-[var(--mt-surface-elevated)]"
        >
          <FolderKanban className="size-3.5" /> {t("header.manageProjects")}
        </button>
      </div>
    </Dropdown>
  );
}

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
