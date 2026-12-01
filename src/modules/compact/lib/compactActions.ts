import type { CompactAction, CompactActionFilter, CompactModal, CompactProject } from "../types";
import { field } from "./apiResponse";

/** Une action compte comme faite seulement au statut `done` (règle du legacy). */
export function isDone(action: CompactAction): boolean {
  return action.status === "done";
}

export function filterActions(actions: CompactAction[], filter: CompactActionFilter): CompactAction[] {
  if (filter === "done") return actions.filter(isDone);
  if (filter === "todo") return actions.filter((a) => !isDone(a));
  return actions;
}

/** Compteurs du pied de panneau, calculés sur la liste NON filtrée. */
export function countActions(actions: CompactAction[]) {
  let todo = 0;
  let done = 0;
  let urgent = 0;
  for (const action of actions) {
    if (isDone(action)) done += 1;
    else todo += 1;
    if (action.importance === "urgent") urgent += 1;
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

/** Vue « Avancement » d'une action ; `null` hors action de projet (seules celles-ci se chargent). */
export function progressModal({
  projectId,
  parentType,
  actionId,
}: {
  projectId: string;
  parentType: string;
  actionId: string;
}): CompactModal | null {
  if (!projectId || !actionId || parentType !== "projects") return null;
  return { kind: "editAction", projectId, actionId, view: "progress" };
}
