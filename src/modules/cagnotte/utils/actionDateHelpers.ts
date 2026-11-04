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
