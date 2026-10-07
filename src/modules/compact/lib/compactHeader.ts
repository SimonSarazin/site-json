import type { CompactRendezVous } from "../types";

/**
 * Date d'un rendez-vous getrv : le backend ne renvoie de fiable que
 * `startDateFormatted` (« dd/mm/YYYY HH:MM », heure de Paris), le champ
 * `startDate` brut variant selon le driver. Lue en heure locale.
 */
export function parseRvDate(formatted: unknown): Date | null {
  if (typeof formatted !== "string") return null;
  const m = /^(\d{2})\/(\d{2})\/(\d{4})(?: (\d{2}):(\d{2}))?$/.exec(formatted.trim());
  if (!m) return null;
  const date = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4] ?? 0), Number(m[5] ?? 0));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Lignes brutes de getrv (`actions.result`, ou tableau direct) → rendez-vous datés, triés. */
export function toRendezVous(raw: unknown): CompactRendezVous[] {
  const rows = Array.isArray(raw)
    ? raw
    : Array.isArray((raw as { result?: unknown })?.result)
      ? (raw as { result: unknown[] }).result
      : [];
  const out: CompactRendezVous[] = [];
  for (const row of rows as Record<string, unknown>[]) {
    const start = parseRvDate(row?.startDateFormatted);
    if (!start) continue;
    const id = typeof row._id === "string" ? row._id : String((row._id as { $id?: string })?.$id ?? "");
    out.push({ id, name: String(row.name ?? ""), start, startLabel: String(row.startDateFormatted) });
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime());
}

const DAY = 24 * 60 * 60 * 1000;

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/**
 * Rendez-vous répartis comme dans le menu legacy : aujourd'hui, cette semaine
 * et la suivante (14 jours), plus tard. Les rendez-vous passés sont ignorés.
 */
export function groupRendezVous(items: CompactRendezVous[], now: Date) {
  const today = startOfDay(now);
  const groups = { today: [] as CompactRendezVous[], soon: [] as CompactRendezVous[], later: [] as CompactRendezVous[] };
  for (const rv of items) {
    const day = startOfDay(rv.start);
    if (day < today) continue;
    if (day === today) groups.today.push(rv);
    else if (day < today + 15 * DAY) groups.soon.push(rv);
    else groups.later.push(rv);
  }
  return groups;
}

/** Premier rendez-vous qui n'est pas encore passé. */
export function nextRendezVous(items: CompactRendezVous[], now: Date): CompactRendezVous | null {
  return items.find((rv) => rv.start.getTime() >= now.getTime()) ?? null;
}

/** 45 → « 45 min », 125 → « 2 h 05 ». */
export function formatMinutes(minutes: number): string {
  const total = Math.max(0, Math.round(minutes || 0));
  if (total < 60) return `${total} min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h} h ${String(m).padStart(2, "0")}`;
}

/** Bornes de la journée locale, en secondes (paramètres de gettodaytimespent). */
export function dayBounds(now: Date): { from: number; to: number } {
  const from = Math.floor(startOfDay(now) / 1000);
  return { from, to: from + 86399 };
}
