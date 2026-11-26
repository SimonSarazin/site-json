/**
 * Sélection de MyTime : l'organisation (« contexte », null = toutes), le
 * projet courant et l'un de ses jalons (null = tous), l'écran affiché. Les
 * projets ne se proposent qu'une organisation choisie : ce sont les siens. Projet
 * null : toutes les actions sous « Tous les contextes », celles posées sur
 * l'organisation même (hors projet) sinon. Chaque visite s'ouvre sur « Tous les
 * contextes » sans projet : tout ce que l'utilisateur a d'ouvert, d'où qu'il
 * vienne, puis il resserre. L'organisation du site reste en tête de liste.
 */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useCocolight } from "@/hooks/useCocolight";
import { getServerData } from "@/modules/cagnotte/utils/dataTransform";
import { useMyOrganizations, useOrgDashboard, useProjectMilestones } from "../hooks/useMyTime";
import { favoriteIds, starredFirst } from "../lib/favorites";
import { toOrg, withSiteOrg } from "../lib/selection";
import type { CompactSlot } from "@/modules/compact/types";
import type { MyTimeMilestone, MyTimeOrg, MyTimeProject, MyTimeSlotTarget, MyTimeTab } from "../types";

interface MyTimeContextValue {
  orgs: MyTimeOrg[];
  orgsLoading: boolean;
  org: MyTimeOrg | null;
  setOrgId: (id: string | null) => void;
  /** Projets de l'organisation choisie ; aucun sous « Tous les contextes ». */
  projects: MyTimeProject[];
  projectsLoading: boolean;
  /** Projet choisi ; null : toutes les actions sans organisation, celles de l'organisation hors projet sinon. */
  project: MyTimeProject | null;
  setProjectId: (id: string | null) => void;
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
  /** Panneau d'horaire ouvert sur cette tâche, avec son créneau actuel ; null : fermé. */
  slot: MyTimeSlotEdit | null;
  openSlot: (slot: MyTimeSlotEdit | null) => void;
}

export interface MyTimeSlotEdit {
  target: MyTimeSlotTarget;
  placement: CompactSlot | null;
}

const MyTimeContext = createContext<MyTimeContextValue | null>(null);

export function useMyTimeContext() {
  const value = useContext(MyTimeContext);
  if (!value) throw new Error("useMyTimeContext must be used within MyTimeProvider");
  return value;
}

export function MyTimeProvider({ children }: { children: ReactNode }) {
  const { contextId, contextType, entity, me } = useCocolight();
  const orgsQuery = useMyOrganizations();

  // L'organisation du site, connue dès le chargement (entité du site) : en tête de liste,
  // même si `getOrganizations` ne la renvoie pas (super admin, pagination).
  const siteOrg = useMemo<MyTimeOrg | null>(() => {
    if (contextType !== "organizations" || !contextId) return null;
    return toOrg(entity, contextId);
  }, [contextType, contextId, entity]);
  // Les étoilés en tête de chaque liste, signalés par l'étoile ; l'ordre reçu est gardé.
  const favorites = useMemo(() => {
    const person = getServerData(me);
    return { organizations: favoriteIds(person, "organizations"), projects: favoriteIds(person, "projects") };
  }, [me]);
  const orgs = useMemo(
    () => starredFirst(withSiteOrg(orgsQuery.data ?? [], siteOrg).map((o) => ({ ...o, starred: favorites.organizations.has(o.id) }))),
    [orgsQuery.data, siteOrg, favorites],
  );

  const [orgChoice, setOrgChoice] = useState<string | null>(null);
  const [projectChoice, setProjectChoice] = useState<string | null>(null);
  const [milestoneChoice, setMilestoneChoice] = useState<string | null>(null);
  const [tab, setTab] = useState<MyTimeTab>("track");
  const [detailId, setDetailId] = useState<string | null>(null);
  // Rendu par la coquille (MyTimeApp), hors des cartes : leur verre (`backdrop-filter`)
  // enfermerait un panneau `fixed` dans leur boîte.
  const [slot, setSlot] = useState<MyTimeSlotEdit | null>(null);

  const org = useMemo(() => orgs.find((o) => o.id === orgChoice) ?? null, [orgChoice, orgs]);

  const dashboard = useOrgDashboard(org?.id ?? null);

  // Sans l'organisation elle-même, que compact liste parmi ses projets : ses actions sont
  // celles de « Sans projet » (`project` null), pas un projet de plus.
  const projects = useMemo<MyTimeProject[]>(() => {
    if (!org) return [];
    const all = (dashboard.data?.projects ?? []).map((p) => ({ id: p.id, type: p.type, name: p.name, image: p.image, starred: p.isFavorite || favorites.projects.has(p.id) }));
    return starredFirst(all.filter((p) => p.type !== "organizations"));
  }, [org, dashboard.data, favorites]);

  const project = projects.find((p) => p.id === projectChoice) ?? null;

  const milestonesQuery = useProjectMilestones(org?.id ?? null, project);
  const milestones = useMemo(() => (project ? (milestonesQuery.data ?? []) : []), [project, milestonesQuery.data]);
  const milestone = milestones.find((m) => m.id === milestoneChoice) ?? null;

  const scope = useMemo(() => (org ? new Set([org.id, ...projects.map((p) => p.id)]) : null), [org, projects]);

  // Changer d'organisation revient à « Sans projet » : un projet ne vaut que dans la sienne.
  const setOrgId = useCallback((id: string | null) => {
    setOrgChoice(id);
    setProjectChoice(null);
    setMilestoneChoice(null);
  }, []);

  // Changer de projet revient à « tous les jalons » : un jalon ne vaut que dans son projet.
  const setProjectId = useCallback((id: string | null) => {
    setProjectChoice(id);
    setMilestoneChoice(null);
  }, []);

  const setMilestoneId = useCallback((id: string | null) => setMilestoneChoice(id), []);

  const navigate = useCallback((next: MyTimeTab) => {
    setDetailId(null);
    setSlot(null);
    setTab(next);
    window.scrollTo({ top: 0 });
  }, []);

  const openProject = useCallback((id: string | null) => {
    setDetailId(id);
    window.scrollTo({ top: 0 });
  }, []);

  const orgsLoading = orgsQuery.isLoading;
  const projectsLoading = !!org && dashboard.isLoading;
  const milestonesLoading = milestonesQuery.isLoading;
  // Référence stable : tous les écrans lisent ce contexte, un objet neuf à chaque rendu du
  // provider les ferait tous re-rendre.
  const value = useMemo<MyTimeContextValue>(
    () => ({
      orgs,
      orgsLoading,
      org,
      setOrgId,
      projects,
      projectsLoading,
      project,
      setProjectId,
      milestones,
      milestonesLoading,
      milestone,
      setMilestoneId,
      scope,
      tab,
      detailId,
      navigate,
      openProject,
      slot,
      openSlot: setSlot,
    }),
    [orgs, orgsLoading, org, setOrgId, projects, projectsLoading, project, setProjectId, milestones, milestonesLoading, milestone, setMilestoneId, scope, tab, detailId, navigate, openProject, slot],
  );

  return <MyTimeContext.Provider value={value}>{children}</MyTimeContext.Provider>;
}
