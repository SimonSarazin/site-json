/** Échelle du calendrier de l'équipe. */
export type CalendarView = "day" | "week" | "month";

const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Lundi de la semaine (semaine à la française, comme le legacy : firstDay = 1). */
export function startOfWeek(date: Date): Date {
  const d = midnight(date);
  return addDays(d, -((d.getDay() + 6) % 7));
}

/** Les jours affichés : un, sept (lundi → dimanche), ou les semaines entières qui couvrent le mois. */
export function periodDays(view: CalendarView, date: Date): Date[] {
  if (view === "day") return [midnight(date)];
  if (view === "week") return Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(date), i));
  const first = startOfWeek(new Date(date.getFullYear(), date.getMonth(), 1));
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  const days: Date[] = [];
  for (let d = first; d <= last || days.length % 7 !== 0; d = addDays(d, 1)) days.push(d);
  return days;
}

/** Bornes (secondes) de la période affichée, pour la requête des créneaux. */
export function periodBounds(view: CalendarView, date: Date): { from: number; to: number } {
  const days = periodDays(view, date);
  const from = Math.floor(days[0].getTime() / 1000);
  const to = Math.floor(addDays(days[days.length - 1], 1).getTime() / 1000) - 1;
  return { from, to };
}

/** Période précédente ou suivante ; un mois garde son jour quand il existe, sinon le dernier. */
export function shiftPeriod(view: CalendarView, date: Date, dir: 1 | -1): Date {
  if (view === "day") return addDays(date, dir);
  if (view === "week") return addDays(date, 7 * dir);
  const target = new Date(date.getFullYear(), date.getMonth() + dir, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(date.getDate(), lastDay));
}

/** Index du jour (dans `days`, heures ignorées) où commence un créneau ; -1 hors période. */
export function dayIndexOf(startAt: number, days: Date[]): number {
  const t = startAt * 1000;
  return days.findIndex((d) => t >= midnight(d).getTime() && t < addDays(d, 1).getTime());
}

/** Même heure, autre jour : le créneau glissé d'une case à l'autre du mois garde son horaire. */
export function moveToDay(slot: { startAt: number; endAt: number }, target: Date): { startAt: number; endAt: number } {
  const start = new Date(slot.startAt * 1000);
  const moved = new Date(target.getFullYear(), target.getMonth(), target.getDate(), start.getHours(), start.getMinutes(), start.getSeconds());
  const startAt = Math.floor(moved.getTime() / 1000);
  return { startAt, endAt: startAt + (slot.endAt - slot.startAt) };
}
