import type { CompactHoursRow } from "../types";
import { records, toNumber, toText } from "./apiResponse";

/** Réponse de get-done-hours-by-project (`users`) ou -by-user-across-projects (`projects`) → lignes triées. */
export function toHoursRows(rows: unknown, kind: "users" | "projects"): CompactHoursRow[] {
  return records(rows)
    .map((r) =>
      kind === "users"
        ? { id: toText(r.userId), name: toText(r.name), image: toText(r.profilThumbImageUrl) || null, totalHours: toNumber(r.totalHours), actionsCount: toNumber(r.actionsCount) }
        : { id: toText(r.projectId), name: toText(r.projectName), image: toText(r.projectImage) || null, totalHours: toNumber(r.totalHours), actionsCount: toNumber(r.actionsCount) },
    )
    .sort((a, b) => b.totalHours - a.totalHours);
}

/**
 * Durée en heures → « 1a 2j 3h 15min » (format du legacy : années de 365 j,
 * jours de 24 h ; « 0min » si rien).
 */
export function formatHours(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) return "0min";
  let minutes = Math.round(hours * 60);
  const years = Math.floor(minutes / (365 * 24 * 60));
  minutes -= years * 365 * 24 * 60;
  const days = Math.floor(minutes / (24 * 60));
  minutes -= days * 24 * 60;
  const h = Math.floor(minutes / 60);
  minutes -= h * 60;
  const parts: string[] = [];
  if (years > 0) parts.push(`${years}a`);
  if (days > 0) parts.push(`${days}j`);
  if (h > 0) parts.push(`${h}h`);
  if (minutes > 0 || parts.length === 0) parts.push(`${minutes}min`);
  return parts.join(" ");
}
