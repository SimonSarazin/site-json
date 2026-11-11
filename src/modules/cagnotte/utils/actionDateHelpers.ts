/**
 * Dates des formulaires d'action : ISO 8601 date + heure, produit par `DateTimePicker`, exigé par
 * le SDK et stocké tel quel par le backend.
 */

/** ISO 8601 date + heure (secondes et fuseau facultatifs), tel que produit par `DateTimePicker`. */
const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/;

/** Date d'un champ d'action (ISO 8601) en `Date` ; `null` si vide ou invalide. */
export function parseActionDate(value: string | null | undefined): Date | null {
  const trimmed = (value ?? "").trim();
  if (!ISO_DATE_TIME.test(trimmed)) return null;
  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Date d'un champ d'action → ISO 8601 attendu par le SDK, `null` si vide ou invalide. */
export function toIsoOrNull(value: string | null | undefined): string | null {
  return parseActionDate(value)?.toISOString() ?? null;
}

/** Timestamp (ms) → ISO 8601 pour pré-remplir un champ date + heure, `''` si absent ou invalide. */
export function timestampToIso(timestamp?: number | null): string {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

/** Minutes entre début et fin (ISO), arrondies ; `0` si l'une manque ou si la fin ne suit pas le début. */
export function minutesBetween(start: string | null | undefined, end: string | null | undefined): number {
  const from = parseActionDate(start);
  const to = parseActionDate(end);
  if (!from || !to || to.getTime() <= from.getTime()) return 0;
  return Math.round((to.getTime() - from.getTime()) / 60000);
}

/** Début et fin d'une action (ISO), `""` sans date. */
export interface DateRange {
  start: string;
  end: string;
}

/**
 * Temps tiré des dates : la durée de `next` si le temps actuel est vide ou égal à la durée de
 * `previous` (donc déjà déduit) ; `null` pour garder une saisie, ou faute de durée.
 */
export function timeFromDates(current: number, previous: DateRange, next: DateRange): number | null {
  if (current > 0 && current !== minutesBetween(previous.start, previous.end)) return null;
  const minutes = minutesBetween(next.start, next.end);
  return minutes > 0 ? minutes : null;
}
