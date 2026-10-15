import type { CompactMilestone } from "../types";

export type MilestoneState = "reached" | "live" | "idle";

/**
 * État d'un jalon, qui pilote sa couleur (règle du legacy) : atteint quand
 * toutes ses actions sont faites, en cours dès qu'une l'est, sinon au repos.
 */
export function milestoneState({ counts }: Pick<CompactMilestone, "counts">): MilestoneState {
  if (counts.total > 0 && counts.done >= counts.total) return "reached";
  return counts.done > 0 ? "live" : "idle";
}

/** % d'actions terminées, arrondi. */
export function milestoneProgress({ counts }: Pick<CompactMilestone, "counts">): number {
  return counts.total > 0 ? Math.round((counts.done / counts.total) * 100) : 0;
}
