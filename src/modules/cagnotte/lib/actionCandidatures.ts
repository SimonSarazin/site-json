/** État des candidatures d'une action, affiché en badge : fermées une fois l'action terminée. */
import type { CagnotteActionStatus } from "@/modules/cagnotte/permissions/types";

export type CandidatureState = "open" | "full" | "closed";

export function candidatureState(status: CagnotteActionStatus, count: number, max: number | null): CandidatureState {
  if (status === "done") return "closed";
  return max && count >= max ? "full" : "open";
}
