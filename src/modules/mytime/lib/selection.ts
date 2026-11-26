/**
 * Logique pure de la sélection MyTime (organisation, projets, contexte compact d'une action),
 * sortie du contexte React et des hooks pour être testée seule.
 */
import { getServerData } from "@/modules/cagnotte/utils/dataTransform";
import type { MyTimeAction, MyTimeOrg, MyTimeProject, MyTimeProjectHours } from "../types";
import { record, str } from "./coerce";

/** Le parent `id` est dans le contexte choisi ; sans contexte (`null`), tout l'est. */
export const inScope = (scope: ReadonlySet<string> | null, id: string): boolean => !scope || scope.has(id);

/**
 * Organisation lue sur une entité du SDK : ses getters d'abord, son `serverData` à défaut
 * (les deux formes coexistent selon l'endpoint qui l'a servie).
 */
export function toOrg(entity: unknown, id?: string): MyTimeOrg {
  const own = record(entity);
  const data = getServerData(entity);
  return {
    id: id ?? (str(own.id) || str(data.id) || str(data._id)),
    name: str(own.name) || str(data.name),
    image: str(own.profilThumbImageUrl) || str(data.profilThumbImageUrl) || null,
  };
}

/**
 * Organisations du sélecteur : celle du site en tête, même si `getOrganizations` ne la
 * renvoie pas (super admin, pagination) ; son nom et son image complétés par la liste.
 */
export function withSiteOrg(list: readonly MyTimeOrg[], siteOrg: MyTimeOrg | null): MyTimeOrg[] {
  if (!siteOrg) return [...list];
  const listed = list.find((o) => o.id === siteOrg.id);
  const head = { ...siteOrg, name: siteOrg.name || listed?.name || "", image: siteOrg.image ?? listed?.image ?? null };
  return [head, ...list.filter((o) => o.id !== siteOrg.id)];
}

/**
 * Projets de « Tous les contextes » : ceux où l'utilisateur a une action ouverte ou des
 * heures validées, triés par nom. Les heures donnent le nom et l'image les plus sûrs.
 */
export function workedProjects(actions: readonly MyTimeAction[], hours: readonly MyTimeProjectHours[]): MyTimeProject[] {
  const all = new Map<string, MyTimeProject>();
  for (const a of actions) {
    if (!all.has(a.parentId)) all.set(a.parentId, { id: a.parentId, type: a.parentType, name: a.parentName, image: null });
  }
  for (const h of hours) {
    const known = all.get(h.id);
    all.set(h.id, { id: h.id, type: known?.type ?? "projects", name: h.name || known?.name || "", image: h.image });
  }
  return [...all.values()].filter((p) => p.id).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Projet voisin de `currentId` (`step` = 1 suivant, -1 précédent), en boucle. Sans projet
 * (ou inconnu), le suivant est le premier et le précédent le dernier.
 */
export function cycleProject(projects: readonly MyTimeProject[], currentId: string | null, step: 1 | -1): MyTimeProject | null {
  if (projects.length === 0) return null;
  const index = projects.findIndex((p) => p.id === currentId);
  if (index < 0) return step === 1 ? projects[0] : projects[projects.length - 1];
  return projects[(index + step + projects.length) % projects.length];
}

export interface MyTimeSelection {
  orgId: string | null;
  projectId: string | null;
  milestoneId: string | null;
}

/**
 * L'action est à faire dans la sélection : sur le projet choisi (et son jalon) ; sans projet,
 * posée sur l'organisation choisie elle-même ; sans rien de choisi, toutes (les actions
 * reçues sont déjà les ouvertes de l'utilisateur).
 */
export function inSelection(action: Pick<MyTimeAction, "parentId" | "parentType" | "milestoneId">, selection: MyTimeSelection): boolean {
  if (selection.projectId) return action.parentId === selection.projectId && (!selection.milestoneId || action.milestoneId === selection.milestoneId);
  if (selection.orgId) return action.parentType === "organizations" && action.parentId === selection.orgId;
  return true;
}

export interface CompactContext {
  contextId: string;
  contextType: "organizations" | "projects";
}

/**
 * Contexte compact d'une action, quand il se décide sans rien lire : `compact/done` exige
 * que le parent de l'action soit l'organisation du contexte ou l'un de ses projets, et y
 * verse les crédits. Une action d'organisation : cette organisation ; sinon l'organisation
 * choisie. `null` : il faut connaître les parents du projet (cf. `contextFromParents`).
 */
export function directContext(action: Pick<MyTimeAction, "parentId" | "parentType">, selectedOrgId: string | null): CompactContext | null {
  if (action.parentType === "organizations") return { contextId: action.parentId, contextType: "organizations" };
  if (selectedOrgId) return { contextId: selectedOrgId, contextType: "organizations" };
  return null;
}

/** Sous « Tous les contextes » : l'organisation de l'utilisateur qui porte le projet, à défaut le projet. */
export function contextFromParents(projectId: string, parentIds: readonly string[], orgIds: readonly string[]): CompactContext {
  const orgId = parentIds.find((id) => orgIds.includes(id));
  return orgId ? { contextId: orgId, contextType: "organizations" } : { contextId: projectId, contextType: "projects" };
}
