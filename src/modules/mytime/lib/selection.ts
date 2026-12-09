/**
 * Logique pure de la sélection MyTime (organisation, projets, contexte compact d'une action),
 * sortie du contexte React et des hooks pour être testée seule.
 */
import { getServerData } from "@/modules/cagnotte/utils/dataTransform";
import type { MyTimeAction, MyTimeOrg, MyTimeProject } from "../types";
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

/** Projet lu sur une entité du SDK (même lecture qu'une organisation, cf. `toOrg`). */
export function toProject(entity: unknown, id?: string): MyTimeProject {
  return { ...toOrg(entity, id), type: "projects" };
}

/**
 * Organisation parente d'un projet, lue sur son `serverData.parent` (`{ [id]: { type, name } }`) :
 * la première de type `organizations`, ou `null` (projet porté par une personne). Sert de
 * contexte compact au site d'un projet, sans lire la liste des organisations du membre.
 */
export function parentOrgOf(entity: unknown): MyTimeOrg | null {
  const parents = record(getServerData(entity).parent);
  for (const [id, value] of Object.entries(parents)) {
    const parent = record(value);
    if (id && str(parent.type) === "organizations") return { id, name: str(parent.name), image: null };
  }
  return null;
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

/**
 * Même sélection que `inSelection`, pour une entrée du temps du jour (gettodaytimespent), qui
 * ne porte que son parent (`projectId`) et son jalon : « Terminées aujourd'hui » et le total
 * « Aujourd'hui » de Track suivent ainsi la liste « À faire » (projet et jalon choisis, ou ce
 * qui est posé sur l'organisation même), au lieu de compter toute l'organisation.
 */
export function inDaySelection(entry: { projectId: string; milestoneId: string }, selection: MyTimeSelection): boolean {
  if (selection.projectId) return entry.projectId === selection.projectId && (!selection.milestoneId || entry.milestoneId === selection.milestoneId);
  if (selection.orgId) return entry.projectId === selection.orgId;
  return true;
}

/**
 * Action rattachée à autre chose qu'une organisation ou un projet : l'utilisateur lui-même
 * (action personnelle, créée dans MyTime), un événement… Elle n'a pas de contexte compact :
 * on la termine et la planifie dans le contexte personnel (cf. `directContext`).
 */
export function isPersonalAction(action: Pick<MyTimeAction, "parentType">): boolean {
  return action.parentType !== "projects" && action.parentType !== "organizations";
}

export interface CompactContext {
  contextId: string;
  /** `citoyens` : contexte personnel, `contextId` = l'utilisateur connecté (backend : CompactPayload::isPersonalContext). */
  contextType: "organizations" | "projects" | "citoyens";
}

/**
 * Contexte compact d'une action, quand il se décide sans rien lire : `compact/done` exige
 * que le parent de l'action soit l'organisation du contexte ou l'un de ses projets, et y
 * verse les crédits. Une action personnelle : le contexte personnel (soi, sans crédits) ; une
 * action d'organisation : cette organisation ; sinon l'organisation choisie. `null` : il faut
 * connaître les parents du projet (cf. `contextFromParents`).
 */
export function directContext(action: Pick<MyTimeAction, "parentId" | "parentType">, selectedOrgId: string | null, userId: string): CompactContext | null {
  if (isPersonalAction(action)) return { contextId: userId, contextType: "citoyens" };
  if (action.parentType === "organizations") return { contextId: action.parentId, contextType: "organizations" };
  if (selectedOrgId) return { contextId: selectedOrgId, contextType: "organizations" };
  return null;
}

/** Sous « Tous les contextes » : l'organisation de l'utilisateur qui porte le projet, à défaut le projet. */
export function contextFromParents(projectId: string, parentIds: readonly string[], orgIds: readonly string[]): CompactContext {
  const orgId = parentIds.find((id) => orgIds.includes(id));
  return orgId ? { contextId: orgId, contextType: "organizations" } : { contextId: projectId, contextType: "projects" };
}
