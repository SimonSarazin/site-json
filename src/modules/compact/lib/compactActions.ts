import type { CompactAction, CompactActionFilter, CompactModal, CompactProject } from "../types";
import { field } from "./apiResponse";
import { isPersonalParent } from "./compactContext";

/** Une action compte comme faite seulement au statut `done` (règle du legacy). */
export function isDone(action: CompactAction): boolean {
  return action.status === "done";
}

/** Priorité « Urgente » posée sur l'action. */
export const isUrgent = (action: CompactAction) => action.importance === "urgent";

/** Filtre d'avancement, et en plus les urgentes seules (compteur « urgentes » du pied, enfoncé). */
export function filterActions(actions: CompactAction[], filter: CompactActionFilter, urgentOnly = false): CompactAction[] {
  const byStatus = filter === "done" ? actions.filter(isDone) : filter === "todo" ? actions.filter((a) => !isDone(a)) : actions;
  return urgentOnly ? byStatus.filter(isUrgent) : byStatus;
}

/** Compteurs du pied de panneau, calculés sur la liste NON filtrée. */
export function countActions(actions: CompactAction[]) {
  let todo = 0;
  let done = 0;
  let urgent = 0;
  for (const action of actions) {
    if (isDone(action)) done += 1;
    else todo += 1;
    if (isUrgent(action)) urgent += 1;
  }
  return { todo, done, urgent };
}

/** Montant court du badge projet : 950 → « 950 », 1500 → « 1.5K », 2000 → « 2K ». */
export function formatAmount(amount: number): string {
  if (!Number.isFinite(amount)) return "0";
  if (Math.abs(amount) >= 1000) {
    return `${(amount / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  }
  return String(Math.round(amount));
}

/**
 * Image servie par le backend : les chemins relatifs (`/upload/…`) sont
 * préfixés par la base de l'API ; les URL absolues (http, `//`, `data:`)
 * passent telles quelles.
 */
export function mediaUrl(path: string | null, baseUrl: string): string | undefined {
  if (!path) return undefined;
  if (/^(https?:|data:|\/\/)/.test(path)) return path;
  return `${baseUrl.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

/**
 * Projets affichés : favoris seuls si demandé, puis filtre d'avancement.
 * L'organisation porteuse échappe au filtre d'avancement (elle n'en a pas).
 */
export function visibleProjects(
  projects: CompactProject[],
  { favoritesOnly, avancement }: { favoritesOnly: boolean; avancement: string },
): CompactProject[] {
  return projects.filter((p) => {
    if (favoritesOnly && !p.isFavorite) return false;
    if (avancement && p.type !== "organizations" && p.avancement !== avancement) return false;
    return true;
  });
}

/** Codes d'échec de `/costum/compact/done` qui ont leur message (`actions.error_<code>`). */
const COMPLETE_ERRORS = ["noTime", "alreadyDone", "forbidden"];

/** Code d'un échec de « Terminer » qui a son message traduit ; sinon `null`. */
export function completeErrorCode(error: unknown): string | null {
  const code = field(error, "code");
  return typeof code === "string" && COMPLETE_ERRORS.includes(code) ? code : null;
}

/** Action désignée par son parent, telle que la vue « Avancement » la charge. */
interface ProgressTarget {
  projectId: string;
  parentType: string;
  actionId: string;
}

/**
 * Fiche d'une action : la vue « Avancement » pour une action de projet, la fiche personnelle
 * pour une action personnelle ; `null` pour une action d'organisation, qu'aucune ne charge
 * (la fiche d'action passe par le projet parent).
 */
export function progressModal({ projectId, parentType, actionId }: ProgressTarget): CompactModal | null {
  if (!actionId) return null;
  if (isPersonalParent(parentType)) return { kind: "personalAction", actionId };
  if (!projectId || parentType !== "projects") return null;
  return { kind: "editAction", projectId, actionId, view: "progress" };
}

/** L'action s'ouvre dans une fiche (cf. `progressModal`). */
export const opensInEditor = (target: ProgressTarget) => progressModal(target) !== null;
