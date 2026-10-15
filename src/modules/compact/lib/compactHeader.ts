import type { CompactRendezVous } from "../types";

/** Fuseau dans lequel getrv formate `startDateFormatted` ($dateToString, GetRvAction). */
const RV_FORMAT_TIMEZONE = "Europe/Paris";

/** Décalage (ms) du fuseau `timeZone` à l'instant `utc`. */
function zoneOffset(utc: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(utc));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(utc / 1000) * 1000;
}

/**
 * « dd/mm/YYYY HH:MM » lu comme heure murale de `timeZone` → instant réel.
 * Deux passes : la seconde corrige le cas où le changement d'heure tombe
 * entre l'estimation et l'instant visé.
 */
export function parseZonedDate(formatted: unknown, timeZone = RV_FORMAT_TIMEZONE): Date | null {
  if (typeof formatted !== "string") return null;
  const m = /^(\d{2})\/(\d{2})\/(\d{4})(?: (\d{2}):(\d{2}))?$/.exec(formatted.trim());
  if (!m) return null;
  const wall = Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4] ?? 0), Number(m[5] ?? 0));
  let utc = wall - zoneOffset(wall, timeZone);
  utc = wall - zoneOffset(utc, timeZone);
  return Number.isNaN(utc) ? null : new Date(utc);
}

/**
 * Date brute d'une ligne d'agrégation Mongo telle que Rest::json la sérialise :
 * `{sec}` (MongoDate), `{$date}` (EJSON, nombre / `$numberLong` / ISO),
 * timestamp en secondes ou millisecondes, ou chaîne ISO.
 */
export function parseMongoDate(value: unknown): Date | null {
  if (value == null || value === "") return null;
  // Le SDK peut déjà avoir ravivé l'EJSON en Date.
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === "number") return new Date(value > 1e11 ? value : value * 1000);
  if (typeof value === "string") {
    const time = Date.parse(value);
    return Number.isNaN(time) ? null : new Date(time);
  }
  if (typeof value === "object") {
    const v = value as { sec?: unknown; $date?: unknown };
    if (typeof v.sec === "number") return new Date(v.sec * 1000);
    if (v.$date !== undefined) {
      const d = v.$date as { $numberLong?: string } | number | string;
      if (typeof d === "object" && d?.$numberLong) return new Date(Number(d.$numberLong));
      return parseMongoDate(d);
    }
  }
  return null;
}

/**
 * Lignes brutes de getrv (`actions.result`, ou tableau direct) → rendez-vous
 * datés, triés. L'instant vient de `startDate` quand il est lisible, sinon de
 * `startDateFormatted` converti depuis l'heure de Paris — jamais lu comme
 * heure locale, ce qui décalait l'affichage hors de ce fuseau.
 */
export function toRendezVous(raw: unknown): CompactRendezVous[] {
  const rows = Array.isArray(raw)
    ? raw
    : Array.isArray((raw as { result?: unknown })?.result)
      ? (raw as { result: unknown[] }).result
      : [];
  const out: CompactRendezVous[] = [];
  for (const row of rows as Record<string, unknown>[]) {
    const start = parseMongoDate(row?.startDate) ?? parseZonedDate(row?.startDateFormatted);
    if (!start) continue;
    const id = typeof row._id === "string" ? row._id : String((row._id as { $id?: string })?.$id ?? "");
    out.push({ id, name: String(row.name ?? ""), start });
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime());
}

/** Heure (« 16:00 ») ou date et heure (« 15 oct., 16:00 ») dans le fuseau du navigateur. */
export function formatRvStart(start: Date, locale: string, withDate: boolean): string {
  return start.toLocaleString(locale, withDate ? { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" } : { hour: "2-digit", minute: "2-digit" });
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
