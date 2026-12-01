/** Frise des paliers d'un commun : périodes propres des jalons du projet lié (`oceco.milestones[]`). */
import { startOfDay } from "date-fns";
import type { Project } from "@communecter/cocolight-api-client";
import type { CagnotteFundableItem } from "@/modules/cagnotte/types";
import { asRecord, toArrayOrValues, toTimestampMs } from "@/modules/cagnotte/utils/dataTransform";
import { isClosedMilestone } from "./objectiveHelpers";

/** Le jalon brut du projet lié, par `milestoneId`. */
function findProjectMilestone(project: Project | null | undefined, milestoneId: string): Record<string, unknown> | null {
  if (!milestoneId) return null;
  const milestones = toArrayOrValues<unknown>(asRecord(asRecord(project?.serverData).oceco).milestones);
  const milestone = milestones.find((candidate) => String(asRecord(candidate).milestoneId ?? "").trim() === milestoneId);
  return milestone ? asRecord(milestone) : null;
}

/** Dates propres d'un jalon du projet lié (ms) ; absentes ⇒ `undefined`. */
export function readMilestoneDates(
  project: Project | null | undefined,
  milestoneId: string,
): { startDate?: number; endDate?: number } {
  const milestone = findProjectMilestone(project, milestoneId);
  return {
    startDate: toTimestampMs(milestone?.startDate),
    endDate: toTimestampMs(milestone?.endDate),
  };
}

/** Période en jours civils (minuits locaux), bornes incluses. */
export interface DaySpan {
  start: number;
  end: number;
}

/** Période propre d'un jalon : ses deux dates, sinon `null` (rien n'est déduit). */
export function milestoneOwnSpan(project: Project | null | undefined, milestoneId: string): DaySpan | null {
  const { startDate, endDate } = readMilestoneDates(project, milestoneId);
  if (startDate === undefined || endDate === undefined) return null;
  const a = startOfDay(startDate).getTime();
  const b = startOfDay(endDate).getTime();
  return a <= b ? { start: a, end: b } : { start: b, end: a };
}

/** Du premier début à la dernière fin ; `null` sans période. */
function spansRange(spans: DaySpan[]): DaySpan | null {
  if (spans.length === 0) return null;
  return { start: Math.min(...spans.map((s) => s.start)), end: Math.max(...spans.map((s) => s.end)) };
}

/**
 * Frises des jalons d'une liste : la période propre de chaque item (`itemId`), et une échelle pour
 * les jalons en cours, une autre pour les clos (rangés à part : un vieux jalon clos n'étire pas la
 * frise des jalons en cours).
 */
export function buildMilestoneTimeline(items: CagnotteFundableItem[], project: Project | null | undefined) {
  const spans = new Map<string, DaySpan>();
  const open: DaySpan[] = [];
  const closed: DaySpan[] = [];
  for (const item of items) {
    const span = milestoneOwnSpan(project, item.milestoneId);
    if (!span) continue;
    spans.set(item.itemId, span);
    (isClosedMilestone(item) ? closed : open).push(span);
  }
  return { spans, openRange: spansRange(open), closedRange: spansRange(closed) };
}
