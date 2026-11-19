/**
 * Sélection de MyTime : l'organisation (« contexte », null = toutes), le
 * projet courant et l'un de ses jalons (null = tous), l'écran affiché. Chaque
 * visite s'ouvre sur l'organisation du site (Open Atlas sur open-atlas) ; seuls
 * le projet et son jalon sont mémorisés dans ce navigateur (simple confort,
 * relu avec prudence).
 */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useCocolight } from "@/hooks/useCocolight";
import { useHydrated } from "@/hooks/useHydrated";
import { getServerData } from "@/modules/cagnotte/utils/dataTransform";
import { useMyActions, useMyOrganizations, useMyProjectHours, useOrgDashboard, useProjectMilestones } from "../hooks/useMyTime";
import type { MyTimeMilestone, MyTimeOrg, MyTimeProject, MyTimeTab } from "../types";

const STORAGE_KEY = "mytime:selection";

interface Stored {
  projectId?: string | null;
  /** Jalon choisi DANS `projectId` ; ignoré pour un autre projet. */
  milestoneId?: string | null;
}

function readStored(): Stored {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Stored) : {};
  } catch {
    return {};
  }
}

function writeStored(value: Stored) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Stockage indisponible (navigation privée…) : la sélection n'est pas retenue.
  }
}

interface MyTimeContextValue {
  orgs: MyTimeOrg[];
  orgsLoading: boolean;
  org: MyTimeOrg | null;
  setOrgId: (id: string | null) => void;
  /** Projets du contexte : ceux de l'organisation, ou tous ceux où l'utilisateur a travaillé. */
  projects: MyTimeProject[];
  projectsLoading: boolean;
  project: MyTimeProject | null;
  setProjectId: (id: string) => void;
  /** Jalons non clos du projet actif (vide sans projet ou sans jalon). */
  milestones: MyTimeMilestone[];
  milestonesLoading: boolean;
  /** Jalon choisi dans le projet actif ; null : tous. */
  milestone: MyTimeMilestone | null;
  setMilestoneId: (id: string | null) => void;
  /** Parents admis dans le contexte (organisation et ses projets) ; null : tous. */
  scope: Set<string> | null;
  tab: MyTimeTab;
  /** Fiche projet ouverte par-dessus l'écran courant. */
  detailId: string | null;
  navigate: (tab: MyTimeTab) => void;
  openProject: (id: string | null) => void;
}

const MyTimeContext = createContext<MyTimeContextValue | null>(null);

export function useMyTimeContext() {
  const value = useContext(MyTimeContext);
  if (!value) throw new Error("useMyTimeContext must be used within MyTimeProvider");
  return value;
}

