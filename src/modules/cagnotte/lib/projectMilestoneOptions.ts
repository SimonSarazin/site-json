/**
 * Jalons d'un projet (`oceco.milestones`) tels que les modales d'action et de jalon les
 * proposent. Lecture d'affichage seulement : les index d'écriture se résolvent ailleurs,
 * sur le document relu (`resolveMilestoneSyncContextFromDocs`).
 */
import type { ActionMilestoneOption, FundingMilestoneStatus } from "@/modules/cagnotte/types";
import { asRecord, getServerData, toArrayOrValues } from "@/modules/cagnotte/utils/dataTransform";

const MILESTONE_STATUSES: readonly FundingMilestoneStatus[] = ["open", "done", "close"];

export function readProjectMilestoneOptions(project: unknown): ActionMilestoneOption[] {
  const milestones = asRecord(getServerData(project).oceco).milestones;
  return toArrayOrValues<unknown>(milestones)
    .map(asRecord)
    .map((milestone): ActionMilestoneOption | null => {
      const milestoneId = String(milestone.milestoneId ?? "").trim();
      if (!milestoneId) return null;
      const status = MILESTONE_STATUSES.find((value) => value === milestone.status);
      const description = typeof milestone.description === "string" ? milestone.description : "";
      return {
        milestoneId,
        name: String(milestone.name ?? "").trim() || milestoneId,
        ...(description ? { description } : {}),
        ...(status ? { status } : {}),
      };
    })
    .filter((milestone): milestone is ActionMilestoneOption => milestone !== null);
}

/** Libellé d'un jalon : son nom, `undefined` s'il n'est pas (ou plus) dans le projet. */
export function findMilestoneName(
  milestones: readonly ActionMilestoneOption[],
  milestoneId: string,
): string | undefined {
  return milestones.find((milestone) => milestone.milestoneId === milestoneId)?.name;
}
