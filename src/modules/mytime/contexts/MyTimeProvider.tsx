/**
 * Sélection de MyTime : l'organisation (« contexte », null = toutes), le
 * projet courant et l'un de ses jalons (null = tous), l'écran affiché. Les
 * projets ne se proposent qu'une organisation choisie : ce sont les siens. Projet
 * null : toutes les actions sous « Tous les contextes », celles posées sur
 * l'organisation même (hors projet) sinon.
 *
 * Trois cas selon le site qui porte la section :
 * - site d'une organisation (entité porteuse `organizations`) : MyTime est CENTRÉ sur elle,
 *   et seulement elle, pour ses membres. Pas de « Tous les contextes », pas d'autre
 *   organisation. Un connecté qui n'en est pas membre retrouve « Tous les contextes » : compact
 *   lui refuserait tout dans cette organisation ;
 * - site d'un projet (entité porteuse `projects`) : centré sur ce projet seul. Son organisation
 *   parente (`serverData.parent`) reste le contexte (écritures compact, écran Contexte) si
 *   l'utilisateur en est membre — compact refuse un non-membre ; sinon le contexte est le
 *   projet lui-même. Ni ses autres projets ni ses actions hors projet ne sont montrés ;
 * - app seule (`carrier: false`) ou autre entité : chaque visite s'ouvre sur « Tous les
 *   contextes » sans projet, tout ce que l'utilisateur a d'ouvert, puis il resserre.
 * La liste des organisations du membre est lue partout sauf sur le site d'un projet porté par
 * une personne : sur un site d'organisation ou de projet, pour savoir s'il est membre.
 */
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useCocolight } from "@/hooks/useCocolight";
import { getServerData } from "@/modules/cagnotte/utils/dataTransform";
import { useContextDashboard, useMyOrganizations, useProjectMilestones } from "../hooks/useMyTime";
import { favoriteIds, starredFirst } from "../lib/favorites";
import { parentOrgOf, toOrg, toProject } from "../lib/selection";
import type { MyTimeOrg, MyTimeProject, MyTimeTab } from "../types";
import { MyTimeContext, type MyTimeContextValue, type MyTimeSlotEdit } from "./MyTimeContext";

