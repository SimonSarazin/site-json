/**
 * Borne basse EFFECTIVE du flux « À venir » quand le filtre « à partir du » du `searchHeader` sœur
 * (`dateFilter`, champ `startDate`) est posé — JAMAIS en-deçà de `now` : une date passée ne doit pas
 * faire réapparaître des événements déjà clos dans le bucket À venir (ils restent dans « Passés », qui
 * a son propre flux). `fromDate` vide ou invalide (parsing raté) retombe sur `now`, sans effet.
 */
export function resolveUpcomingFrom(now: Date, fromDate: string): Date {
  if (!fromDate) return now;
  const parsed = new Date(`${fromDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return now;
  return parsed.getTime() > now.getTime() ? parsed : now;
}
