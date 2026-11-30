/** Libellé d'une période de jours civils, pour la frise des paliers. */
import { format, type Locale } from "date-fns";

function formatDay(ms: number, locale: Locale): string {
  return format(ms, "d MMM yyyy", { locale });
}

/** « 2 nov. → 20 nov. 2026 » ; l'année n'est répétée que si elle change. */
export function formatSpan(span: { start: number; end: number }, locale: Locale): string {
  if (span.start === span.end) return formatDay(span.start, locale);
  const sameYear = new Date(span.start).getFullYear() === new Date(span.end).getFullYear();
  return `${format(span.start, sameYear ? "d MMM" : "d MMM yyyy", { locale })} → ${formatDay(span.end, locale)}`;
}
