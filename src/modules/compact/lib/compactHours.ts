import type { CompactHoursRow } from "../types";

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const str = (v: unknown) => (typeof v === "string" ? v : "");

/** Réponse de get-done-hours-by-project (`users`) ou -by-user-across-projects (`projects`) → lignes triées. */
export function toHoursRows(rows: unknown, kind: "users" | "projects"): CompactHoursRow[] {
  if (!Array.isArray(rows)) return [];
  return (rows as Record<string, unknown>[])
    .map((r) =>
      kind === "users"
        ? { id: str(r.userId), name: str(r.name), image: str(r.profilThumbImageUrl) || null, totalHours: num(r.totalHours), actionsCount: num(r.actionsCount) }
        : { id: str(r.projectId), name: str(r.projectName), image: str(r.projectImage) || null, totalHours: num(r.totalHours), actionsCount: num(r.actionsCount) },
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
