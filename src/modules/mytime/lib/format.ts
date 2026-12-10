/**
 * Durées de MyTime : les endpoints comptent en minutes (temps déclaré), la
 * maquette affiche « 1h05 » / « 45m ».
 */

/** Minutes → « 1h05 », « 45m », « 0m ». */
export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(Number.isFinite(minutes) ? minutes : 0));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h}h${String(m).padStart(2, "0")}` : `${m}m`;
}

/**
 * Saisie libre → minutes, l'unité stockée : « 1h30 », « 1h30min », « 1 h 30 mn », « 1h »,
 * « 1,5h », « 90m », « 90 minutes », « 1:30 », « 45 » (minutes).
 * `null` si la saisie ne se lit pas ; une saisie vide vaut 0.
 */
export function parseDuration(input: string): number | null {
  const value = input
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(",", ".")
    // Les longues formes d'abord : « min » contient « m », « heures » contient « h ».
    .replace(/(minutes?|mins?|mn)/g, "m")
    .replace(/(heures?|hours?|hrs?)/g, "h");
  if (!value) return 0;
  const clock = /^(\d+):(\d{1,2})$/.exec(value);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  if (/^\d+$/.test(value)) return Number(value);
  // « 1.5h » : heures décimales, sans minutes derrière.
  const decimal = /^(\d+\.\d+)h$/.exec(value);
  if (decimal) return Math.round(Number(decimal[1]) * 60);
  const parts = /^(?:(\d+)h)?(?:(\d+)m?)?$/.exec(value);
  if (parts && (parts[1] !== undefined || parts[2] !== undefined)) {
    // « 1h30 » : les chiffres après « h » sont des minutes, avec ou sans « m ».
    return Number(parts[1] ?? 0) * 60 + Number(parts[2] ?? 0);
  }
  return null;
}

/** Salutation selon l'heure locale (clé i18n). */
export function greetingKey(hour: number): "morning" | "afternoon" | "evening" {
  return hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
}

/** Jour local au format YYYY-MM-DD (clé de regroupement). */
export function dayKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Abréviation du jour (« lun. » → « lun »). */
export function shortWeekday(date: Date, locale: string): string {
  return date.toLocaleDateString(locale, { weekday: "short" }).replace(".", "").slice(0, 3);
}