export function MyTimeProvider({ children }: { children: ReactNode }) {
  const { contextId, contextType, entity } = useCocolight();
  const orgsQuery = useMyOrganizations();

  // L'organisation du site, connue dès le chargement (entité du site) : en tête de liste et
  // choisie par défaut, même si `getOrganizations` ne la renvoie pas (super admin, pagination).
  const siteOrg = useMemo<MyTimeOrg | null>(() => {
    if (contextType !== "organizations" || !contextId) return null;
    const data = getServerData(entity);
    const raw = (entity ?? {}) as unknown as Record<string, unknown>;
    return { id: contextId, name: String(raw.name ?? data.name ?? ""), image: String(raw.profilThumbImageUrl ?? data.profilThumbImageUrl ?? "") || null };
  }, [contextType, contextId, entity]);
  const orgs = useMemo(() => {
    const list = orgsQuery.data ?? [];
    if (!siteOrg) return list;
    const listed = list.find((o) => o.id === siteOrg.id);
    return [{ ...siteOrg, name: siteOrg.name || listed?.name || "", image: siteOrg.image ?? listed?.image ?? null }, ...list.filter((o) => o.id !== siteOrg.id)];
  }, [orgsQuery.data, siteOrg]);

  // `undefined` : rien choisi dans cette visite — l'organisation du site ; le projet retenu
  // par le navigateur (lu une fois hydraté).
  const hydrated = useHydrated();
  const stored = useMemo<Stored>(() => (hydrated ? readStored() : {}), [hydrated]);
  const [orgChoice, setOrgChoice] = useState<string | null | undefined>(undefined);
  const [projectPick, setProjectChoice] = useState<string | null | undefined>(undefined);
  const projectChoice = projectPick !== undefined ? projectPick : (stored.projectId ?? null);
  // Jalon : retenu avec SON projet ; changer de projet revient à « tous les jalons ».
  const [milestonePick, setMilestonePick] = useState<{ projectId: string; milestoneId: string | null } | undefined>(undefined);
  const [tab, setTab] = useState<MyTimeTab>("track");
  const [detailId, setDetailId] = useState<string | null>(null);

  const org = useMemo(() => {
    const id = orgChoice === undefined ? (siteOrg?.id ?? null) : orgChoice;
    return orgs.find((o) => o.id === id) ?? null;
  }, [orgChoice, siteOrg, orgs]);

  const dashboard = useOrgDashboard(org?.id ?? null);
  const actions = useMyActions("all");
  const hours = useMyProjectHours();

  const projects = useMemo<MyTimeProject[]>(() => {
    if (org) {
      return (dashboard.data?.projects ?? []).map((p) => ({ id: p.id, type: p.type, name: p.name, image: p.image }));
    }
    // Toutes organisations : les projets où l'utilisateur a des actions ouvertes ou des heures.
    const all = new Map<string, MyTimeProject>();
    for (const a of actions.data ?? []) {
      if (!all.has(a.parentId)) all.set(a.parentId, { id: a.parentId, type: a.parentType, name: a.parentName, image: null });
    }
    for (const h of hours.data ?? []) {
      const known = all.get(h.id);
      all.set(h.id, { id: h.id, type: known?.type ?? "projects", name: h.name || known?.name || "", image: h.image });
    }
    return [...all.values()].filter((p) => p.id).sort((a, b) => a.name.localeCompare(b.name));
  }, [org, dashboard.data, actions.data, hours.data]);

  const project = projects.find((p) => p.id === projectChoice) ?? projects[0] ?? null;

  const milestonesQuery = useProjectMilestones(org?.id ?? null, project);
  const milestones = useMemo(() => (project ? (milestonesQuery.data ?? []) : []), [project, milestonesQuery.data]);
  const milestoneChoice = milestonePick ?? (stored.projectId ? { projectId: stored.projectId, milestoneId: stored.milestoneId ?? null } : undefined);
  const milestone = (project && milestoneChoice?.projectId === project.id && milestones.find((m) => m.id === milestoneChoice.milestoneId)) || null;

  const scope = useMemo(() => (org ? new Set([org.id, ...projects.map((p) => p.id)]) : null), [org, projects]);

  const setOrgId = useCallback((id: string | null) => setOrgChoice(id), []);

  const setProjectId = useCallback((id: string) => {
    setProjectChoice(id);
    setMilestonePick({ projectId: id, milestoneId: null });
    writeStored({ projectId: id, milestoneId: null });
  }, []);

  const projectId = project?.id ?? null;
  const setMilestoneId = useCallback(
    (id: string | null) => {
      if (!projectId) return;
      setProjectChoice(projectId);
      setMilestonePick({ projectId, milestoneId: id });
      writeStored({ projectId, milestoneId: id });
    },
    [projectId],
  );

  const navigate = useCallback((next: MyTimeTab) => {
    setDetailId(null);
    setTab(next);
    window.scrollTo({ top: 0 });
  }, []);

  const openProject = useCallback((id: string | null) => {
    setDetailId(id);
    window.scrollTo({ top: 0 });
  }, []);

  const value: MyTimeContextValue = {
    orgs,
    orgsLoading: orgsQuery.isLoading,
    org,
    setOrgId,
    projects,
    projectsLoading: org ? dashboard.isLoading : actions.isLoading || hours.isLoading,
    project,
    setProjectId,
    milestones,
    milestonesLoading: milestonesQuery.isLoading,
    milestone,
    setMilestoneId,
    scope,
    tab,
    detailId,
    navigate,
    openProject,
  };

  return <MyTimeContext.Provider value={value}>{children}</MyTimeContext.Provider>;
}