export function MyTimeProvider({ children }: { children: ReactNode }) {
  const { contextId, contextType, entity, me } = useCocolight();

  // L'entité du site, connue dès le chargement : une organisation ou un projet y fixe MyTime.
  const siteProject = useMemo<MyTimeProject | null>(
    () => (contextType === "projects" && contextId ? toProject(entity, contextId) : null),
    [contextType, contextId, entity],
  );
  const carrierOrg = useMemo<MyTimeOrg | null>(
    () => (contextType === "organizations" && contextId ? toOrg(entity, contextId) : null),
    [contextType, contextId, entity],
  );
  const parentOrg = useMemo(() => (siteProject ? parentOrgOf(entity) : null), [siteProject, entity]);
  const projectLocked = siteProject !== null;
  // Site d'un projet : la liste ne sert qu'à savoir si l'utilisateur est membre de l'organisation parente.
  const orgsQuery = useMyOrganizations({ enabled: !projectLocked || parentOrg !== null });
  const memberOf = (org: MyTimeOrg) => (orgsQuery.data ?? []).some((o) => o.id === org.id);
  // Une organisation n'est le contexte compact que de ses membres : compact refuse les autres
  // (CompactPayload::accessError).
  // - Organisation du site : centrée tant que la liste n'a pas dit le contraire, sans quoi
  //   l'écran de ses membres basculerait au chargement ; un non-membre retrouve ensuite
  //   « Tous les contextes ».
  // - Organisation parente du projet du site : seulement une fois l'adhésion confirmée. Un simple
  //   contributeur du projet écrit dans le contexte du projet (`contextFromParents`, faute
  //   d'organisation choisie), dont il est membre.
  const siteOrg = carrierOrg && (orgsQuery.data === undefined || memberOf(carrierOrg)) ? carrierOrg : parentOrg && memberOf(parentOrg) ? parentOrg : null;
  const orgLocked = (carrierOrg !== null && siteOrg !== null) || projectLocked;
  // Les étoilés en tête de chaque liste, signalés par l'étoile ; l'ordre reçu est gardé.
  const favorites = useMemo(() => {
    const person = getServerData(me);
    return { organizations: favoriteIds(person, "organizations"), projects: favoriteIds(person, "projects") };
  }, [me]);
  const orgs = useMemo(
    () => (orgLocked ? (siteOrg ? [siteOrg] : []) : starredFirst((orgsQuery.data ?? []).map((o) => ({ ...o, starred: favorites.organizations.has(o.id) })))),
    [orgLocked, orgsQuery.data, siteOrg, favorites],
  );

  const [orgChoice, setOrgChoice] = useState<string | null>(null);
  const [projectChoice, setProjectChoice] = useState<string | null>(null);
  const [milestoneChoice, setMilestoneChoice] = useState<string | null>(null);
  const [tab, setTab] = useState<MyTimeTab>("track");
  const [detailId, setDetailId] = useState<string | null>(null);
  // Rendu par la coquille (MyTimeApp), hors des cartes : leur verre (`backdrop-filter`)
  // enfermerait un panneau `fixed` dans leur boîte.
  const [slot, setSlot] = useState<MyTimeSlotEdit | null>(null);

  const org = useMemo(() => (orgLocked ? siteOrg : (orgs.find((o) => o.id === orgChoice) ?? null)), [orgLocked, siteOrg, orgChoice, orgs]);

  // Projet fixé : la liste des projets de l'organisation ne sert pas.
  const dashboard = useContextDashboard(projectLocked ? null : (org?.id ?? null));

  // Sans l'organisation elle-même, que compact liste parmi ses projets : ses actions sont
  // celles de « Sans projet » (`project` null), pas un projet de plus.
  const projects = useMemo<MyTimeProject[]>(() => {
    if (siteProject) return [siteProject];
    if (!org) return [];
    const all = (dashboard.data?.projects ?? []).map((p) => ({ id: p.id, type: p.type, name: p.name, image: p.image, starred: p.isFavorite || favorites.projects.has(p.id) }));
    return starredFirst(all.filter((p) => p.type !== "organizations"));
  }, [siteProject, org, dashboard.data, favorites]);

  const project = siteProject ?? projects.find((p) => p.id === projectChoice) ?? null;

  const milestonesQuery = useProjectMilestones(org?.id ?? null, project);
  const milestones = useMemo(() => (project ? (milestonesQuery.data ?? []) : []), [project, milestonesQuery.data]);
  const milestone = milestones.find((m) => m.id === milestoneChoice) ?? null;

  // Projet fixé : ses seules actions, pas celles de l'organisation parente hors projet.
  const scope = useMemo(() => {
    if (siteProject) return new Set([siteProject.id]);
    return org ? new Set([org.id, ...projects.map((p) => p.id)]) : null;
  }, [siteProject, org, projects]);

  // Changer d'organisation revient à « Sans projet » : un projet ne vaut que dans la sienne.
  // Organisation fixée par le site : rien à changer (ni le projet choisi à perdre).
  const setOrgId = useCallback(
    (id: string | null) => {
      if (orgLocked) return;
      setOrgChoice(id);
      setProjectChoice(null);
      setMilestoneChoice(null);
    },
    [orgLocked],
  );

  // Changer de projet revient à « tous les jalons » : un jalon ne vaut que dans son projet.
  // Projet fixé par le site : rien à changer (ni le jalon choisi à perdre).
  const setProjectId = useCallback(
    (id: string | null) => {
      if (projectLocked) return;
      setProjectChoice(id);
      setMilestoneChoice(null);
    },
    [projectLocked],
  );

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

  const orgsLoading = !orgLocked && orgsQuery.isLoading;
  const projectsLoading = !projectLocked && !!org && dashboard.isLoading;
  const milestonesLoading = milestonesQuery.isLoading;
  // Référence stable : tous les écrans lisent ce contexte, un objet neuf à chaque rendu du
  // provider les ferait tous re-rendre.
  const value = useMemo<MyTimeContextValue>(
    () => ({
      orgs,
      orgsLoading,
      org,
      orgLocked,
      projectLocked,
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
    [orgs, orgsLoading, org, orgLocked, projectLocked, setOrgId, projects, projectsLoading, project, setProjectId, milestones, milestonesLoading, milestone, setMilestoneId, scope, tab, detailId, navigate, openProject, slot],
  );

  return <MyTimeContext.Provider value={value}>{children}</MyTimeContext.Provider>;
}
