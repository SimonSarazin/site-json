/**
 * Garde de clôture d'une action, comme la fiche compact legacy : passer à « À tester » ou à
 * « Terminé » exige une échéance (elle date la clôture) et du temps déclaré. Chaque exigence ne
 * vaut que si la modale affiche de quoi la remplir : la garde ne rend jamais une clôture impossible.
 */
import type { ActionDialogFeatures, ActionVisibleStatus } from "@/modules/cagnotte/types";

const CLOSING_STATUSES: readonly ActionVisibleStatus[] = ["totest", "done"];

export type ClosingGuardIssue = "endDate" | "timeSpent";

export interface ClosingGuardInput {
  /** Statut à l'ouverture ; `null` à la création. */
  previousStatus: ActionVisibleStatus | null;
  status: ActionVisibleStatus;
  /** Échéance saisie (ISO), `""` sans date. */
  endDate: string;
  /** Temps déclaré : somme des sous-tâches cochées, sinon temps saisi. */
  minutes: number;
  features: ActionDialogFeatures;
}

/** Ce qui manque pour clôturer ; vide si le statut ne devient pas un statut de clôture. */
export function closingGuardIssues({ previousStatus, status, endDate, minutes, features }: ClosingGuardInput): ClosingGuardIssue[] {
  if (!CLOSING_STATUSES.includes(status) || status === previousStatus) return [];
  const issues: ClosingGuardIssue[] = [];
  if (features.dates && !endDate.trim()) issues.push("endDate");
  if ((features.timeSpent || features.subtasks) && minutes <= 0) issues.push("timeSpent");
  return issues;
}

/** Au-delà, `set_status` ignore la date de la déclaration. */
const MAX_DECLARATION_AGE_S = 366 * 86400;

/**
 * Date d'une clôture, en secondes : l'échéance si elle est passée et a moins d'un an ; sinon
 * `undefined` (le serveur date à maintenant).
 */
export function closingDeclarationAt(endDate: string | number | null | undefined, now = Date.now()): number | undefined {
  const ms = typeof endDate === "number" ? endDate : endDate ? Date.parse(endDate) : Number.NaN;
  if (!Number.isFinite(ms)) return undefined;
  const seconds = Math.floor(ms / 1000);
  const nowSeconds = Math.floor(now / 1000);
  if (seconds > nowSeconds || seconds <= nowSeconds - MAX_DECLARATION_AGE_S) return undefined;
  return seconds;
}
