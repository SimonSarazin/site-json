import type { CompactNewsAction } from "../types";

const DAY = 24 * 60 * 60 * 1000;

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export interface NewsDay {
  /** Début du jour local, en ms. */
  day: number;
  items: CompactNewsAction[];
}

/**
 * Actions regroupées par jour de dernière activité, du plus récent au plus
 * ancien (intertitres du fil, comme le legacy). Sans date : en fin de fil.
 */
export function groupByDay(actions: CompactNewsAction[]): NewsDay[] {
  const groups = new Map<number, CompactNewsAction[]>();
  for (const action of actions) {
    const day = action.lastActivity ? startOfDay(new Date(action.lastActivity)) : 0;
    groups.set(day, [...(groups.get(day) ?? []), action]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => b - a)
    .map(([day, items]) => ({
      day,
      items: items.sort((a, b) => String(b.lastActivity).localeCompare(String(a.lastActivity))),
    }));
}

/** Intertitre de jour : « Aujourd'hui », « Hier », puis la date. */
export function dayLabel(day: number, now: Date, locale: string, labels: { today: string; yesterday: string; undated: string }): string {
  if (!day) return labels.undated;
  const today = startOfDay(now);
  if (day === today) return labels.today;
  if (day === today - DAY) return labels.yesterday;
  return new Date(day).toLocaleDateString(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(new Date(day).getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  });
}

/** « il y a 3 h », « il y a 2 jours » (Intl, dans la langue du site). */
export function timeAgo(iso: string | null, now: Date, locale: string): string {
  if (!iso) return "";
  const seconds = Math.round((new Date(iso).getTime() - now.getTime()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 365 * 86400],
    ["month", 30 * 86400],
    ["week", 7 * 86400],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  }
  return rtf.format(0, "minute");
}

/** Restreint une liste au projet sélectionné ; tout passe sans sélection. */
export function forProject<T>(items: T[], projectId: string | null, key: (item: T) => string): T[] {
  return projectId ? items.filter((item) => key(item) === projectId) : items;
}
